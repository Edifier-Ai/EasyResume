import type {
  CheckupDimensionId,
  CheckupIssue,
  CheckupReport,
  DimensionScore,
  Resume,
  Section,
} from "../types";
import { htmlToText } from "../richtext";
import { formatTotalPenaltyLabel } from "../copy";
import config from "./config.json";
import {
  evaluateAts,
  evaluateCompleteness,
  evaluateReadability,
  type ObjectiveDimensionResult,
  type ObjectiveResumeFacts,
} from "./objectiveDimensions";
import {
  ANCHOR_PATTERN,
  BUZZWORDS,
  effectiveTextLength,
  findWeakVerb,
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

export interface RunCheckupOptions {
  /**
   * 单段文本试测模式（首页试体检）：
   * 仅评估表达可信度、成果证据与段落可读性，过滤依赖完整简历字段的信息完整度、ATS、时间线与篇幅维度。
   */
  singleSnippetMode?: boolean;
}

interface FlatItem {
  sectionId: string;
  sectionType: Section["type"] | "basics";
  sectionTitle: string;
  itemId: string;
  text: string; // 纯文本
  heading?: string;
  start?: string;
  end?: string;
}

const EXPERIENCE_CUSTOM_TITLE_RE =
  /实习|科研|项目|经历|实践|竞赛|开源|论文|社团|志愿|校园|课题|intern|research|experience|project|open\s*source|publication/i;

function isFieldVisible(resume: Resume, key: string): boolean {
  return resume.basics.fieldOrder.find((field) => field.key === key)?.visible ?? true;
}

function flatten(resume: Resume): FlatItem[] {
  const out: FlatItem[] = [];
  for (const section of resume.sections) {
    if (section.visible === false) continue;
    for (const item of section.items) {
      if (item.visible === false) continue;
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
  dimension: "completeness" | "readability" | "ats",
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

/** 将维度原始扣分折算为对体检总分的加权影响（最小 1 分） */
export function toTotalScorePenalty(
  dimensionPenalty: number,
  dimensionWeight: number
): number {
  if (!Number.isFinite(dimensionPenalty) || dimensionPenalty <= 0 || dimensionWeight <= 0) {
    return 0;
  }
  return Math.max(1, Math.round(dimensionPenalty * dimensionWeight));
}

/** 统一输出面向用户的扣分标签：总分 -N */
export function formatIssuePenaltyLabel(
  issue: Pick<CheckupIssue, "penalty" | "penaltyLabel">
): string | null {
  if (issue.penaltyLabel) return issue.penaltyLabel;
  if (typeof issue.penalty === "number" && issue.penalty > 0) {
    return formatTotalPenaltyLabel(issue.penalty);
  }
  return null;
}

function attachTotalPenalty(issue: CheckupIssue, weight: number): CheckupIssue {
  if (typeof issue.penalty !== "number" || issue.penalty <= 0) return issue;
  const totalImpact = toTotalScorePenalty(issue.penalty, weight);
  return {
    ...issue,
    dimensionPenalty: issue.dimensionPenalty ?? issue.penalty,
    penalty: totalImpact,
    penaltyLabel: formatTotalPenaltyLabel(totalImpact),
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
  timelineError: 30,
  timelineWarn: 18,
  timelineInfo: 5,
} as const;

const DATE_OR_VERSION_PATTERN =
  /(?:19|20)\d{2}(?:[./-](?:0?[1-9]|1[0-2]))?|\b(?:v|ver(?:sion)?\s*)\d+(?:\.\d+){1,3}\b/gi;
const MEANINGFUL_NUMBER_PATTERN =
  /(?:[$€£¥]\s*\d+(?:[.,]\d+)?(?:\s*[kKmMbB])?|\d+(?:\.\d+)?\s*(?:%|万|亿|倍|个|名|次|人|天|周|小时|分钟|秒|元|万元|亿元|qps|tps|rps|req\/s|ms\b|s\b|[kKmMbBwWxX]\b|users?\b|customers?\b|clients?\b|teams?\b|engineers?\b|projects?\b|days?\b|hours?\b|minutes?\b))/i;
const RESULT_EVIDENCE_PATTERN =
  /(从[^，。；]{1,30}(到|至|提升为|降低为)|覆盖[^，。；]{2,30}|交付|上线|发布|验收|产出[^，。；]{2,30}|解决[^，。；]{2,30}|形成[^，。；]{2,30}|复用|\b(?:delivered|launched|shipped|deployed|reduced|increased|improved|saved|migrated|automated|architected|resolved)\b)/i;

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

  // 将可见的个人简介纳入表达可信度扫描，不漏检 basics.summary
  const scanItems: FlatItem[] = [...items];
  const summaryText = htmlToText(resume.basics.summary || "").trim();
  if (summaryText && isFieldVisible(resume, "summary")) {
    scanItems.unshift({
      sectionId: "basics",
      sectionType: "basics",
      sectionTitle: "个人简介",
      itemId: "summary",
      text: summaryText,
      heading: "个人简介",
    });
  }

  // 空泛动词 / 黑话（去重词表，单条内按唯一命中计分）
  let buzzTotal = 0;
  for (const it of scanItems) {
    const hits = Array.from(new Set(BUZZWORDS.filter((w) => it.text.includes(w))));
    if (hits.length > 0) {
      buzzTotal += hits.length;
      issues.push({
        id: nextIssueId(),
        dimension: "aiTaste",
        severity: hits.length >= 2 ? "error" : "warn",
        message: `「${hits.join("、")}」：空泛黑话，建议换成具体做了什么`,
        targetSectionId: it.sectionId,
        targetItemId: it.sectionId === "basics" ? undefined : it.itemId,
        highlight: hits[0],
        rewriteKind: it.sectionId === "basics" ? undefined : "buzz",
        penalty: hits.length * PENALTY.buzzPerHit,
      });
    }
  }
  penalty += Math.min(PENALTY.buzzCap, buzzTotal * PENALTY.buzzPerHit);

  // 过度形容词（单条命中 >= 2 处才计入扣分并提示，避免隐性扣分却无问题条目）
  let adjTotal = 0;
  for (const it of scanItems) {
    const hits = Array.from(new Set(OVER_ADJECTIVES.filter((w) => it.text.includes(w))));
    if (hits.length >= 2) {
      adjTotal += hits.length;
      issues.push({
        id: nextIssueId(),
        dimension: "aiTaste",
        severity: "warn",
        message: `「${hits.join("、")}」等形容词偏多，用事实和数据替代自夸`,
        targetSectionId: it.sectionId,
        targetItemId: it.sectionId === "basics" ? undefined : it.itemId,
        highlight: hits[0],
        rewriteKind: it.sectionId === "basics" ? undefined : "adjective",
        penalty: hits.length * PENALTY.adjPerHit,
      });
    }
  }
  penalty += Math.min(PENALTY.adjCap, adjTotal * PENALTY.adjPerHit);

  // 无主体成就
  let vagueTotal = 0;
  for (const it of scanItems) {
    const hits = Array.from(new Set(VAGUE_ACHIEVEMENTS.filter((w) => it.text.includes(w))));
    vagueTotal += hits.length;
    for (const h of hits) {
      issues.push({
        id: nextIssueId(),
        dimension: "aiTaste",
        severity: "warn",
        message: `「${h}」缺少具体动作和数字，HR 会追问“具体是多少”`,
        targetSectionId: it.sectionId,
        targetItemId: it.sectionId === "basics" ? undefined : it.itemId,
        highlight: h,
        rewriteKind: it.sectionId === "basics" ? undefined : "vague",
        penalty: PENALTY.vaguePerHit,
      });
    }
  }
  penalty += Math.min(PENALTY.vagueCap, vagueTotal * PENALTY.vaguePerHit);

  // 数字无锚点
  for (const it of scanItems) {
    const percents = it.text.match(PERCENT_PATTERN) ?? [];
    if (percents.length > 0 && !ANCHOR_PATTERN.test(it.text)) {
      issues.push({
        id: nextIssueId(),
        dimension: "aiTaste",
        severity: "info",
        message: `「${percents[0]}」缺少基线锚点（从多少到多少？怎么算的？）`,
        targetSectionId: it.sectionId,
        targetItemId: it.sectionId === "basics" ? undefined : it.itemId,
        highlight: percents[0],
        penalty: PENALTY.noAnchor,
      });
      penalty += PENALTY.noAnchor;
    }
  }

  // 完美对称结构（仅检查可见分区与可见条目）
  for (const section of resume.sections) {
    if (section.visible === false) continue;
    const texts = section.items
      .filter((i) => i.visible !== false)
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

  const score = clampScore(100 - penalty);
  const summary =
    score === 100
      ? "表达具体克制，未发现空泛黑话、堆砌形容词或模板化句式"
      : `发现 ${issues.length} 处空泛表达或缺少基线的问题，替换为具体事实可明显提分`;
  return { score, summary, issues };
}

// ---------------------------------------------------------------------------
// 2. 量化缺失检测
// ---------------------------------------------------------------------------

function isExperienceItem(it: FlatItem): boolean {
  if (it.sectionType === "work" || it.sectionType === "project") return true;
  if (it.sectionType === "custom") {
    return (
      EXPERIENCE_CUSTOM_TITLE_RE.test(it.sectionTitle) ||
      EXPERIENCE_CUSTOM_TITLE_RE.test(it.heading ?? "")
    );
  }
  return false;
}

function detectQuantification(items: FlatItem[]) {
  const issues: CheckupIssue[] = [];
  const configuredWeakVerbs =
    Array.isArray(config.quantification.weakVerbs) && config.quantification.weakVerbs.length > 0
      ? config.quantification.weakVerbs
      : WEAK_VERBS;

  const contentItems = items.filter(
    (it) => isExperienceItem(it) && effectiveTextLength(it.text.trim()) >= 8
  );
  if (contentItems.length === 0) {
    issues.push({
      id: nextIssueId(),
      dimension: "quantification",
      severity: "warn",
      message: "工作/项目/实习经历缺少可评估正文；先写清动作、对象和产出，再判断成果证据",
      penalty: 50,
    });
    return {
      score: 50,
      summary: "工作/项目/实习经历缺少可评估正文，补充具体经历后可准确评分",
      issues,
    };
  }

  let weakWithoutEvidence = 0;
  let itemsWithEvidence = 0;
  const itemsWithoutEvidence: FlatItem[] = [];

  for (const it of contentItems) {
    const hasEvidence = hasOutcomeEvidence(it.text);
    if (hasEvidence) itemsWithEvidence += 1;
    else itemsWithoutEvidence.push(it);
    const weakHit = findWeakVerb(it.text, configuredWeakVerbs);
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
        penalty: PENALTY.weakVerbNoNumber,
      });
    }
  }

  const ratio = itemsWithEvidence / contentItems.length;
  const target = config.quantification.minNumericRatio;
  let score = clampScore((ratio / target) * 100);
  score = clampScore(score - weakWithoutEvidence * 8);

  if (score < 100 && issues.length === 0) {
    const firstGap = itemsWithoutEvidence[0];
    issues.push({
      id: nextIssueId(),
      dimension: "quantification",
      severity: "warn",
      message: `${itemsWithoutEvidence.length}/${contentItems.length} 段经历缺少可核对的成果、规模或交付证据，补充具体产出可提升说服力`,
      targetSectionId: firstGap?.sectionId,
      targetItemId: firstGap?.itemId,
      penalty: 100 - score,
    });
  }

  const summary =
    score === 100
      ? "核心经历普遍包含可核对的产出、范围或前后对比证据"
      : `${itemsWithEvidence}/${contentItems.length} 段经历具备可核对成果证据，建议为其余经历补充产出或规模`;
  return { score: clampScore(score), summary, issues };
}

// ---------------------------------------------------------------------------
// 3. ATS 解析风险检测（模板结构 + 非纯文本元素静态分析）
// ---------------------------------------------------------------------------

const ATS_DECORATIVE_SYMBOL_RE =
  /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}★☆◆◇■□▲△▼▽▶▷➤➢✔✘]/gu;

