import type {
  CheckupIssue,
  DimensionFacet,
  SectionType,
  TemplateId,
} from "../types";
import { effectiveTextLength } from "./lexicon";

export type ObjectiveIssueDraft = Omit<CheckupIssue, "id" | "dimension">;

export interface ObjectiveBasicsFacts {
  name: string;
  label: string;
  email: string;
  phone: string;
  emailVisible: boolean;
  phoneVisible: boolean;
  labelVisible?: boolean;
  summary?: string;
  summaryVisible?: boolean;
}

export interface ObjectiveLayoutFacts {
  fontSize: number;
  lineHeight: number;
  pageMargin: number;
  headerSize: number;
  subheaderSize: number;
  sectionSpacing: number;
  paragraphSpacing: number;
}

export interface ObjectiveSectionFacts {
  id: string;
  type: SectionType;
  title: string;
  visibleItemCount: number;
}

export interface ObjectiveItemFacts {
  sectionId: string;
  sectionType: SectionType;
  sectionTitle: string;
  itemId: string;
  text: string;
  heading?: string;
  subheading?: string;
  start?: string;
  major?: string;
  degree?: string;
}

export interface ObjectiveResumeFacts {
  basics: ObjectiveBasicsFacts;
  layout: ObjectiveLayoutFacts;
  sections: ObjectiveSectionFacts[];
  items: ObjectiveItemFacts[];
}

export interface CompletenessRuleConfig {
  basicWeight: number;
  coreWeight: number;
  itemWeight: number;
}

export interface ReadabilityRuleConfig {
  typographyWeight: number;
  paragraphWeight: number;
  hierarchyWeight: number;
  minFontSize: number;
  minLineHeight: number;
  minPageMargin: number;
  warnLineChars: number;
  errorLineChars: number;
  warnItemChars: number;
  errorItemChars: number;
  maxLinesPerItem: number;
}

export interface ObjectiveDimensionResult {
  score: number;
  summary: string;
  facets: DimensionFacet[];
  issues: ObjectiveIssueDraft[];
}

interface StructureCheck {
  ok: boolean;
  issue: Omit<ObjectiveIssueDraft, "penalty">;
}

const CORE_SECTION_TYPES = new Set<SectionType>(["education", "work", "project"]);
export const EXPERIENCE_CUSTOM_TITLE_RE =
  /实习|科研|项目|经历|实践|竞赛|开源|论文|社团|志愿|校园|课题|intern|research|experience|project|open\s*source|publication/i;

function isCoreSection(section: Pick<ObjectiveSectionFacts, "type" | "title">): boolean {
  if (CORE_SECTION_TYPES.has(section.type)) return true;
  return section.type === "custom" && EXPERIENCE_CUSTOM_TITLE_RE.test(section.title);
}

