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
  EXPERIENCE_CUSTOM_TITLE_RE,
  type ObjectiveDimensionResult,
  type ObjectiveResumeFacts,
} from "./objectiveDimensions";
import {
  ABSOLUTE_RATIO_CONTEXT_RE,
  ANCHOR_PATTERN,
  effectiveTextLength,
  findBuzzwords,
  findOverAdjectives,
  findVagueAchievements,
  findWeakVerb,
  PERCENT_PATTERN,
  WEAK_VERBS,
} from "./lexicon";

function shortHash(value: string): string {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

/** 单次体检内的确定性语义 ID 生成器：相同问题跨次重算保持稳定 ID，避免忽略/聚焦状态失效 */
function createIssueIdFactory() {
  const seen = new Map<string, number>();
  return (
    dimension: CheckupDimensionId,
    rule: string,
    seed: {
      sectionId?: string;
      itemId?: string;
      basicField?: string;
      key?: string;
    }
  ): string => {
    const raw = [
      dimension,
      rule,
      seed.sectionId ?? "",
      seed.itemId ?? "",
      seed.basicField ?? "",
      seed.key ?? "",
    ].join("|");
    const base = `chk-${dimension}-${shortHash(raw)}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  };
}

type IssueIdFactory = ReturnType<typeof createIssueIdFactory>;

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
  subheading?: string;
  start?: string;
  end?: string;
}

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
        subheading: item.subheading,
        start: item.dates?.start,
        end: item.dates?.end,
      });
    }
  }
  return out;
}

function buildObjectiveFacts(resume: Resume): ObjectiveResumeFacts {
  const visibleSections = resume.sections.filter((section) => section.visible ?? true);
  const fieldVisible = (key: "email" | "phone" | "label" | "summary") =>
    resume.basics.fieldOrder.find((field) => field.key === key)?.visible ?? true;

  return {
    basics: {
      name: resume.basics.name,
      label: resume.basics.label,
      email: resume.basics.email,
      phone: resume.basics.phone,
      emailVisible: fieldVisible("email"),
      phoneVisible: fieldVisible("phone"),
      labelVisible: fieldVisible("label"),
      summary: htmlToText(resume.basics.summary || ""),
      summaryVisible: fieldVisible("summary"),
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
  result: ObjectiveDimensionResult,
  makeId: IssueIdFactory
) {
  return {
    score: result.score,
    summary: result.summary,
    facets: result.facets,
    issues: result.issues.map((issue) => ({
      ...issue,
      id: makeId(dimension, issue.quickFix?.kind ?? issue.severity, {
        sectionId: issue.targetSectionId,
        itemId: issue.targetItemId,
        basicField: issue.targetBasicField,
        key: issue.highlight ?? issue.message,
      }),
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
  noAnchorCap: 12,
  symmetry: 12,
  weakVerbNoNumber: 8,
  timelineError: 30,
  timelineWarn: 18,
  timelineOverlapCap: 36,
  timelineInfo: 5,
} as const;

const DATE_OR_VERSION_PATTERN =
  /(?:19|20)\d{2}(?:[./-](?:0?[1-9]|1[0-2]))?|\b(?:v|ver(?:sion)?\s*)\d+(?:\.\d+){1,3}\b/gi;
const MEANINGFUL_NUMBER_PATTERN =
  /(?:[$€£¥]\s*\d+(?:[.,]\d+)?(?:\s*[kKmMbB])?|\d+(?:\.\d+)?\s*(?:%|万|亿|倍|名|人|场|篇|家|台|笔|单|条|项|小时|分钟|秒|元|万元|亿元|qps|tps|rps|req\/s|ms\b|s\b|[kKmMbBwWxX]\b|users?\b|customers?\b|clients?\b|teams?\b|engineers?\b|projects?\b|days?\b|hours?\b|minutes?\b))/i;
const SCALED_COUNT_PATTERN =
  /(?:覆盖|服务|支撑|支持|承接|管理|带领|协调|处理|优化|重构|上线|交付|节省|减少|提升|缩短|压降|转化|沉淀|搭建)[^，。；\n]{0,12}\d+(?:\.\d+)?\+?\s*(?:个|次|天|周|套|款|版)/i;
const RESULT_EVIDENCE_PATTERN =
  /(从[^，。；\n]{1,30}(?:到|至|→|提升为|降低为|优化为|压缩为|缩短为|降为|升为)|覆盖[^，。；\n]{2,30}|交付[^，。；\n]{2,24}(?:系统|平台|模块|组件|工具|看板|方案|框架|文档|报告|服务|版本|项目|产品|能力)|上线[^，。；\n]{2,24}(?:支持|支撑|覆盖|承接|降低|提升|节省|稳定运行|至今)|产出[^，。；\n]{2,30}|解决[^，。；\n]{2,30}|形成[^，。；\n]{0,16}(?:文档|规范|标准|手册|报告|方案|模板|组件库|工具库|知识库|SOP|流程)|(?:被|供)[^，。；\n]{2,20}复用|\b(?:delivered|launched|shipped|deployed|reduced|increased|improved|saved|migrated|automated|architected|resolved)\b)/i;

function hasOutcomeEvidence(text: string): boolean {
  const withoutDatesAndVersions = text.replace(DATE_OR_VERSION_PATTERN, "");
  return (
    MEANINGFUL_NUMBER_PATTERN.test(withoutDatesAndVersions) ||
    SCALED_COUNT_PATTERN.test(withoutDatesAndVersions) ||
    ANCHOR_PATTERN.test(withoutDatesAndVersions) ||
    RESULT_EVIDENCE_PATTERN.test(withoutDatesAndVersions)
  );
}

/** 类别扣分触发封顶时，按实际封顶值等比例缩放该类各条 issue 的展示扣分 */
function capCategoryIssues(categoryIssues: CheckupIssue[], cap: number): number {
  const rawTotal = categoryIssues.reduce((sum, issue) => sum + (issue.penalty ?? 0), 0);
  if (rawTotal <= 0) return 0;
  const effective = Math.min(cap, rawTotal);
  if (rawTotal > cap) {
    const scale = cap / rawTotal;
    for (const issue of categoryIssues) {
      if (typeof issue.penalty === "number" && issue.penalty > 0) {
        issue.penalty = Math.max(1, Math.round(issue.penalty * scale));
      }
    }
  }
  return effective;
}

function hasSymmetricWindow(lengths: number[], windowSize: number, tolerance: number): boolean {
  if (lengths.length < windowSize) return false;
  for (let start = 0; start + windowSize <= lengths.length; start += 1) {
    const slice = lengths.slice(start, start + windowSize);
    const avg = slice.reduce((a, b) => a + b, 0) / slice.length;
    if (avg <= 10) continue;
    if (slice.every((len) => Math.abs(len - avg) / avg < tolerance)) {
      return true;
    }
  }
  return false;
}

function detectAiTaste(resume: Resume, items: FlatItem[], makeId: IssueIdFactory) {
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

  // 1) 空泛动词 / 黑话（掩码安全技术词并支持中英文；最高定级 warn，避免阻塞首筛）
  const buzzIssues: CheckupIssue[] = [];
  for (const it of scanItems) {
    const hits = findBuzzwords(it.text);
    if (hits.length > 0) {
      const isBasics = it.sectionId === "basics";
      buzzIssues.push({
        id: makeId("aiTaste", "buzz", {
          sectionId: it.sectionId,
          itemId: isBasics ? undefined : it.itemId,
          basicField: isBasics ? "summary" : undefined,
          key: hits.join(","),
        }),
        dimension: "aiTaste",
        severity: "warn",
        message: `「${hits.join("、")}」偏空泛，建议直接写具体做了什么`,
        targetSectionId: it.sectionId,
        targetItemId: isBasics ? undefined : it.itemId,
        ...(isBasics ? { targetBasicField: "summary" as const } : {}),
        highlight: hits[0],
        rewriteKind: isBasics ? undefined : "buzz",
        penalty: hits.length * PENALTY.buzzPerHit,
      });
    }
  }
  issues.push(...buzzIssues);
  penalty += capCategoryIssues(buzzIssues, PENALTY.buzzCap);

  // 2) 过度形容词（单条命中 >= 2 处才计入扣分并提示）
  const adjIssues: CheckupIssue[] = [];
  for (const it of scanItems) {
    const hits = findOverAdjectives(it.text);
    if (hits.length >= 2) {
      const isBasics = it.sectionId === "basics";
      adjIssues.push({
        id: makeId("aiTaste", "adj", {
          sectionId: it.sectionId,
          itemId: isBasics ? undefined : it.itemId,
          basicField: isBasics ? "summary" : undefined,
          key: hits.join(","),
        }),
        dimension: "aiTaste",
        severity: "warn",
        message: `「${hits.join("、")}」等主观修饰词偏多，建议改写为具体做法与结果`,
        targetSectionId: it.sectionId,
        targetItemId: isBasics ? undefined : it.itemId,
        ...(isBasics ? { targetBasicField: "summary" as const } : {}),
        highlight: hits[0],
        rewriteKind: isBasics ? undefined : "adjective",
        penalty: hits.length * PENALTY.adjPerHit,
      });
    }
  }
  issues.push(...adjIssues);
  penalty += capCategoryIssues(adjIssues, PENALTY.adjCap);

  // 3) 无主体成就
  const vagueIssues: CheckupIssue[] = [];
  for (const it of scanItems) {
    const hits = findVagueAchievements(it.text);
    const isBasics = it.sectionId === "basics";
    for (const h of hits) {
      vagueIssues.push({
        id: makeId("aiTaste", "vague", {
          sectionId: it.sectionId,
          itemId: isBasics ? undefined : it.itemId,
          basicField: isBasics ? "summary" : undefined,
          key: h,
        }),
        dimension: "aiTaste",
        severity: "warn",
        message: `「${h}」比较笼统，建议补上具体做法或结果数据`,
        targetSectionId: it.sectionId,
        targetItemId: isBasics ? undefined : it.itemId,
        ...(isBasics ? { targetBasicField: "summary" as const } : {}),
        highlight: h,
        rewriteKind: isBasics ? undefined : "vague",
        penalty: PENALTY.vaguePerHit,
      });
    }
  }
  issues.push(...vagueIssues);
  penalty += capCategoryIssues(vagueIssues, PENALTY.vagueCap);

  // 4) 数字无锚点（豁免可用率/覆盖率/排名等绝对比率，维度级封顶）
  const noAnchorIssues: CheckupIssue[] = [];
  for (const it of scanItems) {
    const percents = it.text.match(PERCENT_PATTERN) ?? [];
    if (
      percents.length > 0 &&
      !ANCHOR_PATTERN.test(it.text) &&
      !ABSOLUTE_RATIO_CONTEXT_RE.test(it.text)
    ) {
      const isBasics = it.sectionId === "basics";
      noAnchorIssues.push({
        id: makeId("aiTaste", "noAnchor", {
          sectionId: it.sectionId,
          itemId: isBasics ? undefined : it.itemId,
          basicField: isBasics ? "summary" : undefined,
          key: percents[0],
        }),
        dimension: "aiTaste",
        severity: "info",
        message: `「${percents[0]}」建议补上前后对比（例如从多少提升到多少）`,
        targetSectionId: it.sectionId,
        targetItemId: isBasics ? undefined : it.itemId,
        ...(isBasics ? { targetBasicField: "summary" as const } : {}),
        highlight: percents[0],
        penalty: PENALTY.noAnchor,
      });
    }
  }
  issues.push(...noAnchorIssues);
  penalty += capCategoryIssues(noAnchorIssues, PENALTY.noAnchorCap);

  // 5) 完美对称结构（分区多条目滑动窗口 + 单条目内多条 bullet 滑动窗口）
  for (const section of resume.sections) {
    if (section.visible === false) continue;
    const visibleItems = section.items.filter((i) => i.visible !== false);
    const itemLengths = visibleItems
      .map((i) => effectiveTextLength(htmlToText(i.text)))
      .filter((len) => len > 0);

    if (hasSymmetricWindow(itemLengths, cfg.symmetryWindow, cfg.symmetryLengthTolerance)) {
      issues.push({
        id: makeId("aiTaste", "symmetry-section", { sectionId: section.id }),
        dimension: "aiTaste",
        severity: "warn",
        message: `「${section.title}」连续几段字数与句式几乎一样，重点不突出，建议核心经历详写、次要经历简写`,
        targetSectionId: section.id,
        penalty: PENALTY.symmetry,
      });
      penalty += PENALTY.symmetry;
      continue;
    }

    for (const item of visibleItems) {
      const bulletLengths = htmlToText(item.text)
        .split(/\n+/)
        .map((line) => line.replace(/^[•*\-▪●]\s*/, "").trim())
        .filter((line) => line.length > 0)
        .map((line) => effectiveTextLength(line));
      if (hasSymmetricWindow(bulletLengths, cfg.symmetryWindow, cfg.symmetryLengthTolerance)) {
        issues.push({
          id: makeId("aiTaste", "symmetry-item", {
            sectionId: section.id,
            itemId: item.id,
          }),
          dimension: "aiTaste",
          severity: "warn",
          message: `「${item.heading || section.title}」连续多条要点的字数几乎相同，容易显得模板化，建议重点产出详写、次要工作精简`,
          targetSectionId: section.id,
          targetItemId: item.id,
          penalty: PENALTY.symmetry,
        });
        penalty += PENALTY.symmetry;
        break;
      }
    }
  }

  const score = clampScore(100 - penalty);
  const summary =
    score === 100
      ? "用词具体实在，未见空话套话或主观修饰堆砌"
      : `有 ${issues.length} 处表述偏空泛或缺少前后对比，建议改为具体做法与结果`;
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

function detectQuantification(items: FlatItem[], makeId: IssueIdFactory) {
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
      id: makeId("quantification", "empty", {}),
      dimension: "quantification",
      severity: "warn",
      message: "工作、项目或实习经历尚未填写具体内容，请补充做过的事情与实际产出",
      penalty: 50,
    });
    return {
      score: 50,
      summary: "工作、项目或实习经历暂无具体正文，补充后即可评估成果细节",
      issues,
    };
  }

  let weakWithoutEvidence = 0;
  let itemsWithEvidence = 0;
  const nonWeakGapItems: FlatItem[] = [];
  const weakIssues: CheckupIssue[] = [];

  for (const it of contentItems) {
    const hasEvidence = hasOutcomeEvidence(it.text);
    if (hasEvidence) {
      itemsWithEvidence += 1;
      continue;
    }
    const weakHit = findWeakVerb(it.text, configuredWeakVerbs);
    if (weakHit) {
      weakWithoutEvidence += 1;
      weakIssues.push({
        id: makeId("quantification", "weakVerb", {
          sectionId: it.sectionId,
          itemId: it.itemId,
          key: weakHit,
        }),
        dimension: "quantification",
        severity: "warn",
        message: `写了「${weakHit}」但没展开具体成果，建议补充执行动作、业务规模或交付产出`,
        targetSectionId: it.sectionId,
        targetItemId: it.itemId,
        highlight: weakHit,
        rewriteKind: "weakVerb",
        penalty: PENALTY.weakVerbNoNumber,
      });
    } else {
      nonWeakGapItems.push(it);
    }
  }

  const ratio = itemsWithEvidence / contentItems.length;
  const target = config.quantification.minNumericRatio;
  const ratioScore = clampScore((ratio / target) * 100);
  const ratioPenalty = 100 - ratioScore;
  const score = clampScore(ratioScore - weakWithoutEvidence * PENALTY.weakVerbNoNumber);

  issues.push(...weakIssues);

  // 确保比例缺口扣分全部归因到明确条目，消除“扣分高于问题列表之和”
  if (ratioPenalty > 0) {
    if (nonWeakGapItems.length > 0) {
      const firstGap = nonWeakGapItems[0];
      issues.push({
        id: makeId("quantification", "ratioGap", {
          sectionId: firstGap.sectionId,
          itemId: firstGap.itemId,
        }),
        dimension: "quantification",
        severity: "warn",
        message: `${nonWeakGapItems.length}/${contentItems.length} 段经历只写了日常职责，建议补充处理规模、交付结果或前后变化`,
        targetSectionId: firstGap.sectionId,
        targetItemId: firstGap.itemId,
        penalty: ratioPenalty,
      });
    } else if (weakIssues.length > 0) {
      const share = Math.max(1, Math.round(ratioPenalty / weakIssues.length));
      for (const issue of weakIssues) {
        issue.penalty = (issue.penalty ?? 0) + share;
      }
    }
  }

  const summary =
    score === 100
      ? "主要经历均写明了具体产出、业务规模或前后对比"
      : `${itemsWithEvidence}/${contentItems.length} 段经历写出了具体结果，其余经历建议补上产出或规模`;
  return { score: clampScore(score), summary, issues };
}

// ---------------------------------------------------------------------------
// 3. ATS 解析风险检测（模板结构 + 非纯文本元素静态分析）
// ---------------------------------------------------------------------------

const ATS_DECORATIVE_SYMBOL_RE =
  /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}★☆◆◇■□▲△▼▽▶▷➤➢✔✘]/gu;

function detectAts(resume: Resume, items: FlatItem[], makeId: IssueIdFactory) {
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

  const symbolSet = new Set<string>();
  let decorativeSymbolTarget:
    | { sectionId: string; itemId?: string; basicField?: "label" | "summary" }
    | undefined;

  const scanSymbolChunk = (
    text: string,
    target: { sectionId: string; itemId?: string; basicField?: "label" | "summary" }
  ) => {
    if (!text) return;
    const matches = text.match(ATS_DECORATIVE_SYMBOL_RE);
    if (!matches || matches.length === 0) return;
    for (const sym of matches) symbolSet.add(sym);
    if (!decorativeSymbolTarget) decorativeSymbolTarget = target;
  };

  if (isFieldVisible(resume, "label")) {
    scanSymbolChunk(resume.basics.label || "", { sectionId: "basics", basicField: "label" });
  }
  if (isFieldVisible(resume, "summary")) {
    scanSymbolChunk(htmlToText(resume.basics.summary || ""), {
      sectionId: "basics",
      basicField: "summary",
    });
  }
  for (const section of resume.sections) {
    if (section.visible === false) continue;
    scanSymbolChunk(section.title || "", { sectionId: section.id });
  }
  for (const item of items) {
    scanSymbolChunk(`${item.heading ?? ""} ${item.subheading ?? ""} ${item.text}`, {
      sectionId: item.sectionId,
      itemId: item.itemId,
    });
  }

  return materializeObjectiveResult(
    "ats",
    evaluateAts({
      templateId: resume.meta.templateId,
      hasVisiblePhoto,
      imageOnlyCertificateCount,
      decorativeSymbolSamples: Array.from(symbolSet),
      decorativeSymbolTarget,
    }),
    makeId
  );
}

// ---------------------------------------------------------------------------
// 4. 时间线逻辑检查
// ---------------------------------------------------------------------------

type ParsedMonth = number | null | "invalid";

function parseMonthIndex(ym?: string): ParsedMonth {
  const raw = ym?.trim();
  if (!raw) return null;
  if (/^(?:至今|现在|present|current|now)$/i.test(raw)) return null;
  const match = raw.match(/^(\d{4})(?:[./\-年](\d{1,2})月?)?$/);
  if (!match) return "invalid";
  const year = Number(match[1]);
  const month = match[2] ? Number(match[2]) : 1;
  if (!Number.isFinite(year) || year < 1950 || year > 2100 || month < 1 || month > 12) {
    return "invalid";
  }
  return year * 12 + month - 1;
}

function monthIndex(ym?: string): number | null {
  const parsed = parseMonthIndex(ym);
  return typeof parsed === "number" ? parsed : null;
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

function detectTimeline(_resume: Resume, items: FlatItem[], makeId: IssueIdFactory) {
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

  // 1) 日期格式异常 + 日期倒挂 + 未来日期（教育经历允许合理预计毕业时间）
  for (const it of items) {
    const rawS = parseMonthIndex(it.start);
    const rawE = parseMonthIndex(it.end);
    if (rawS === "invalid" || rawE === "invalid") {
      issues.push({
        id: makeId("timeline", "invalidDate", {
          sectionId: it.sectionId,
          itemId: it.itemId,
        }),
        dimension: "timeline",
        severity: "error",
        message: `「${it.heading || "某段经历"}」起止日期格式有误，请使用 YYYY-MM（例如 2024-06）`,
        targetSectionId: it.sectionId,
        targetItemId: it.itemId,
        penalty: PENALTY.timelineError,
      });
      continue;
    }

    const s = rawS;
    const e = rawE;
    if (s !== null && e !== null && e < s) {
      issues.push({
        id: makeId("timeline", "inverted", {
          sectionId: it.sectionId,
          itemId: it.itemId,
        }),
        dimension: "timeline",
        severity: "error",
        message: `「${it.heading || "某段经历"}」结束时间早于开始时间，请核对起止月份`,
        targetSectionId: it.sectionId,
        targetItemId: it.itemId,
        penalty: PENALTY.timelineError,
      });
      continue;
    }

    if (it.sectionType === "education") {
      const startInvalid = s !== null && s > nowIdx + 12;
      const endTooFar = e !== null && e > nowIdx + 60;
      if (startInvalid || endTooFar) {
        issues.push({
          id: makeId("timeline", "eduRange", {
            sectionId: it.sectionId,
            itemId: it.itemId,
          }),
          dimension: "timeline",
          severity: "error",
          message: `「${it.heading || "教育经历"}」起止日期超出常见范围，请核对`,
          targetSectionId: it.sectionId,
          targetItemId: it.itemId,
          penalty: PENALTY.timelineError,
        });
      }
      continue;
    }

    if ((s !== null && s > nowIdx) || (e !== null && e > nowIdx)) {
      issues.push({
        id: makeId("timeline", "future", {
          sectionId: it.sectionId,
          itemId: it.itemId,
        }),
        dimension: "timeline",
        severity: "error",
        message: `「${it.heading || "某段经历"}」填了未来日期，请核对`,
        targetSectionId: it.sectionId,
        targetItemId: it.itemId,
        penalty: PENALTY.timelineError,
      });
    }
  }

  // 2) 工作经历：重叠（封顶防 O(n^2) 过度扣分）+ 合并区间后的真实空窗（含最近一段至今空窗）
  const datedWork = items
    .filter((it) => {
      if (it.sectionType !== "work") return false;
      const s = monthIndex(it.start);
      if (s === null) return false;
      const e = monthIndex(it.end);
      return e === null || e >= s;
    })
    .sort((a, b) => monthIndex(a.start)! - monthIndex(b.start)!);

  const overlapIssues: CheckupIssue[] = [];
  for (let i = 0; i < datedWork.length; i++) {
    for (let j = i + 1; j < datedWork.length; j++) {
      const a = datedWork[i];
      const b = datedWork[j];
      const aEnd = monthIndex(a.end) ?? nowIdx;
      const bStart = monthIndex(b.start)!;
      if (bStart < aEnd) {
        overlapIssues.push({
          id: makeId("timeline", "overlap", {
            sectionId: a.sectionId,
            itemId: a.itemId,
            key: `${a.itemId}:${b.itemId}`,
          }),
          dimension: "timeline",
          severity: "warn",
          message: `「${a.heading || "经历"}」与「${b.heading || "经历"}」时间有重叠，如为兼职可注明`,
          targetSectionId: a.sectionId,
          targetItemId: a.itemId,
          penalty: PENALTY.timelineWarn,
        });
      }
    }
  }
  const overlapPenalty = capCategoryIssues(overlapIssues, PENALTY.timelineOverlapCap);
  issues.push(...overlapIssues);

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
        id: makeId("timeline", "gap", {
          sectionId: next.firstItem.sectionId,
          itemId: next.firstItem.itemId,
          key: `${prev.lastItem.itemId}->${next.firstItem.itemId}`,
        }),
        dimension: "timeline",
        severity: "warn",
        message: `「${prev.lastItem.heading || "经历"}」之后有约 ${gapMonths} 个月空窗期，建议简短说明`,
        targetSectionId: next.firstItem.sectionId,
        targetItemId: next.firstItem.itemId,
        penalty: PENALTY.timelineWarn,
      });
    }
  }

  // 检查最近一段已结束工作距今的连续空窗（剔除脱产学习等教育覆盖期）
  if (mergedWork.length > 0) {
    const latest = mergedWork[mergedWork.length - 1];
    const latestHasExplicitEnd = monthIndex(latest.lastItem.end) !== null;
    if (latestHasExplicitEnd && latest.end < nowIdx) {
      const trailingGap = uncoveredGapMonths(latest.end, nowIdx, educationIntervals);
      if (trailingGap * 30.4375 > maxGapDays) {
        issues.push({
          id: makeId("timeline", "trailingGap", {
            sectionId: latest.lastItem.sectionId,
            itemId: latest.lastItem.itemId,
          }),
          dimension: "timeline",
          severity: "warn",
          message: `「${latest.lastItem.heading || "最近一段经历"}」结束至今已有约 ${trailingGap} 个月空窗期，如在职请留空结束时间，或简短说明期间安排`,
          targetSectionId: latest.lastItem.sectionId,
          targetItemId: latest.lastItem.itemId,
          penalty: PENALTY.timelineWarn,
        });
      }
    }
  }

  const nonOverlapPenalty = issues
    .filter((i) => !overlapIssues.includes(i))
    .reduce((acc, i) => acc + (i.penalty ?? timelinePenalty(i.severity)), 0);
  const score = clampScore(100 - nonOverlapPenalty - overlapPenalty);
  const summary =
    score === 100
      ? "各段经历起止时间衔接顺畅，无时间倒挂或异常空窗"
      : `有 ${issues.length} 处起止时间异常或空窗期，建议投递前核对`;
  return { score, summary, issues };
}

// ---------------------------------------------------------------------------
// 5. 篇幅检测（结合工作年限与版面密度估算）
// ---------------------------------------------------------------------------

function totalWorkMonths(items: FlatItem[]): number {
  const now = new Date();
  const nowIdx = now.getFullYear() * 12 + now.getMonth();
  const intervals = items
    .filter((it) => it.sectionType === "work")
    .flatMap((it) => {
      const s = monthIndex(it.start);
      if (s === null) return [];
      const e = Math.min(monthIndex(it.end) ?? nowIdx, nowIdx);
      return e >= s ? [{ start: s, end: e, firstItem: it, lastItem: it }] : [];
    });
  return mergeIntervals(intervals).reduce((sum, seg) => sum + Math.max(1, seg.end - seg.start + 1), 0);
}

function detectLength(resume: Resume, items: FlatItem[], makeId: IssueIdFactory) {
  const issues: CheckupIssue[] = [];
  const { charsPerPage } = config.length;
  const seniorProfile = totalWorkMonths(items) >= 60;
  const idealPages = seniorProfile ? 2 : config.length.idealPages;

  const summaryLen = isFieldVisible(resume, "summary")
    ? effectiveTextLength(htmlToText(resume.basics.summary || ""))
    : 0;
  const bodyChars =
    summaryLen + items.reduce((acc, it) => acc + effectiveTextLength(it.text), 0);
  const structuralChars = items.length * 24;

  const layout = resume.meta.layout;
  const fontScale = Math.pow(Math.max(10, layout.fontSize) / 12, 1.15);
  const lineScale = Math.max(1.1, layout.lineHeight) / 1.5;
  const usableWidth = Math.max(480, 794 - Math.max(12, layout.pageMargin) * 2);
  const widthScale = 714 / usableWidth;
  const layoutDensity = Math.max(0.75, Math.min(1.6, fontScale * lineScale * widthScale));

  const pages = ((bodyChars + structuralChars) * layoutDensity) / charsPerPage;
  const maxIdealThreshold = idealPages + 0.2;
  const tooLong = pages > maxIdealThreshold;

  let score: number;
  if (pages <= maxIdealThreshold) score = 100;
  else if (pages <= idealPages + 0.4) score = 80;
  else if (pages <= idealPages + 0.7) score = 60;
  else score = 40;

  if (tooLong) {
    issues.push({
      id: makeId("length", "tooLong", {}),
      dimension: "length",
      severity: "warn",
      message: seniorProfile
        ? `当前内容约 ${pages.toFixed(1)} 页，资深经历建议控制在 ${idealPages} 页以内，突出近 5 年代表产出`
        : `当前内容约 ${pages.toFixed(1)} 页，应届生或初级岗位建议精简至 ${idealPages} 页以内`,
      penalty: 100 - score,
    });
  } else if (bodyChars < 120) {
    issues.push({
      id: makeId("length", "tooShort", {}),
      dimension: "length",
      severity: "info",
      message: "正文内容偏少，写完主要经历后打分更准确",
    });
  }

  const summary =
    score === 100
      ? bodyChars < 120
        ? "当前字数偏少，建议补充主要经历的具体内容"
        : `当前约 ${Math.max(0.1, pages).toFixed(1)} 页，篇幅在${idealPages === 1 ? "一页纸" : "两页内"}合理范围内`
      : `当前约 ${pages.toFixed(1)} 页，超出${idealPages === 1 ? "一页纸" : "两页"}建议篇幅`;
  return { score: clampScore(score), summary, issues };
}

// ---------------------------------------------------------------------------

function detectCompleteness(facts: ObjectiveResumeFacts, makeId: IssueIdFactory) {
  return materializeObjectiveResult(
    "completeness",
    evaluateCompleteness(facts, config.completeness),
    makeId
  );
}

function detectReadability(
  facts: ObjectiveResumeFacts,
  makeId: IssueIdFactory,
  options?: { paragraphOnly?: boolean }
) {
  return materializeObjectiveResult(
    "readability",
    evaluateReadability(facts, config.readability, options),
    makeId
  );
}

// ---------------------------------------------------------------------------

export const CHECKUP_METHODOLOGY_VERSION = config.methodologyVersion;

export function runCheckup(
  resume: Resume,
  options: RunCheckupOptions = {}
): CheckupReport {
  const makeId = createIssueIdFactory();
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
      aiTaste: detectAiTaste(resume, items, makeId),
      quantification: detectQuantification(items, makeId),
      readability: detectReadability(objectiveFacts, makeId, { paragraphOnly: true }),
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
    aiTaste: detectAiTaste(resume, items, makeId),
    quantification: detectQuantification(items, makeId),
    completeness: detectCompleteness(objectiveFacts, makeId),
    readability: detectReadability(objectiveFacts, makeId),
    ats: detectAts(resume, items, makeId),
    timeline: detectTimeline(resume, items, makeId),
    length: detectLength(resume, items, makeId),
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