function detectAts(resume: Resume, items: FlatItem[]) {
  const hasVisiblePhoto = Boolean(
    resume.basics.photo?.trim() && (resume.basics.photoConfig?.visible ?? true)
  );
  const imageOnlyCertificateCount = resume.sections
    .filter((section) => section.type === "certificates" && (section.visible ?? true))
    .flatMap((section) => section.items)
    .filter(
      (item) =>
        (item.visible ?? true) &&
        Boolean(item.photoUrl?.trim()) &&
        !item.heading?.trim() &&
        !htmlToText(item.text || "").trim()
    ).length;

  const textPool = [
    isFieldVisible(resume, "summary") ? htmlToText(resume.basics.summary || "") : "",
    ...items.map((item) => `${item.heading ?? ""} ${item.text}`),
  ].join("\n");
  const decorativeSymbolSamples = Array.from(
    new Set(textPool.match(ATS_DECORATIVE_SYMBOL_RE) ?? [])
  );

  return materializeObjectiveResult(
    "ats",
    evaluateAts({
      templateId: resume.meta.templateId,
      hasVisiblePhoto,
      imageOnlyCertificateCount,
      decorativeSymbolSamples,
    })
  );
}

// ---------------------------------------------------------------------------
// 4. 时间线逻辑检查
// ---------------------------------------------------------------------------

