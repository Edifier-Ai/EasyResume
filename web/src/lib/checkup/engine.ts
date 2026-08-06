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
  ANCHOR_PATTERN,
  BUZZWORDS,
  NUMBER_PATTERN,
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

function clampScore(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

// ---------------------------------------------------------------------------
// 1. AI味检测
// ---------------------------------------------------------------------------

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
      });
    }
  }
  penalty += Math.min(30, buzzTotal * 6);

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
      });
    }
  }
  penalty += Math.min(20, adjTotal * 4);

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
      });
    }
  }
  penalty += Math.min(20, vagueTotal * 7);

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
      });
      penalty += 4;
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
          message: `「${section.title}」连续条目句式长度高度一致，AI 痕迹明显，建议错落一些`,
          targetSectionId: section.id,
        });
        penalty += 12;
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
  const contentItems = items.filter((it) => it.text.length > 0);
  if (contentItems.length === 0) {
    return { score: 100, issues };
  }

  let weakWithoutNumber = 0;
  let itemsWithNumber = 0;

  for (const it of contentItems) {
    const hasNumber = NUMBER_PATTERN.test(it.text);
    if (hasNumber) itemsWithNumber += 1;
    const weakHit = WEAK_VERBS.find((w) => it.text.includes(w));
    if (weakHit && !hasNumber) {
      weakWithoutNumber += 1;
      issues.push({
        id: nextIssueId(),
        dimension: "quantification",
        severity: "warn",
        message: `用了「${weakHit}」但没有数据支撑——规模、频次、结果能量化吗？`,
        targetSectionId: it.sectionId,
        targetItemId: it.itemId,
        highlight: weakHit,
      });
    }
  }

  const ratio = itemsWithNumber / contentItems.length;
  const target = config.quantification.minNumericRatio;
  let score = clampScore((ratio / target) * 100);
  score = clampScore(score - weakWithoutNumber * 8);
  return { score: clampScore(score), issues };
}

// ---------------------------------------------------------------------------
// 3. ATS 解析风险检测（模板结构静态分析）
// ---------------------------------------------------------------------------

function detectAts(resume: Resume) {
  const issues: CheckupIssue[] = [];
  const isModern = resume.meta.templateId === "modern";

  if (isModern) {
    issues.push({
      id: nextIssueId(),
      dimension: "ats",
      severity: "warn",
      message: "双栏排版：部分 ATS 会错乱解析左右栏顺序，投递传统大厂建议用经典单栏",
    });
    issues.push({
      id: nextIssueId(),
      dimension: "ats",
      severity: "info",
      message: "联系方式位于侧栏，个别 ATS 可能漏读，建议经典模板投递",
    });
    return { score: 62, issues };
  }

  issues.push({
    id: nextIssueId(),
    dimension: "ats",
    severity: "info",
    message: "经典单栏结构对 ATS 最友好，解析风险低",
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
      });
    }
  }

  const penalty = issues.reduce(
    (acc, i) => acc + (i.severity === "error" ? 30 : i.severity === "warn" ? 18 : 5),
    0
  );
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
  if (pages > idealPages + 0.2) {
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
    });
  }

  let score: number;
  if (pages <= idealPages) score = 100;
  else if (pages <= 1.3) score = 80;
  else if (pages <= 1.6) score = 60;
  else score = 40;
  return { score: clampScore(score), issues };
}

// ---------------------------------------------------------------------------

export function runCheckup(resume: Resume): CheckupReport {
  const items = flatten(resume);

  const dims: Record<CheckupDimensionId, { score: number; issues: CheckupIssue[] }> = {
    aiTaste: detectAiTaste(resume, items),
    quantification: detectQuantification(items),
    ats: detectAts(resume),
    timeline: detectTimeline(resume, items),
    length: detectLength(resume, items),
  };

  const weights = config.weights as Record<CheckupDimensionId, number>;
  const order: CheckupDimensionId[] = [
    "aiTaste",
    "quantification",
    "ats",
    "timeline",
    "length",
  ];

  const dimensions: DimensionScore[] = order.map((d) => ({
    dimension: d,
    score: dims[d].score,
    weight: weights[d],
    issues: dims[d].issues,
  }));

  const total = clampScore(
    dimensions.reduce((acc, d) => acc + d.score * d.weight, 0)
  );

  return { total, dimensions, computedAt: new Date().toISOString() };
}

export const DIMENSION_LABELS: Record<CheckupDimensionId, string> = {
  aiTaste: "AI味",
  quantification: "量化密度",
  ats: "ATS 兼容",
  timeline: "时间线",
  length: "篇幅",
};
