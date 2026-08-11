import type {
  CheckupDimensionId,
  CheckupIssue,
  CheckupReport,
  DimensionScore,
  Resume,
  Section,
} from "../types";
import { htmlToText, countChars } from "../richtext";
import config from "./config.json";
import {
  evaluateCompleteness,
  evaluateReadability,
  type ObjectiveDimensionResult,
  type ObjectiveResumeFacts,
} from "./objectiveDimensions";
import {
  ANCHOR_PATTERN,
  BUZZWORDS,
  OVER_ADJECTIVES,
  PERCENT_PATTERN,
  VAGUE_ACHIEVEMENTS,
  WEAK_VERBS,
} from "./lexicon";

let issueSeq = 0;
function nextIssueId(): string {
  issueSeq += 1;
  return `issue-${issueSeq}`;
}

interface FlatItem {
  sectionId: string;
  sectionType: Section["type"];
  sectionTitle: string;
  itemId: string;
  text: string; // 纯文本
  heading?: string;
  start?: string;
  end?: string;
}

function flatten(resume: Resume): FlatItem[] {
  const out: FlatItem[] = [];
  for (const section of resume.sections) {
    for (const item of section.items) {
      out.push({
        sectionId: section.id,
        sectionType: section.type,
        sectionTitle: section.title,
        itemId: item.id,
        text: htmlToText(item.text),
        heading: item.heading,
        start: item.dates?.start,
        end: item.dates?.end,
      });
    }
  }
  return out;
}

function buildObjectiveFacts(resume: Resume): ObjectiveResumeFacts {
  const visibleSections = resume.sections.filter((section) => section.visible ?? true);
  const fieldVisible = (key: "email" | "phone") =>
    resume.basics.fieldOrder.find((field) => field.key === key)?.visible ?? true;

  return {
    basics: {
      name: resume.basics.name,
      label: resume.basics.label,
      email: resume.basics.email,
      phone: resume.basics.phone,
      emailVisible: fieldVisible("email"),
      phoneVisible: fieldVisible("phone"),
    },
    layout: {
      fontSize: resume.meta.layout.fontSize,
      lineHeight: resume.meta.layout.lineHeight,
      pageMargin: resume.meta.layout.pageMargin,
      headerSize: resume.meta.layout.headerSize,
      subheaderSize: resume.meta.layout.subheaderSize,
      sectionSpacing: resume.meta.layout.sectionSpacing,
      paragraphSpacing: resume.meta.layout.paragraphSpacing,
    },
    sections: visibleSections.map((section) => ({
      id: section.id,
      type: section.type,
      title: section.title,
      visibleItemCount: section.items.filter((item) => item.visible ?? true).length,
    })),
    items: visibleSections.flatMap((section) =>
      section.items
        .filter((item) => item.visible ?? true)
        .map((item) => ({
          sectionId: section.id,
          sectionType: section.type,
          sectionTitle: section.title,
          itemId: item.id,
          text: htmlToText(item.text),
          heading: item.heading,
          subheading: item.subheading,
          start: item.dates?.start,
          major: item.major,
          degree: item.degree,
        }))
    ),
  };
}

function materializeObjectiveResult(
  dimension: "completeness" | "readability",
  result: ObjectiveDimensionResult
) {
  return {
    score: result.score,
    summary: result.summary,
    facets: result.facets,
    issues: result.issues.map((issue) => ({
      ...issue,
      id: nextIssueId(),
      dimension,
    })),
  };
}