function monthIndex(ym?: string): number | null {
  if (!ym) return null;
  const [y, m] = ym.split("-").map(Number);
  if (!y || !Number.isFinite(y)) return null;
  return y * 12 + (m || 1) - 1;
}

interface MonthInterval {
  start: number;
  end: number;
  lastItem: FlatItem;
  firstItem: FlatItem;
}

function mergeIntervals(intervals: MonthInterval[]): MonthInterval[] {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: MonthInterval[] = [{ ...sorted[0] }];
  for (let i = 1; i < sorted.length; i++) {
    const cur = sorted[i];
    const top = merged[merged.length - 1];
    if (cur.start <= top.end) {
      if (cur.end > top.end) {
        top.end = cur.end;
        top.lastItem = cur.lastItem;
      }
    } else {
      merged.push({ ...cur });
    }
  }
  return merged;
}

/** 计算区间 [gapStart, gapEnd] 被教育经历覆盖后的最大连续未覆盖月数 */
function uncoveredGapMonths(
  gapStart: number,
  gapEnd: number,
  educationIntervals: Array<{ start: number; end: number }>
): number {
  if (gapEnd <= gapStart) return 0;
  let segments: Array<{ start: number; end: number }> = [{ start: gapStart, end: gapEnd }];
  for (const edu of educationIntervals) {
    if (edu.end <= gapStart || edu.start >= gapEnd) continue;
    const next: Array<{ start: number; end: number }> = [];
    for (const seg of segments) {
      if (edu.end <= seg.start || edu.start >= seg.end) {
        next.push(seg);
        continue;
      }
      if (edu.start > seg.start) next.push({ start: seg.start, end: edu.start });
      if (edu.end < seg.end) next.push({ start: edu.end, end: seg.end });
    }
    segments = next;
    if (segments.length === 0) return 0;
  }
  return segments.reduce((max, seg) => Math.max(max, seg.end - seg.start), 0);
}