function isCoreItem(item: Pick<ObjectiveItemFacts, "sectionType" | "sectionTitle" | "heading">): boolean {
  if (CORE_SECTION_TYPES.has(item.sectionType)) return true;
  if (item.sectionType !== "custom") return false;
  return (
    EXPERIENCE_CUSTOM_TITLE_RE.test(item.sectionTitle) ||
    EXPERIENCE_CUSTOM_TITLE_RE.test(item.heading ?? "")
  );
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function clean(value: string | undefined): string {
  return value?.trim() ?? "";
}

function weightedScore(parts: Array<{ score: number; weight: number }>): number {
  const totalWeight = parts.reduce((sum, part) => sum + part.weight, 0);
  if (totalWeight <= 0) return 0;
  return clampScore(
    parts.reduce((sum, part) => sum + part.score * part.weight, 0) / totalWeight
  );
}

function contributionPenalty(
  localPenalty: number,
  weight: number,
  totalWeight: number
): number {
  if (localPenalty <= 0 || weight <= 0 || totalWeight <= 0) return 0;
  return Math.max(1, Math.round((localPenalty * weight) / totalWeight));
}

function targetLabel(item: ObjectiveItemFacts): string {
  return clean(item.heading) || clean(item.sectionTitle) || "该条目";
}

function evidenceAnchor(text: string): string | undefined {
  const firstLine = text
    .split(/\n+/)
    .map((line) => line.replace(/^[•*\-]\s*/, "").trim())
    .find(Boolean);
  return firstLine ? firstLine.slice(0, 60) : undefined;
}

/**
 * 仅核对简历是否把已经存在的结构化条目填完整。
 * 不要求生日、性别、照片、婚育等敏感字段，也不评价候选人能力或人格。
 */
export function evaluateCompleteness(
  facts: ObjectiveResumeFacts,
  config: CompletenessRuleConfig
): ObjectiveDimensionResult {
  const issues: ObjectiveIssueDraft[] = [];
  const facetWeightTotal = config.basicWeight + config.coreWeight + config.itemWeight;

  const labelVisible = facts.basics.labelVisible ?? true;
  const basicRequirements = [
    {
      ok: Boolean(clean(facts.basics.name)),
      points: 35,
      severity: "error" as const,
      message: "尚未填写姓名，投递前请补齐",
      targetSectionId: "basics",
      targetBasicField: "name" as const,
    },
    {
      ok: Boolean(labelVisible && clean(facts.basics.label)),
      points: 35,
      severity: "warn" as const,
      message: "尚未填写求职意向，建议写明应聘岗位",
      targetSectionId: "basics",
      targetBasicField: "label" as const,
    },
    {
      ok: Boolean(
        (facts.basics.emailVisible && clean(facts.basics.email)) ||
          (facts.basics.phoneVisible && clean(facts.basics.phone))
      ),
      points: 30,
      severity: "error" as const,
      message: "未显示邮箱或电话，请至少保留一种常用联系方式",
      targetSectionId: "basics",
      targetBasicField: "email" as const,
    },
  ];
  const basicScore = basicRequirements.reduce(
    (score, requirement) => score + (requirement.ok ? requirement.points : 0),
    0
  );
  for (const requirement of basicRequirements) {
    if (requirement.ok) continue;
    issues.push({
      severity: requirement.severity,
      message: requirement.message,
      targetSectionId: requirement.targetSectionId,
      targetBasicField: requirement.targetBasicField,
      penalty: contributionPenalty(
        requirement.points,
        config.basicWeight,
        facetWeightTotal
      ),
    });
  }

  const coreSections = facts.sections.filter((section) => isCoreSection(section));
  const coreItems = facts.items.filter((item) => isCoreItem(item));
  const hasCoreContent = coreItems.length > 0;
  const coreScore = hasCoreContent ? 100 : 0;

  const structureChecks: StructureCheck[] = [];
  if (!hasCoreContent) {
    issues.push({
      severity: "error",
      message: "尚未填写教育、工作或项目经历，请至少补充一段经历",
      penalty: contributionPenalty(
        100,
        config.coreWeight + config.itemWeight,
        facetWeightTotal
      ),
    });
  } else {
    for (const section of coreSections) {
      structureChecks.push({
        ok: Boolean(clean(section.title)),
        issue: {
          severity: "warn",
          message: "有模块未填写标题，请补上模块名称",
          targetSectionId: section.id,
        },
      });
      structureChecks.push({
        ok: section.visibleItemCount > 0,
        issue: {
          severity: "warn",
          message: `「${clean(section.title) || "该模块"}」下还没有内容，可补充经历或隐藏该模块`,
          targetSectionId: section.id,
        },
      });
    }

    for (const item of coreItems) {
      const label = targetLabel(item);
      const target = {
        targetSectionId: item.sectionId,
        targetItemId: item.itemId,
      };
      structureChecks.push({
        ok: Boolean(clean(item.heading)),
        issue: {
          severity: "error",
          message: `「${clean(item.sectionTitle) || "该模块"}」中有经历未填写公司、学校或项目名称`,
          highlight: evidenceAnchor(item.text),
          ...target,
        },
      });

      if (item.sectionType === "work") {
        structureChecks.push({
          ok: Boolean(clean(item.subheading)),
          issue: {
            severity: "warn",
            message: `「${label}」未填写职位/角色，建议补上当时担任的岗位`,
            highlight: evidenceAnchor(item.text),
            ...target,
          },
        });
        structureChecks.push({
          ok: Boolean(clean(item.start)),
          issue: {
            severity: "warn",
            message: `「${label}」未填写开始时间`,
            highlight: evidenceAnchor(item.text),
            ...target,
          },
        });
        structureChecks.push({
          ok: Boolean(clean(item.text)),
          issue: {
            severity: "error",
            message: `「${label}」尚未填写工作内容`,
            ...target,
          },
        });
      }

      if (item.sectionType === "project" || item.sectionType === "custom") {
        structureChecks.push({
          ok: Boolean(clean(item.text)),
          issue: {
            severity: "error",
            message:
              item.sectionType === "project"
                ? `「${label}」尚未填写项目内容`
                : `「${label}」尚未填写具体经历内容`,
            ...target,
          },
        });
      }

      if (item.sectionType === "education") {
        structureChecks.push({
          ok: Boolean(clean(item.major)),
          issue: {
            severity: "warn",
            message: `「${label}」未填写专业名称`,
            highlight: evidenceAnchor(item.text),
            ...target,
          },
        });
        structureChecks.push({
          ok: Boolean(clean(item.degree)),
          issue: {
            severity: "warn",
            message: `「${label}」未填写学历（如本科、硕士）`,
            highlight: evidenceAnchor(item.text),
            ...target,
          },
        });
        structureChecks.push({
          ok: Boolean(clean(item.start)),
          issue: {
            severity: "warn",
            message: `「${label}」未填写起止时间`,
            highlight: evidenceAnchor(item.text),
            ...target,
          },
        });
      }
    }
  }

  const passedStructureChecks = structureChecks.filter((check) => check.ok).length;
  const itemScore = hasCoreContent
    ? structureChecks.length > 0
      ? clampScore((passedStructureChecks / structureChecks.length) * 100)
      : 100
    : 0;
  const perCheckLocalPenalty = structureChecks.length > 0 ? 100 / structureChecks.length : 0;
  for (const check of structureChecks) {
    if (check.ok) continue;
    issues.push({
      ...check.issue,
      penalty: contributionPenalty(
        perCheckLocalPenalty,
        config.itemWeight,
        facetWeightTotal
      ),
    });
  }

  const score = weightedScore([
    { score: basicScore, weight: config.basicWeight },
    { score: coreScore, weight: config.coreWeight },
    { score: itemScore, weight: config.itemWeight },
  ]);
  const summary =
    issues.length === 0
      ? "姓名、求职意向、联系方式与主要经历要素均已填齐"
      : score >= 75
        ? `主要信息已具备，还有 ${issues.length} 项基础字段待补齐`
        : score >= 50
          ? `有 ${issues.length} 项基础信息未填，建议投递前补齐`
          : "姓名、联系方式或主要经历尚未填完，建议补齐后再润色措辞";

  return {
    score,
    summary,
    facets: [
      { id: "basics", label: "基本信息", score: basicScore },
      { id: "core-sections", label: "核心模块", score: coreScore },
      { id: "item-fields", label: "条目字段", score: itemScore },
    ],
    issues,
  };
}

function anchorFromLine(line: string): string | undefined {
  return evidenceAnchor(line);
}

/**
 * 只评估可观测的字号、留白、层级与文本密度；不根据写作风格推断人格。
 */
export function evaluateReadability(
  facts: ObjectiveResumeFacts,
  config: ReadabilityRuleConfig,
  options: { paragraphOnly?: boolean } = {}
): ObjectiveDimensionResult {
  const paragraphOnly = options.paragraphOnly === true;
  const issues: ObjectiveIssueDraft[] = [];
  const facetWeightTotal = paragraphOnly
    ? config.paragraphWeight
    : config.typographyWeight + config.paragraphWeight + config.hierarchyWeight;

  let typographyPenalty = 0;
  const typographyDrafts: Array<{ localPenalty: number; issue: Omit<ObjectiveIssueDraft, "penalty"> }> = [];
  if (!paragraphOnly && facts.layout.fontSize < config.minFontSize) {
    const localPenalty = 45;
    typographyPenalty += localPenalty;
    typographyDrafts.push({
      localPenalty,
      issue: {
        severity: facts.layout.fontSize < 10 ? "error" : "warn",
        message: `正文字号为 ${facts.layout.fontSize}px，小于推荐的 ${config.minFontSize}px，阅读偏费力`,
        quickFix: {
          kind: "layout",
          label: `调大正文字号至 ${config.minFontSize}px`,
          patch: { fontSize: config.minFontSize },
        },
      },
    });
  }
  if (!paragraphOnly && facts.layout.lineHeight < config.minLineHeight) {
    const localPenalty = 30;
    typographyPenalty += localPenalty;
    typographyDrafts.push({
      localPenalty,
      issue: {
        severity: "warn",
        message: `行高为 ${facts.layout.lineHeight.toFixed(2)}，上下行贴得太近`,
        quickFix: {
          kind: "layout",
          label: `放宽行高至 ${config.minLineHeight.toFixed(2)}`,
          patch: { lineHeight: config.minLineHeight },
        },
      },
    });
  }
  if (!paragraphOnly && facts.layout.pageMargin < config.minPageMargin) {
    const localPenalty = 25;
    typographyPenalty += localPenalty;
    typographyDrafts.push({
      localPenalty,
      issue: {
        severity: "warn",
        message: `页边距为 ${facts.layout.pageMargin}px，文字太贴近纸张边缘`,
        quickFix: {
          kind: "layout",
          label: `增大页边距至 ${config.minPageMargin}px`,
          patch: { pageMargin: config.minPageMargin },
        },
      },
    });
  }
  const typographyScore = clampScore(100 - typographyPenalty);
  for (const draft of typographyDrafts) {
    issues.push({
      ...draft.issue,
      penalty: contributionPenalty(
        draft.localPenalty,
        config.typographyWeight,
        facetWeightTotal
      ),
    });
  }

  let hierarchyPenalty = 0;
  const hierarchyDrafts: Array<{ localPenalty: number; issue: Omit<ObjectiveIssueDraft, "penalty"> }> = [];
  if (!paragraphOnly && facts.layout.headerSize < facts.layout.fontSize) {
    const localPenalty = 45;
    const targetHeaderSize = Math.max(
      config.minFontSize,
      facts.layout.fontSize,
      facts.layout.subheaderSize
    );
    hierarchyPenalty += localPenalty;
    hierarchyDrafts.push({
      localPenalty,
      issue: {
        severity: "warn",
        message: "模块标题字号小于正文，分块不明显",
        quickFix: {
          kind: "layout",
          label: `调整模块标题字号至 ${targetHeaderSize}px`,
          patch: { headerSize: targetHeaderSize },
        },
      },
    });
  } else if (!paragraphOnly && facts.layout.headerSize < facts.layout.subheaderSize) {
    const localPenalty = 30;
    const targetHeaderSize = Math.max(
      config.minFontSize,
      facts.layout.fontSize,
      facts.layout.subheaderSize
    );
    hierarchyPenalty += localPenalty;
    hierarchyDrafts.push({
      localPenalty,
      issue: {
        severity: "warn",
        message: "模块标题字号小于条目标题，主次不够分明",
        quickFix: {
          kind: "layout",
          label: `调整模块标题字号至 ${targetHeaderSize}px`,
          patch: { headerSize: targetHeaderSize },
        },
      },
    });
  }
  if (!paragraphOnly && facts.layout.subheaderSize < facts.layout.fontSize) {
    const localPenalty = 25;
    const targetSubheaderSize = Math.max(config.minFontSize, facts.layout.fontSize);
    hierarchyPenalty += localPenalty;
    hierarchyDrafts.push({
      localPenalty,
      issue: {
        severity: "warn",
        message: "条目标题字号小于正文，公司或项目名不够醒目",
        quickFix: {
          kind: "layout",
          label: `调整条目标题字号至 ${targetSubheaderSize}px`,
          patch: { subheaderSize: targetSubheaderSize },
        },
      },
    });
  }
  if (!paragraphOnly && facts.layout.sectionSpacing <= facts.layout.paragraphSpacing) {
    const localPenalty = 30;
    const targetParagraphSpacing = Math.max(
      1,
      Math.min(facts.layout.paragraphSpacing, 92)
    );
    const targetSectionSpacing = Math.min(
      100,
      Math.max(config.minFontSize * 2, targetParagraphSpacing + 8)
    );
    hierarchyPenalty += localPenalty;
    hierarchyDrafts.push({
      localPenalty,
      issue: {
        severity: "warn",
        message: "模块间距不大于段落间距，不同模块容易连成一片",
        quickFix: {
          kind: "layout",
          label:
            targetParagraphSpacing === facts.layout.paragraphSpacing
              ? `增大模块间距至 ${targetSectionSpacing}px`
              : `调整模块间距至 ${targetSectionSpacing}px、段落间距至 ${targetParagraphSpacing}px`,
          patch:
            targetParagraphSpacing === facts.layout.paragraphSpacing
              ? { sectionSpacing: targetSectionSpacing }
              : {
                  sectionSpacing: targetSectionSpacing,
                  paragraphSpacing: targetParagraphSpacing,
                },
        },
      },
    });
  }
  const hierarchyScore = clampScore(100 - hierarchyPenalty);
  for (const draft of hierarchyDrafts) {
    issues.push({
      ...draft.issue,
      penalty: contributionPenalty(
        draft.localPenalty,
        config.hierarchyWeight,
        facetWeightTotal
      ),
    });
  }

  const textItems: Array<ObjectiveItemFacts & { targetBasicField?: "summary" }> = facts.items.filter(
    (item) => item.sectionType !== "certificates" && Boolean(clean(item.text))
  );
  const summaryText = clean(facts.basics.summary);
  if (summaryText && (facts.basics.summaryVisible ?? true)) {
    textItems.unshift({
      sectionId: "basics",
      sectionType: "selfEvaluation",
      sectionTitle: "个人简介",
      itemId: "summary",
      heading: "个人简介",
      text: summaryText,
      targetBasicField: "summary",
    });
  }
  const itemScores: number[] = [];
  const paragraphDrafts: Array<{
    localPenalty: number;
    issue: Omit<ObjectiveIssueDraft, "penalty">;
  }> = [];
  for (const item of textItems) {
    const lines = item.text
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean);
    const compactLength = effectiveTextLength(item.text);
    const longestLine = [...lines].sort(
      (a, b) => effectiveTextLength(b) - effectiveTextLength(a)
    )[0] ?? "";
    const longestLength = effectiveTextLength(longestLine);
    const label = targetLabel(item);
    const target = {
      targetSectionId: item.sectionId,
      ...(item.sectionId === "basics"
        ? { targetBasicField: item.targetBasicField }
        : { targetItemId: item.itemId }),
      highlight: anchorFromLine(longestLine),
    };
    let itemPenalty = 0;
    let lineLengthFlagged = false;

    if (longestLength > config.errorLineChars) {
      const localPenalty = 30;
      itemPenalty += localPenalty;
      lineLengthFlagged = true;
      paragraphDrafts.push({
        localPenalty,
        issue: {
          severity: "error",
          message: `「${label}」有 ${longestLength} 字的超长单段，建议分点列出`,
          ...target,
        },
      });
    } else if (longestLength > config.warnLineChars) {
      const localPenalty = 15;
      itemPenalty += localPenalty;
      lineLengthFlagged = true;
      paragraphDrafts.push({
        localPenalty,
        issue: {
          severity: "warn",
          message: `「${label}」单段有 ${longestLength} 字，拆成 2–3 条要点会更易读`,
          ...target,
        },
      });
    }

    if (compactLength > config.errorItemChars && lines.length > 1) {
      const localPenalty = 20;
      itemPenalty += localPenalty;
      paragraphDrafts.push({
        localPenalty,
        issue: {
          severity: "error",
          message: `「${label}」单段经历约 ${compactLength} 字，篇幅偏长，建议删减次要细节`,
          ...target,
        },
      });
    } else if (
      compactLength > config.warnItemChars &&
      lines.length < 3 &&
      !(lines.length === 1 && lineLengthFlagged)
    ) {
      const localPenalty = 12;
      itemPenalty += localPenalty;
      paragraphDrafts.push({
        localPenalty,
        issue: {
          severity: "warn",
          message: `「${label}」大段文字挤在一起，建议按职责与成果分点书写`,
          ...target,
        },
      });
    }

    if (lines.length > config.maxLinesPerItem) {
      const localPenalty = 12;
      itemPenalty += localPenalty;
      paragraphDrafts.push({
        localPenalty,
        issue: {
          severity: "warn",
          message: `「${label}」列了 ${lines.length} 条要点，建议合并相近项，保留 3–5 条重点`,
          ...target,
        },
      });
    }
    itemScores.push(clampScore(100 - itemPenalty));
  }
  const paragraphScore =
    itemScores.length > 0
      ? clampScore(itemScores.reduce((sum, score) => sum + score, 0) / itemScores.length)
      : 100;
  for (const draft of paragraphDrafts) {
    issues.push({
      ...draft.issue,
      penalty: contributionPenalty(
        draft.localPenalty / Math.max(1, textItems.length),
        config.paragraphWeight,
        facetWeightTotal
      ),
    });
  }

  const score = paragraphOnly
    ? paragraphScore
    : weightedScore([
        { score: typographyScore, weight: config.typographyWeight },
        { score: paragraphScore, weight: config.paragraphWeight },
        { score: hierarchyScore, weight: config.hierarchyWeight },
      ]);
  const summary =
    issues.length === 0
      ? paragraphOnly
        ? "段落长度与分点节奏适中，方便快速浏览"
        : "字号、间距与段落长度适中，方便快速浏览"
      : score >= 75
        ? paragraphOnly
          ? `段落整体易读，还有 ${issues.length} 处单段长度可微调`
          : `版面整体易读，还有 ${issues.length} 处字距或段落长度可微调`
        : score >= 50
          ? `有 ${issues.length} 处字太密或段落太长，建议拆短段落、拉开间距`
          : "字号偏小或大段文字扎堆，影响快速抓重点";

  return {
    score,
    summary,
    facets: paragraphOnly
      ? [{ id: "paragraphs", label: "段落密度", score: paragraphScore }]
      : [
          { id: "typography", label: "字号与留白", score: typographyScore },
          { id: "paragraphs", label: "段落密度", score: paragraphScore },
          { id: "hierarchy", label: "层级区分", score: hierarchyScore },
        ],
    issues,
  };
}