function clampScore(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

// ---------------------------------------------------------------------------
// 1. AI味检测
// ---------------------------------------------------------------------------

// 单 hit 扣分值（维度级聚合时封顶；issue.penalty 归因填单 hit 贡献，I7-2）
const PENALTY = {
  buzzPerHit: 6,
  buzzCap: 30,
  adjPerHit: 4,
  adjCap: 20,
  vaguePerHit: 7,
  vagueCap: 20,
  noAnchor: 4,
  symmetry: 12,
  weakVerbNoNumber: 8,
  atsTwoColumn: 30,
  atsSidebarContact: 8,
  timelineError: 30,
  timelineWarn: 18,
  timelineInfo: 5,
} as const;

const DATE_OR_VERSION_PATTERN = /(?:19|20)\d{2}(?:[./-](?:0?[1-9]|1[0-2]))?|\b(?:v|ver(?:sion)?\s*)\d+(?:\.\d+){1,3}\b/gi;
const MEANINGFUL_NUMBER_PATTERN = /\d+(?:\.\d+)?\s*(?:%|万|亿|倍|个|名|次|人|天|周|小时|分钟|秒|元|万元|亿元|qps|tps|ms\b|s\b)/i;
const RESULT_EVIDENCE_PATTERN = /(从[^，。；]{1,30}(到|至|提升为|降低为)|覆盖[^，。；]{2,30}|交付|上线|发布|验收|产出[^，。；]{2,30}|解决[^，。；]{2,30}|形成[^，。；]{2,30}|复用)/i;

function hasOutcomeEvidence(text: string): boolean {
  const withoutDatesAndVersions = text.replace(DATE_OR_VERSION_PATTERN, "");
  return (
    MEANINGFUL_NUMBER_PATTERN.test(withoutDatesAndVersions) ||
    ANCHOR_PATTERN.test(withoutDatesAndVersions) ||
    RESULT_EVIDENCE_PATTERN.test(withoutDatesAndVersions)
  );
}

function detectAiTaste(resume: Resume, items: FlatItem[]) {
  const issues: CheckupIssue[] = [];
  let penalty = 0;
  const cfg = config.aiTaste;

  // 空泛动词 / 黑话
  let buzzTotal = 0;
  for (const it of items) {
    const hits = BUZZWORDS.filter((w) => it.text.includes(w));
    if (hits.length > 0) {
      buzzTotal += hits.length;
      issues.push({
        id: nextIssueId(),
        dimension: "aiTaste",
        severity: hits.length >= 2 ? "error" : "warn",
        message: `「${hits.join("、")}」：空泛黑话，建议换成具体做了什么`,
        targetSectionId: it.sectionId,
        targetItemId: it.itemId,
        highlight: hits[0],
        rewriteKind: "buzz",
        penalty: hits.length * PENALTY.buzzPerHit,
      });
    }
  }
  penalty += Math.min(PENALTY.buzzCap, buzzTotal * PENALTY.buzzPerHit);

  // 过度形容词
  let adjTotal = 0;
  for (const it of items) {
    const hits = OVER_ADJECTIVES.filter((w) => it.text.includes(w));
    adjTotal += hits.length;
    if (hits.length >= 2) {
      issues.push({
        id: nextIssueId(),
        dimension: "aiTaste",
        severity: "warn",
        message: `「${hits.join("、")}」等形容词偏多，用事实和数据替代自夸`,
        targetSectionId: it.sectionId,
        targetItemId: it.itemId,
        highlight: hits[0],
        rewriteKind: "adjective",
        penalty: hits.length * PENALTY.adjPerHit,
      });
    }
  }
  penalty += Math.min(PENALTY.adjCap, adjTotal * PENALTY.adjPerHit);

  // 无主体成就
  let vagueTotal = 0;
  for (const it of items) {
    const hits = VAGUE_ACHIEVEMENTS.filter((w) => it.text.includes(w));
    vagueTotal += hits.length;
    for (const h of hits) {
      issues.push({
        id: nextIssueId(),
        dimension: "aiTaste",
        severity: "warn",
        message: `「${h}」缺少具体动作和数字，HR 会追问"具体是多少"`,
        targetSectionId: it.sectionId,
        targetItemId: it.itemId,
        highlight: h,
        rewriteKind: "vague",
        penalty: PENALTY.vaguePerHit,
      });
    }
  }
  penalty += Math.min(PENALTY.vagueCap, vagueTotal * PENALTY.vaguePerHit);

  // 数字无锚点
  for (const it of items) {
    const percents = it.text.match(PERCENT_PATTERN) ?? [];
    if (percents.length > 0 && !ANCHOR_PATTERN.test(it.text)) {
      issues.push({
        id: nextIssueId(),
        dimension: "aiTaste",
        severity: "info",
        message: `「${percents[0]}」缺少基线锚点（从多少到多少？怎么算的？）`,
        targetSectionId: it.sectionId,
        targetItemId: it.itemId,
        highlight: percents[0],
        penalty: PENALTY.noAnchor,
      });
      penalty += PENALTY.noAnchor;
    }
  }

  // 完美对称结构（ChatGPT 指纹）
  for (const section of resume.sections) {
    const texts = section.items
      .map((i) => htmlToText(i.text).replace(/\s+/g, ""))
      .filter((t) => t.length > 0);
    if (texts.length >= cfg.symmetryWindow) {
      const window = texts.slice(0, cfg.symmetryWindow);
      const avg = window.reduce((a, b) => a + b.length, 0) / window.length;
      const allSimilar = window.every(
        (t) => Math.abs(t.length - avg) / avg < cfg.symmetryLengthTolerance
      );
      if (allSimilar && avg > 10) {
        issues.push({
          id: nextIssueId(),
          dimension: "aiTaste",
          severity: "warn",
          message: `「${section.title}」连续条目长度和句式高度一致，重点不易区分，建议按实际贡献调整信息层级`,
          targetSectionId: section.id,
          penalty: PENALTY.symmetry,
        });
        penalty += PENALTY.symmetry;
      }
    }
  }

  return { score: clampScore(100 - penalty), issues };
}

// ---------------------------------------------------------------------------
// 2. 量化缺失检测
// ---------------------------------------------------------------------------

function detectQuantification(items: FlatItem[]) {
  const issues: CheckupIssue[] = [];
  const contentItems = items.filter(
    (it) => ["work", "project"].includes(it.sectionType) && it.text.trim().length >= 8
  );
  if (contentItems.length === 0) {
    issues.push({
      id: nextIssueId(),
      dimension: "quantification",
      severity: "warn",
      message: "工作/项目经历缺少可评估正文；先写清动作、对象和产出，再判断成果证据",
      penalty: 50,
    });
    return { score: 50, issues };
  }

  let weakWithoutEvidence = 0;
  let itemsWithEvidence = 0;

  for (const it of contentItems) {
    const hasEvidence = hasOutcomeEvidence(it.text);
    if (hasEvidence) itemsWithEvidence += 1;
    const weakHit = WEAK_VERBS.find((w) => it.text.includes(w));
    if (weakHit && !hasEvidence) {
      weakWithoutEvidence += 1;
      issues.push({
        id: nextIssueId(),
        dimension: "quantification",
        severity: "warn",
        message: `用了「${weakHit}」但缺少可核对证据——可补具体动作、范围、频次、产出或结果，不必硬编数字`,
        targetSectionId: it.sectionId,
        targetItemId: it.itemId,
        highlight: weakHit,
        rewriteKind: "weakVerb",
        // 维度分为比率制，此扣分对应 score - weakWithoutNumber*8 一段（I7-2）
        penalty: PENALTY.weakVerbNoNumber,
      });
    }
  }

  const ratio = itemsWithEvidence / contentItems.length;
  const target = config.quantification.minNumericRatio;
  let score = clampScore((ratio / target) * 100);
  score = clampScore(score - weakWithoutEvidence * 8);
  return { score: clampScore(score), issues };
}

// ---------------------------------------------------------------------------
// 3. ATS 解析风险检测（模板结构静态分析）
// ---------------------------------------------------------------------------

function detectAts(resume: Resume) {
  const issues: CheckupIssue[] = [];
  // 多栏（侧栏）模板：左右栏顺序对 ATS 不友好。modern/sidebar-left/sidebar-right 同口径
  const isTwoColumn = ["modern", "sidebar-left", "sidebar-right"].includes(resume.meta.templateId);

  if (isTwoColumn) {
    issues.push({
      id: nextIssueId(),
      dimension: "ats",
      severity: "warn",
      message: "双栏排版：部分 ATS 会错乱解析左右栏顺序，投递传统大厂建议用经典单栏",
      penalty: PENALTY.atsTwoColumn,
    });
    issues.push({
      id: nextIssueId(),
      dimension: "ats",
      severity: "info",
      message: "联系方式位于侧栏，个别 ATS 可能漏读，建议经典模板投递",
      penalty: PENALTY.atsSidebarContact,
    });
    // 两条归因合计 38，与 100-62 一致
    return { score: 62, issues };
  }

  issues.push({
    id: nextIssueId(),
    dimension: "ats",
    severity: "info",
    message: "经典单栏结构对 ATS 最友好，解析风险低",
    // 正向提示：无扣分归因（isPositiveNote 依此判据单独展示，I7-3）
  });
  return { score: 95, issues };
}

// ---------------------------------------------------------------------------
// 4. 时间线逻辑检查
// ---------------------------------------------------------------------------

function monthIndex(ym?: string): number | null {
  if (!ym) return null;
  const [y, m] = ym.split("-").map(Number);
  if (!y) return null;
  return y * 12 + (m || 1) - 1;
}

function detectTimeline(resume: Resume, items: FlatItem[]) {
  const issues: CheckupIssue[] = [];
  const now = new Date();
  const nowIdx = now.getFullYear() * 12 + now.getMonth();

  const timelinePenalty = (severity: CheckupIssue["severity"]): number =>
    severity === "error"
      ? PENALTY.timelineError
      : severity === "warn"
        ? PENALTY.timelineWarn
        : PENALTY.timelineInfo;

  // 未来日期
  for (const it of items) {
    const s = monthIndex(it.start);
    const e = monthIndex(it.end);
    if ((s !== null && s > nowIdx) || (e !== null && e > nowIdx)) {
      issues.push({
        id: nextIssueId(),
        dimension: "timeline",
        severity: "error",
        message: `${it.heading || "某条目"} 存在未来日期，请检查`,
        targetSectionId: it.sectionId,
        targetItemId: it.itemId,
        penalty: PENALTY.timelineError,
      });
    }
  }

  // 工作经历：重叠 + 空窗
  const dated = items
    .filter((it) => it.sectionType === "work" && monthIndex(it.start) !== null)
    .sort((a, b) => (monthIndex(a.start)! - monthIndex(b.start)!));

  for (let i = 0; i < dated.length; i++) {
    for (let j = i + 1; j < dated.length; j++) {
      const a = dated[i];
      const b = dated[j];
      const aEnd = monthIndex(a.end) ?? nowIdx;
      const bStart = monthIndex(b.start)!;
      if (bStart < aEnd) {
        issues.push({
          id: nextIssueId(),
          dimension: "timeline",
          severity: "warn",
          message: `「${a.heading || "经历"}」与「${b.heading || "经历"}」时间重叠，请确认`,
          targetSectionId: a.sectionId,
          targetItemId: a.itemId,
          penalty: PENALTY.timelineWarn,
        });
      }
    }
  }

  for (let i = 0; i + 1 < dated.length; i++) {
    const endIdx = monthIndex(dated[i].end) ?? nowIdx;
    const nextStart = monthIndex(dated[i + 1].start)!;
    const gapMonths = nextStart - endIdx;
    if (gapMonths >= 4) {
      issues.push({
        id: nextIssueId(),
        dimension: "timeline",
        severity: "warn",
        message: `${dated[i].heading || "经历"} 之后存在约 ${gapMonths} 个月空窗，建议补充说明`,
        targetSectionId: dated[i + 1].sectionId,
        targetItemId: dated[i + 1].itemId,
        penalty: PENALTY.timelineWarn,
      });
    }
  }

  const penalty = issues.reduce((acc, i) => acc + (i.penalty ?? timelinePenalty(i.severity)), 0);
  return { score: clampScore(100 - penalty), issues };
}

// ---------------------------------------------------------------------------
// 5. 篇幅（一页纸）检测
// ---------------------------------------------------------------------------

function detectLength(resume: Resume, items: FlatItem[]) {
  const issues: CheckupIssue[] = [];
  const { charsPerPage, idealPages } = config.length;
  const totalChars =
    countChars(resume.basics.summary || "") +
    items.reduce((acc, it) => acc + it.text.replace(/\s+/g, "").length, 0);

  const pages = totalChars / charsPerPage;
  const tooLong = pages > idealPages + 0.2;
  if (tooLong) {
    issues.push({
      id: nextIssueId(),
      dimension: "length",
      severity: pages > config.length.warnPages ? "error" : "warn",
      message: `当前内容约 ${pages.toFixed(1)} 页，应届/初级岗位建议压缩至 ${idealPages} 页`,
    });
  } else if (totalChars < 120) {
    issues.push({
      id: nextIssueId(),
      dimension: "length",
      severity: "info",
      message: "内容偏少，补充经历后体检更准确",
      // 中性提示：无扣分归因（isPositiveNote 单独展示，I7-3）
    });
  }

  let score: number;
  if (pages <= idealPages) score = 100;
  else if (pages <= 1.3) score = 80;
  else if (pages <= 1.6) score = 60;
  else score = 40;

  // 阶梯制扣分归因：篇幅维度只有这一条负向 issue，档位降幅全记在它头上（I7-2）
  if (tooLong && issues.length > 0) {
    issues[0].penalty = 100 - score;
  }
  return { score: clampScore(score), issues };
}

// ---------------------------------------------------------------------------

function detectCompleteness(facts: ObjectiveResumeFacts) {
  return materializeObjectiveResult(
    "completeness",
    evaluateCompleteness(facts, config.completeness)
  );
}

function detectReadability(facts: ObjectiveResumeFacts) {
  return materializeObjectiveResult(
    "readability",
    evaluateReadability(facts, config.readability)
  );
}

// ---------------------------------------------------------------------------

export const CHECKUP_METHODOLOGY_VERSION = config.methodologyVersion;

export function runCheckup(resume: Resume): CheckupReport {
  const items = flatten(resume);
  const objectiveFacts = buildObjectiveFacts(resume);

  const dims: Record<
    CheckupDimensionId,
    {
      score: number;
      issues: CheckupIssue[];
      summary?: string;
      facets?: DimensionScore["facets"];
    }
  > = {
    aiTaste: detectAiTaste(resume, items),
    quantification: detectQuantification(items),
    completeness: detectCompleteness(objectiveFacts),
    readability: detectReadability(objectiveFacts),
    ats: detectAts(resume),
    timeline: detectTimeline(resume, items),
    length: detectLength(resume, items),
  };

  const weights = config.weights as Record<CheckupDimensionId, number>;
  const order: CheckupDimensionId[] = [
    "aiTaste",
    "quantification",
    "completeness",
    "readability",
    "ats",
    "timeline",
    "length",
  ];

  const dimensions: DimensionScore[] = order.map((d) => ({
    dimension: d,
    score: dims[d].score,
    weight: weights[d],
    issues: dims[d].issues,
    summary: dims[d].summary,
    facets: dims[d].facets,
  }));

  const total = clampScore(
    dimensions.reduce((acc, d) => acc + d.score * d.weight, 0)
  );

  return {
    total,
    dimensions,
    computedAt: new Date().toISOString(),
    methodologyVersion: CHECKUP_METHODOLOGY_VERSION,
  };
}

export const DIMENSION_LABELS: Record<CheckupDimensionId, string> = {
  aiTaste: "表达可信度",
  quantification: "成果证据",
  completeness: "信息完整度",
  readability: "阅读效率",
  ats: "ATS 兼容",
  timeline: "时间线",
  length: "篇幅",
};

/**
 * 首筛软门槛（F1-1）：总分低于 minTotal 或存在 error 级问题时，
 * 首筛入口弹软提示建议先修（不硬拦截）。阈值外置 config.json。
 */
export const SCREENING_GATE_MIN_TOTAL: number = config.screeningGate.minTotal;

/**
 * 正向 / 中性提示判据（I7-3）：severity=info 且无扣分归因 ——
 * 「经典单栏对 ATS 最友好」「内容偏少」一类，单独一行展示，
 * 不计入「发现 N 处可优化」。
 */
export function isPositiveNote(issue: CheckupIssue): boolean {
  return issue.severity === "info" && !issue.penalty;
}