function detectTimeline(_resume: Resume, items: FlatItem[]) {
  const issues: CheckupIssue[] = [];
  const now = new Date();
  const nowIdx = now.getFullYear() * 12 + now.getMonth();
  const maxGapDays =
    typeof config.timeline.maxGapDays === "number" && config.timeline.maxGapDays > 0
      ? config.timeline.maxGapDays
      : 92;

  const timelinePenalty = (severity: CheckupIssue["severity"]): number =>
    severity === "error"
      ? PENALTY.timelineError
      : severity === "warn"
        ? PENALTY.timelineWarn
        : PENALTY.timelineInfo;

  // 1) 日期倒挂（结束早于开始）+ 未来日期（教育经历允许合理的预计毕业时间）
  for (const it of items) {
    const s = monthIndex(it.start);
    const e = monthIndex(it.end);
    if (s !== null && e !== null && e < s) {
      issues.push({
        id: nextIssueId(),
        dimension: "timeline",
        severity: "error",
        message: `「${it.heading || "某条目"}」结束时间早于开始时间，请检查起止日期`,
        targetSectionId: it.sectionId,
        targetItemId: it.itemId,
        penalty: PENALTY.timelineError,
      });
      continue;
    }

    if (it.sectionType === "education") {
      // 在读学生常见预计毕业时间（允许未来 5 年内的毕业日期，不判报错）
      const startInvalid = s !== null && s > nowIdx + 12;
      const endTooFar = e !== null && e > nowIdx + 60;
      if (startInvalid || endTooFar) {
        issues.push({
          id: nextIssueId(),
          dimension: "timeline",
          severity: "error",
          message: `「${it.heading || "教育经历"}」日期超出合理范围，请检查`,
          targetSectionId: it.sectionId,
          targetItemId: it.itemId,
          penalty: PENALTY.timelineError,
        });
      }
      continue;
    }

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

  // 2) 工作经历：重叠 + 合并区间后的真实空窗（扣除脱产读研/留学等教育覆盖期）
  const datedWork = items
    .filter((it) => {
      if (it.sectionType !== "work") return false;
      const s = monthIndex(it.start);
      if (s === null) return false;
      const e = monthIndex(it.end);
      return e === null || e >= s;
    })
    .sort((a, b) => monthIndex(a.start)! - monthIndex(b.start)!);

  for (let i = 0; i < datedWork.length; i++) {
    for (let j = i + 1; j < datedWork.length; j++) {
      const a = datedWork[i];
      const b = datedWork[j];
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

  const educationIntervals = items
    .filter((it) => it.sectionType === "education")
    .flatMap((it) => {
      const s = monthIndex(it.start);
      if (s === null) return [];
      const e = monthIndex(it.end) ?? nowIdx;
      return e >= s ? [{ start: s, end: e }] : [];
    });

  const mergedWork = mergeIntervals(
    datedWork.map((it) => ({
      start: monthIndex(it.start)!,
      end: monthIndex(it.end) ?? nowIdx,
      firstItem: it,
      lastItem: it,
    }))
  );

  for (let i = 0; i + 1 < mergedWork.length; i++) {
    const prev = mergedWork[i];
    const next = mergedWork[i + 1];
    const gapMonths = uncoveredGapMonths(prev.end, next.start, educationIntervals);
    if (gapMonths * 30.4375 > maxGapDays) {
      issues.push({
        id: nextIssueId(),
        dimension: "timeline",
        severity: "warn",
        message: `${prev.lastItem.heading || "经历"} 之后存在约 ${gapMonths} 个月空窗，建议补充说明`,
        targetSectionId: next.firstItem.sectionId,
        targetItemId: next.firstItem.itemId,
        penalty: PENALTY.timelineWarn,
      });
    }
  }

  const penalty = issues.reduce((acc, i) => acc + (i.penalty ?? timelinePenalty(i.severity)), 0);
  const score = clampScore(100 - penalty);
  const summary =
    score === 100
      ? "各段经历起止时间连贯，未发现倒挂、异常未来日期或未说明空窗"
      : `发现 ${issues.length} 处时间线异常或空窗，建议核对起止日期`;
  return { score, summary, issues };
}

// ---------------------------------------------------------------------------
// 5. 篇幅（一页纸）检测
// ---------------------------------------------------------------------------

function detectLength(resume: Resume, items: FlatItem[]) {
  const issues: CheckupIssue[] = [];
  const { charsPerPage, idealPages } = config.length;
  const summaryLen = isFieldVisible(resume, "summary")
    ? effectiveTextLength(htmlToText(resume.basics.summary || ""))
    : 0;
  const totalChars =
    summaryLen + items.reduce((acc, it) => acc + effectiveTextLength(it.text), 0);

  const pages = totalChars / charsPerPage;
  const maxOnePageThreshold = idealPages + 0.2;
  const tooLong = pages > maxOnePageThreshold;

  let score: number;
  if (pages <= maxOnePageThreshold) score = 100;
  else if (pages <= 1.4) score = 80;
  else if (pages <= 1.7) score = 60;
  else score = 40;

  if (tooLong) {
    issues.push({
      id: nextIssueId(),
      dimension: "length",
      severity: pages > config.length.warnPages ? "error" : "warn",
      message: `当前内容约 ${pages.toFixed(1)} 页，应届/初级岗位建议压缩至 ${idealPages} 页`,
      penalty: 100 - score,
    });
  } else if (totalChars < 120) {
    issues.push({
      id: nextIssueId(),
      dimension: "length",
      severity: "info",
      message: "内容偏少，补充经历后体检更准确",
    });
  }

  const summary =
    score === 100
      ? totalChars < 120
        ? "当前正文篇幅偏少，建议补充完整经历细节"
        : `当前内容约 ${Math.max(0.1, pages).toFixed(1)} 页，篇幅控制在一页纸舒适范围内`
      : `当前内容约 ${pages.toFixed(1)} 页，超出推荐的一页纸篇幅`;
  return { score: clampScore(score), summary, issues };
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

export function runCheckup(
  resume: Resume,
  options: RunCheckupOptions = {}
): CheckupReport {
  const items = flatten(resume);
  const objectiveFacts = buildObjectiveFacts(resume);
  const weights = config.weights as Record<CheckupDimensionId, number>;

  if (options.singleSnippetMode) {
    const snippetDims: Record<
      "aiTaste" | "quantification" | "readability",
      {
        score: number;
        issues: CheckupIssue[];
        summary?: string;
        facets?: DimensionScore["facets"];
      }
    > = {
      aiTaste: detectAiTaste(resume, items),
      quantification: detectQuantification(items),
      readability: detectReadability(objectiveFacts),
    };
    const snippetOrder: Array<"aiTaste" | "quantification" | "readability"> = [
      "aiTaste",
      "quantification",
      "readability",
    ];
    const weightSum = snippetOrder.reduce((sum, d) => sum + weights[d], 0);
    const dimensions: DimensionScore[] = snippetOrder.map((d) => {
      const normalizedWeight = weights[d] / weightSum;
      return {
        dimension: d,
        score: snippetDims[d].score,
        weight: normalizedWeight,
        issues: snippetDims[d].issues.map((issue) =>
          attachTotalPenalty(issue, normalizedWeight)
        ),
        summary: snippetDims[d].summary,
        facets: snippetDims[d].facets,
      };
    });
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
    ats: detectAts(resume, items),
    timeline: detectTimeline(resume, items),
    length: detectLength(resume, items),
  };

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
    issues: dims[d].issues.map((issue) => attachTotalPenalty(issue, weights[d])),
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
 * 「单栏结构对 ATS 更友好」「内容偏少」一类，单独一行展示，
 * 不计入「发现 N 处可优化」。
 */
export function isPositiveNote(issue: CheckupIssue): boolean {
  return issue.severity === "info" && !issue.penalty;
}