// ---------------------------------------------------------------------------
// ATS 兼容度评估（确保得分 < 100 时必然返回明确扣分原因与条目）
// ---------------------------------------------------------------------------

export interface ObjectiveAtsFacts {
  templateId: TemplateId;
  hasVisiblePhoto: boolean;
  imageOnlyCertificateCount: number;
  decorativeSymbolSamples: string[];
  decorativeSymbolTarget?: {
    sectionId: string;
    itemId?: string;
    basicField?: "label" | "summary";
  };
}

const TWO_COLUMN_TEMPLATES = new Set<TemplateId>([
  "modern",
  "sidebar-left",
  "sidebar-right",
]);

const DECORATIVE_SINGLE_COLUMN_TEMPLATES = new Set<TemplateId>([
  "banner-curve",
  "banner-flat",
  "header-dark",
  "card",
]);

/**
 * 客观评估模板版式与非纯文本元素对简历自动筛选系统（ATS）解析的影响。
 * 不变量：score < 100 时至少产生 1 条带 penalty > 0 的问题说明，杜绝“扣分却显示未发现问题”。
 */
export function evaluateAts(facts: ObjectiveAtsFacts): ObjectiveDimensionResult {
  const issues: ObjectiveIssueDraft[] = [];
  let layoutPenalty = 0;

  if (TWO_COLUMN_TEMPLATES.has(facts.templateId)) {
    layoutPenalty += 38;
    issues.push({
      severity: "warn",
      message: "双栏排版在部分简历自动筛选系统（ATS）中容易左右栏文字串行，网申投递建议改用经典单栏",
      quickFix: {
        kind: "template",
        label: "切换经典单栏模板",
        templateId: "classic",
      },
      penalty: 30,
    });
    issues.push({
      severity: "info",
      message: "联系方式放在侧栏时个别网申系统可能漏读，网申建议改用经典单栏模板",
      penalty: 8,
    });
  } else if (facts.templateId === "timeline") {
    layoutPenalty += 12;
    issues.push({
      severity: "warn",
      message: "时间线模板的日期列与正文在部分网申系统中可能错位，网申建议改用经典单栏",
      quickFix: {
        kind: "template",
        label: "切换经典单栏模板",
        templateId: "classic",
      },
      penalty: 12,
    });
  } else if (DECORATIVE_SINGLE_COLUMN_TEMPLATES.has(facts.templateId)) {
    layoutPenalty += 5;
    issues.push({
      severity: "info",
      message: "页眉色块或卡片边框属于轻度装饰，正文仍是自上而下单栏排版；若投递严格的大厂网申，可切换经典单栏",
      penalty: 5,
    });
  }

  let contentPenalty = 0;
  if (facts.hasVisiblePhoto) {
    contentPenalty += 5;
    issues.push({
      severity: "info",
      message: "简历带有照片；外企等网申系统通常不读取图片，投递外企时可隐藏照片",
      penalty: 5,
    });
  }
  if (facts.imageOnlyCertificateCount > 0) {
    contentPenalty += 6;
    issues.push({
      severity: "warn",
      message: `证书与荣誉模块有 ${facts.imageOnlyCertificateCount} 项只传了图片，网申系统读不出图内文字，请补上证书名称`,
      penalty: 6,
    });
  }
  if (facts.decorativeSymbolSamples.length > 0) {
    contentPenalty += 5;
    issues.push({
      severity: "warn",
      message: `正文含有特殊装饰符号（如「${facts.decorativeSymbolSamples.slice(0, 3).join("、")}」），部分网申系统会识别成乱码，建议改用普通标点或圆点列表`,
      ...(facts.decorativeSymbolTarget
        ? {
            targetSectionId: facts.decorativeSymbolTarget.sectionId,
            targetItemId: facts.decorativeSymbolTarget.itemId,
            targetBasicField: facts.decorativeSymbolTarget.basicField,
          }
        : {}),
      highlight: facts.decorativeSymbolSamples[0],
      penalty: 5,
    });
  }

  const layoutScore = clampScore(100 - layoutPenalty);
  const contentScore = clampScore(100 - contentPenalty);
  const score = clampScore(100 - layoutPenalty - contentPenalty);

  if (issues.length === 0) {
    issues.push({
      severity: "info",
      message: "自上而下单栏排版，无图片或特殊符号干扰，网申系统识别顺畅",
    });
  }

  const penalizedCount = issues.filter((item) => typeof item.penalty === "number" && item.penalty > 0).length;
  const summary =
    score === 100
      ? "自上而下单栏排版，无影响网申系统识别的版式或特殊符号"
      : score >= 85
        ? `单栏主体排版，有 ${penalizedCount} 项轻度装饰或图片提醒，网申前可按需微调`
        : `有 ${penalizedCount} 项版式或符号可能影响网申系统识别，网申建议切换经典单栏模板`;

  return {
    score,
    summary,
    facets: [
      { id: "ats-layout", label: "版式结构", score: layoutScore },
      { id: "ats-content", label: "文本可解析度", score: contentScore },
    ],
    issues,
  };
}
