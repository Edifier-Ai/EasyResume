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

  const basicRequirements = [
    {
      ok: Boolean(clean(facts.basics.name)),
      points: 35,
      severity: "error" as const,
      message: "姓名为空；投递前请补充用于识别候选人的姓名",
    },
    {
      ok: Boolean(clean(facts.basics.label)),
      points: 35,
      severity: "warn" as const,
      message: "求职目标/职位为空；招聘方无法快速判断投递方向",
    },
    {
      ok: Boolean(
        (facts.basics.emailVisible && clean(facts.basics.email)) ||
          (facts.basics.phoneVisible && clean(facts.basics.phone))
      ),
      points: 30,
      severity: "error" as const,
      message: "缺少可见的邮箱或电话；至少保留一种招聘方可联系的方式",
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
      penalty: contributionPenalty(
        requirement.points,
        config.basicWeight,
        facetWeightTotal
      ),
    });
  }

  const coreSections = facts.sections.filter((section) =>
    CORE_SECTION_TYPES.has(section.type)
  );
  const coreItems = facts.items.filter((item) => CORE_SECTION_TYPES.has(item.sectionType));
  const hasCoreContent = coreItems.length > 0;
  const coreScore = hasCoreContent ? 100 : 0;

  const structureChecks: StructureCheck[] = [];
  if (!hasCoreContent) {
    issues.push({
      severity: "error",
      message: "未发现可投递的教育、工作或项目条目；至少补充一类真实经历",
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
          message: "有一个核心模块缺少标题，请补充明确的模块名称",
          targetSectionId: section.id,
        },
      });
      structureChecks.push({
        ok: section.visibleItemCount > 0,
        issue: {
          severity: "warn",
          message: `「${clean(section.title) || "核心模块"}」当前可见但没有可展示条目`,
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
          message: `「${clean(item.sectionTitle) || "核心模块"}」中有条目缺少名称`,
          highlight: evidenceAnchor(item.text),
          ...target,
        },
      });

      if (item.sectionType === "work") {
        structureChecks.push({
          ok: Boolean(clean(item.subheading)),
          issue: {
            severity: "warn",
            message: `「${label}」缺少职位/角色，招聘方无法确认这段经历中的身份`,
            highlight: evidenceAnchor(item.text),
            ...target,
          },
        });
        structureChecks.push({
          ok: Boolean(clean(item.start)),
          issue: {
            severity: "warn",
            message: `「${label}」缺少开始时间，时间线信息不完整`,
            highlight: evidenceAnchor(item.text),
            ...target,
          },
        });
        structureChecks.push({
          ok: Boolean(clean(item.text)),
          issue: {
            severity: "error",
            message: `「${label}」缺少工作内容，无法了解具体动作与产出`,
            ...target,
          },
        });
      }

      if (item.sectionType === "project") {
        structureChecks.push({
          ok: Boolean(clean(item.text)),
          issue: {
            severity: "error",
            message: `「${label}」缺少项目正文，无法了解任务、动作与结果`,
            ...target,
          },
        });
      }

      if (item.sectionType === "education") {
        structureChecks.push({
          ok: Boolean(clean(item.major)),
          issue: {
            severity: "warn",
            message: `「${label}」缺少专业信息`,
            highlight: evidenceAnchor(item.text),
            ...target,
          },
        });
        structureChecks.push({
          ok: Boolean(clean(item.degree)),
          issue: {
            severity: "warn",
            message: `「${label}」缺少学历/学位信息`,
            highlight: evidenceAnchor(item.text),
            ...target,
          },
        });
        structureChecks.push({
          ok: Boolean(clean(item.start)),
          issue: {
            severity: "warn",
            message: `「${label}」缺少入学时间，教育时间线不完整`,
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
      ? "姓名、求职目标、联系方式与核心条目字段齐全"
      : score >= 75
        ? `基础结构较完整，仍有 ${issues.length} 项客观字段待补`
        : score >= 50
          ? `有 ${issues.length} 项关键信息缺失，建议投递前补齐`
          : "核心投递信息不完整，先补齐真实字段再做表达优化";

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
  config: ReadabilityRuleConfig
): ObjectiveDimensionResult {
  const issues: ObjectiveIssueDraft[] = [];
  const facetWeightTotal =
    config.typographyWeight + config.paragraphWeight + config.hierarchyWeight;

  let typographyPenalty = 0;
  const typographyDrafts: Array<{ localPenalty: number; issue: Omit<ObjectiveIssueDraft, "penalty"> }> = [];
  if (facts.layout.fontSize < config.minFontSize) {
    const localPenalty = 45;
    typographyPenalty += localPenalty;
    typographyDrafts.push({
      localPenalty,
      issue: {
        severity: facts.layout.fontSize < 10 ? "error" : "warn",
        message: `正文字号为 ${facts.layout.fontSize}px，低于 ${config.minFontSize}px 的可读下限`,
        quickFix: {
          kind: "layout",
          label: `调大正文字号至 ${config.minFontSize}px`,
          patch: { fontSize: config.minFontSize },
        },
      },
    });
  }
  if (facts.layout.lineHeight < config.minLineHeight) {
    const localPenalty = 30;
    typographyPenalty += localPenalty;
    typographyDrafts.push({
      localPenalty,
      issue: {
        severity: "warn",
        message: `行高为 ${facts.layout.lineHeight.toFixed(2)}，文字行距过密`,
        quickFix: {
          kind: "layout",
          label: `放宽行高至 ${config.minLineHeight.toFixed(2)}`,
          patch: { lineHeight: config.minLineHeight },
        },
      },
    });
  }
  if (facts.layout.pageMargin < config.minPageMargin) {
    const localPenalty = 25;
    typographyPenalty += localPenalty;
    typographyDrafts.push({
      localPenalty,
      issue: {
        severity: "warn",
        message: `页边距为 ${facts.layout.pageMargin}px，正文离页面边缘过近`,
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
  if (facts.layout.headerSize < facts.layout.fontSize) {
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
        message: "模块标题字号小于正文字号，信息层级不易扫描",
        quickFix: {
          kind: "layout",
          label: `调整模块标题字号至 ${targetHeaderSize}px`,
          patch: { headerSize: targetHeaderSize },
        },
      },
    });
  } else if (facts.layout.headerSize < facts.layout.subheaderSize) {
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
        message: "模块标题字号小于条目标题字号，主次层级不清晰",
        quickFix: {
          kind: "layout",
          label: `调整模块标题字号至 ${targetHeaderSize}px`,
          patch: { headerSize: targetHeaderSize },
        },
      },
    });
  }
  if (facts.layout.subheaderSize < facts.layout.fontSize) {
    const localPenalty = 25;
    const targetSubheaderSize = Math.max(config.minFontSize, facts.layout.fontSize);
    hierarchyPenalty += localPenalty;
    hierarchyDrafts.push({
      localPenalty,
      issue: {
        severity: "warn",
        message: "条目标题字号小于正文字号，经历名称不易被快速识别",
        quickFix: {
          kind: "layout",
          label: `调整条目标题字号至 ${targetSubheaderSize}px`,
          patch: { subheaderSize: targetSubheaderSize },
        },
      },
    });
  }
  if (facts.layout.sectionSpacing <= facts.layout.paragraphSpacing) {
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
        message: "模块间距不大于段落间距，不同模块之间缺少清晰分隔",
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

  const textItems = facts.items.filter(
    (item) => item.sectionType !== "certificates" && Boolean(clean(item.text))
  );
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
      targetItemId: item.itemId,
      highlight: anchorFromLine(longestLine),
    };
    let itemPenalty = 0;

    if (longestLength > config.errorLineChars) {
      const localPenalty = 30;
      itemPenalty += localPenalty;
      paragraphDrafts.push({
        localPenalty,
        issue: {
          severity: "error",
          message: `「${label}」存在 ${longestLength} 字的超长单段，建议按动作或结果拆分`,
          ...target,
        },
      });
    } else if (longestLength > config.warnLineChars) {
      const localPenalty = 15;
      itemPenalty += localPenalty;
      paragraphDrafts.push({
        localPenalty,
        issue: {
          severity: "warn",
          message: `「${label}」单段达到 ${longestLength} 字，重点不易快速扫描`,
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
          message: `「${label}」单条正文约 ${compactLength} 字，信息密度过高`,
          ...target,
        },
      });
    } else if (compactLength > config.warnItemChars && lines.length < 3) {
      const localPenalty = 12;
      itemPenalty += localPenalty;
      paragraphDrafts.push({
        localPenalty,
        issue: {
          severity: "warn",
          message: `「${label}」内容集中在少量段落中，建议按动作与结果分层`,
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
          message: `「${label}」包含 ${lines.length} 个信息点，单条重点过多`,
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

  const score = weightedScore([
    { score: typographyScore, weight: config.typographyWeight },
    { score: paragraphScore, weight: config.paragraphWeight },
    { score: hierarchyScore, weight: config.hierarchyWeight },
  ]);
  const summary =
    issues.length === 0
      ? "字号、留白、标题层级与段落密度均处于易读范围"
      : score >= 75
        ? `整体可读，仍有 ${issues.length} 处密度或层级可优化`
        : score >= 50
          ? `有 ${issues.length} 处阅读阻力，建议先拆长段并恢复层级`
          : "字号、层级或正文密度明显影响快速扫描";

  return {
    score,
    summary,
    facets: [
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
      message: "双栏排版：部分简历自动筛选系统（ATS）会错乱解析左右栏顺序，网申建议切换经典单栏",
      penalty: 30,
    });
    issues.push({
      severity: "info",
      message: "联系方式位于侧栏：个别 ATS 可能漏读侧栏信息，建议网申使用经典单栏模板",
      penalty: 8,
    });
  } else if (facts.templateId === "timeline") {
    layoutPenalty += 12;
    issues.push({
      severity: "warn",
      message: "时间线模板：日期列与正文在部分 ATS 中可能出现对应错位，网申建议切换经典单栏",
      penalty: 12,
    });
  } else if (DECORATIVE_SINGLE_COLUMN_TEMPLATES.has(facts.templateId)) {
    layoutPenalty += 5;
    issues.push({
      severity: "info",
      message: "页眉色块或卡片容器属于轻度装饰：正文仍为单栏线性结构，少数老旧 ATS 导出时可能产生多余换行，追求最高兼容可切换经典单栏",
      penalty: 5,
    });
  }

  let contentPenalty = 0;
  if (facts.hasVisiblePhoto) {
    contentPenalty += 5;
    issues.push({
      severity: "info",
      message: "包含可见证件照：部分严格网申系统（尤其是外企 ATS）不解析图片区域，投递此类岗位可先隐藏头像",
      penalty: 5,
    });
  }
  if (facts.imageOnlyCertificateCount > 0) {
    contentPenalty += 6;
    issues.push({
      severity: "warn",
      message: `证书与荣誉模块存在 ${facts.imageOnlyCertificateCount} 项纯图片条目：ATS 无法读取图片内文字，请补充证书名称与文字说明`,
      penalty: 6,
    });
  }
  if (facts.decorativeSymbolSamples.length > 0) {
    contentPenalty += 5;
    issues.push({
      severity: "warn",
      message: `正文包含特殊装饰符号（如「${facts.decorativeSymbolSamples.slice(0, 3).join("、")}」）：部分 ATS 可能解析为乱码，建议改用标准中文标点或列表`,
      penalty: 5,
    });
  }

  const layoutScore = clampScore(100 - layoutPenalty);
  const contentScore = clampScore(100 - contentPenalty);
  const score = clampScore(100 - layoutPenalty - contentPenalty);

  if (issues.length === 0) {
    issues.push({
      severity: "info",
      message: "单栏线性结构且未发现图片或特殊符号干扰，ATS 解析兼容性良好",
    });
  }

  const penalizedCount = issues.filter((item) => typeof item.penalty === "number" && item.penalty > 0).length;
  const summary =
    score === 100
      ? "单栏线性结构，未发现影响 ATS 解析的版式或非文本元素"
      : score >= 85
        ? `主体结构对 ATS 友好，仍有 ${penalizedCount} 项轻度扣分因素可继续优化`
        : `存在 ${penalizedCount} 项 ATS 解析风险，网申投递前建议切换经典单栏模板`;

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
