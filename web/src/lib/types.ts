/**
 * Easy Resume · 核心数据模型
 *
 * 以 JSON Resume 社区标准 Schema 为基线扩展（jsonresume.org），
 * 保证未来与开源生态互通；ContentItem 增加 AI 元数据字段
 * （source / verified / aiGenerated），为 M2/M3 的 AI 能力预留"证据链"。
 *
 * 字段/可编辑项对齐 Magic Resume（magicv.art，2026-08 对照）：
 * 基础字段管理（排序/显隐/删除/图标）、自定义字段、头像设置、布局三选、
 * GitHub 贡献、模块专属字段（教育 GPA/专业/学历、项目链接/显示文字）、
 * 条目与分区显隐、自我评价/证书作品模块、排版模式开关等。
 */

// ---------------------------------------------------------------------------
// 基础信息（对齐 JSON Resume `basics` + 字段级管理能力）
// ---------------------------------------------------------------------------

/** 可管理的基础字段键（name/label 固定不可删，其余可排序/显隐/删除） */
export type BasicFieldKey =
  | "name"
  | "label"
  | "status"
  | "birthDate"
  | "email"
  | "phone"
  | "location"
  | "url"
  | "summary";

export interface BasicFieldMeta {
  key: BasicFieldKey;
  visible: boolean;
  /** 图标模式下的 lucide 图标名 */
  icon: string;
}

/** 自定义字段（个人网站 / 微信 / GitHub 等），对齐 Magic Resume customFields */
export interface CustomField {
  id: string;
  label: string;
  value: string;
  icon: string;
  visible: boolean;
  /** 预览中是否在值前显示标签文字 */
  displayLabel: boolean;
}

export type BasicsLayout = "left" | "center" | "right";

export type PhotoAspectRatio = "1:1" | "4:3" | "3:4" | "16:9" | "custom";
export type PhotoBorderRadius = "none" | "medium" | "full" | "custom";

export interface PhotoConfig {
  visible: boolean;
  /** 24–200 px */
  width: number;
  height: number;
  aspectRatio: PhotoAspectRatio;
  borderRadius: PhotoBorderRadius;
  customBorderRadius: number;
}

export interface Basics {
  name: string;
  label: string; // 求职意向 / 头衔，例："前端工程师"
  email: string;
  phone: string;
  url: string;
  summary: string; // 个人简介
  location: string;
  /** 求职状态，例：在职 / 离职 */
  status: string;
  /** 生日（yyyy-MM） */
  birthDate: string;
  /** 证件照 / 头像（dataURL 或 URL，canvas 压缩后存本地） */
  photo?: string;
  photoConfig: PhotoConfig;
  /** 头像与姓名行的排布：居左 / 居中 / 居右 */
  layout: BasicsLayout;
  /** 基础字段顺序 + 显隐 + 图标 */
  fieldOrder: BasicFieldMeta[];
  customFields: CustomField[];
  /** GitHub 贡献图配置（token 仅存本地，直连 api.github.com） */
  githubKey: string;
  githubUsername: string;
  githubContributionsVisible: boolean;
}

// ---------------------------------------------------------------------------
// 分区与内容条目
// ---------------------------------------------------------------------------

export type SectionType =
  | "education"
  | "work"
  | "project"
  | "skill"
  | "selfEvaluation"
  | "certificates"
  | "custom";

/** 关联的量化数据（M1 仅存储，M2+ 用于 AI 证据链） */
export interface Metric {
  id: string;
  label: string; // 例："DAU 提升"
  value: string; // 例："+32%"
  baseline?: string; // 基线说明（用于"数字无锚点"检测）
}

export type ContentSource = "user" | "interview" | "ai";

export interface ContentItemDates {
  start?: string; // ISO yyyy-MM
  end?: string; // ISO yyyy-MM；空 = 至今
}

export interface ContentItem {
  id: string;
  /** 富文本正文（Tiptap HTML 输出） */
  text: string;
  /** 条目子标题，例：公司名 / 学校名 / 项目名 */
  heading?: string;
  /** 角色 / 职位 / 学位 */
  subheading?: string;
  metrics: Metric[];
  /** 是否经过追问确认（真实性标记，M1 默认 false） */
  verified: boolean;
  /** 来源（M1 只有 'user'） */
  source: ContentSource;
  /** AI 生成痕迹标记 */
  aiGenerated: boolean;
  dates?: ContentItemDates;
  /** 条目级显隐（对齐 Magic Resume 的条目眼睛开关） */
  visible?: boolean;
  /** 教育：专业 */
  major?: string;
  /** 教育：学历 */
  degree?: string;
  /** 教育：GPA */
  gpa?: string;
  /** 项目：链接（仅 http/https） */
  link?: string;
  /** 项目：链接显示文字（留空自动显示域名） */
  linkLabel?: string;
  /** 证书作品：图片 dataURL / URL */
  photoUrl?: string;
  /** 证书作品：横向拼接占比 10–100 */
  photoWidth?: number;
}

export interface Section {
  id: string;
  type: SectionType;
  title: string;
  items: ContentItem[];
  /** 分区级显隐（对齐 Magic Resume 模块眼睛开关） */
  visible?: boolean;
}

// ---------------------------------------------------------------------------
// 简历主题与模板
// ---------------------------------------------------------------------------

export type TemplateId =
  | "classic"
  | "modern"
  | "minimal"
  | "elegant"
  // 扩展模板（M1.5 风格族，全部跟随 accentColor，原创实现）
  | "banner-curve"
  | "banner-flat"
  | "header-dark"
  | "sidebar-left"
  | "sidebar-right"
  | "timeline"
  | "compact"
  | "card";

export interface ResumeTheme {
  accentColor: string;
  darkMode: boolean;
}

export type FontFamilyId = "sans" | "serif";

/** 排版细调（字段对齐 Magic Resume 设计面板） */
export interface LayoutSettings {
  /** 正文字号（px/pt） */
  fontSize: number;
  /** 行高倍数 */
  lineHeight: number;
  /** 页面边距（px/pt） */
  pageMargin: number;
  /** 侧栏模板的侧栏宽度百分比 */
  sidebarWidthPct: number;
  /** 字体族 */
  fontFamily: FontFamilyId;
  /** 模块标题字号 */
  headerSize: number;
  /** 模块项一级标题字号 */
  subheaderSize: number;
  /** 模块间距（px） */
  sectionSpacing: number;
  /** 段落/条目间距（px） */
  paragraphSpacing: number;
  /** 图标模式：基础信息用图标而非"标签:"前缀 */
  useIconMode: boolean;
  /** 副标题居中：角色/专业等内联在标题行而非第二行 */
  centerSubtitle: boolean;
  /** 长标题模式：标题取自然宽度，日期右对齐 */
  flexibleHeaderLayout: boolean;
  /** 自动一页纸：整体缩放至单页 */
  autoOnePage: boolean;
}

export interface ResumeMeta {
  /** 独立文档标题（与简历抬头 basics.name 解耦，避免重命名或复制污染 PDF 姓名） */
  title?: string;
  /** 投递岗位/用途标签（如「大厂前端」「秋招版」），便于多简历筛选 */
  tags?: string[];
  /** 是否为官方示例简历（用于顶部示例提示条与一键清空示例内容） */
  isSample?: boolean;
  templateId: TemplateId;
  theme: ResumeTheme;
  layout: LayoutSettings;
  createdAt: string;
  updatedAt: string;
  /** 乐观锁，用于跨标签页并发写冲突检测与同步 */
  version: number;
}

export type ResumeLanguage = "zh" | "en" | "bilingual";

export interface Resume {
  id: string;
  basics: Basics;
  sections: Section[];
  meta: ResumeMeta;
  /** 按 JD 派生时记录来源简历 ID */
  parentId?: string;
  /** 派生目标岗位 */
  targetRole?: string;
  /** 派生目标公司 */
  targetCompany?: string;
  /** 关联的目标岗位 JD 原文 */
  targetJdText?: string;
  /** 简历语言版本 */
  language?: ResumeLanguage;
}

/** 简历列表页用的轻量元数据 */
export interface ResumeSummary {
  id: string;
  /** 展示名（优先取 meta.title，其次 basics.name，否则"未命名简历"） */
  name: string;
  /** 独立文档标题（若已设置） */
  title?: string;
  /** 投递岗位标签 */
  tags?: string[];
  /** 是否示例简历 */
  isSample?: boolean;
  /** 按 JD 派生时的来源简历 ID */
  parentId?: string;
  /** 目标岗位 */
  targetRole?: string;
  /** 目标公司 */
  targetCompany?: string;
  /** 简历语言 */
  language?: ResumeLanguage;
  label: string;
  updatedAt: string;
  templateId: TemplateId;
}

export interface ForkResumeForJdOptions {
  title?: string;
  targetRole?: string;
  targetCompany?: string;
  targetJdText?: string;
  language?: ResumeLanguage;
  tags?: string[];
}

export type DiffChangeKind = "added" | "removed" | "modified";

export interface ResumeFieldDiff {
  field: string;
  label: string;
  kind: DiffChangeKind;
  before: string;
  after: string;
}

export interface ResumeItemDiff {
  itemId: string;
  heading: string;
  kind: DiffChangeKind;
  fields: ResumeFieldDiff[];
}

export interface ResumeSectionDiff {
  sectionId: string;
  sectionType: SectionType;
  title: string;
  kind: DiffChangeKind;
  titleChanged?: { before: string; after: string };
  visibilityChanged?: { before: boolean; after: boolean };
  items: ResumeItemDiff[];
}

export interface ResumeDiffResult {
  baseId: string;
  targetId: string;
  baseName: string;
  targetName: string;
  hasChanges: boolean;
  summary: {
    metaChanged: number;
    basicsChanged: number;
    sectionsAdded: number;
    sectionsRemoved: number;
    sectionsModified: number;
    itemsAdded: number;
    itemsRemoved: number;
    itemsModified: number;
  };
  metaChanges: ResumeFieldDiff[];
  basicsChanges: ResumeFieldDiff[];
  sectionChanges: ResumeSectionDiff[];
}

// ---------------------------------------------------------------------------
// HR 六秒首筛（Epic 3）
// ---------------------------------------------------------------------------

export interface ScreeningSuggestion {
  /** 面试官给用户看的可执行建议 */
  text: string;
  /** 关联简历分区，用于定位与原文标记 */
  targetSectionId?: string;
  /** 关联到具体条目时，建议直接挂到该条原文旁 */
  targetItemId?: string;
  /** 必须逐字来自目标条目的证据片段；只用于瞬时高亮，不写入简历 */
  evidence?: string;
  /** 仅当现有事实足够时返回完整候选正文；用户采纳前绝不写回 */
  suggested?: string;
}

export interface ScreeningResult {
  agentId: string;
  /** 6 秒后记住的 2-3 个关键词 */
  rememberedKeywords: string[];
  /** 第一印象分 0-100 */
  firstImpressionScore: number;
  /** 过/不过初筛 */
  passed: boolean;
  /** 一句话毒舌理由（≤ 80 字） */
  roast: string;
  suggestion: ScreeningSuggestion;
}

/**
 * Public-share DTO. Keep this deliberately separate from ScreeningResult so
 * review-only suggestion/evidence fields cannot cross the public boundary by
 * accident when the private screening model grows new fields.
 */
export interface PublicShareResult {
  agentId: string;
  rememberedKeywords: string[];
  firstImpressionScore: number;
  passed: boolean;
  roast: string;
}

export interface AgentWeights {
  dataResults: number;
  growthSpeed: number;
  businessImpact: number;
  stability: number;
  collaboration: number;
  techDepth: number;
  credentials: number;
}

export interface AgentPersona {
  id: string;
  displayName: string; // 例："宇宙厂 HR · 老王"
  /** 风格化头像标识（原创设计，不用真实 logo） */
  avatar: string;
  /** 头像强调色 */
  accentColor: string;
  /** 首筛秒数设定（人格一部分，5-8 秒不等） */
  scanSeconds: number;
  weights: AgentWeights;
  /** 雷区词表（该风格讨厌的东西） */
  petPeeves: string[];
  /** 语气指南 */
  toneGuide: string;
  /** 完整 system prompt */
  promptTemplate: string;
}

/** 一次首筛（5 个 Agent 并发）的完整记录 */
export interface ScreeningReport {
  id: string;
  resumeId: string;
  /** 简历内容哈希，简历一改旧报告自动标"已过期" */
  resumeVersionHash: string;
  /** 产出该报告时的犀利度与模型名，用于避免切换参数后误命中旧缓存 */
  roastLevel?: "mild" | "sharp";
  model?: string;
  results: ScreeningResult[];
  createdAt: string;
  /**
   * 是否演示兜底结果（S3 演示态标注）：saveReport 写入、loadHistory 读取，
   * 旧数据无此字段视为 false。
   */
  isDemo?: boolean;
}

// ---------------------------------------------------------------------------
// 分享快照（Epic 4）——服务端仅存脱敏报告 JSON
// ---------------------------------------------------------------------------

export interface ShareSnapshot {
  code: string; // 服务端生成的 12 位公开读码（不是撤回凭证）
  /** 公开分享最小结果：不含 suggestion / evidence / 简历正文。 */
  results: PublicShareResult[];
  /** 默认隐藏姓名等基础信息 */
  resumeName?: string;
  passCount: number;
  total: number;
  createdAt: string;
  expiresAt: string; // 30 天 TTL
  /** 演示模式标记透传（S3）：分享页据此渲染演示角标 */
  isDemo?: boolean;
}

/**
 * 本地分享记录（S1-4）：发布成功后存一条，用于「我的分享」管理
 * （复制 / 剩余有效期 / 提前撤回）与同份报告复用已发布 code。
 * 存 IndexedDB `share:<code>`。
 */
export interface LocalShareRecord {
  /** 12 位公开读码（即 /r/[code]）；撤回能力仅保存在 HttpOnly Cookie */
  code: string;
  resumeId: string;
  /** 报告标识（report.id 或内容哈希），同一份报告复用同一 code 的查询键 */
  reportKey: string;
  /** ISO 时间 */
  createdAt: string;
  /** ISO 时间，与服务端快照 30 天 TTL 同源 */
  expiresAt: string;
}

// ---------------------------------------------------------------------------
// 体检（Epic 2）
// ---------------------------------------------------------------------------

export type CheckupDimensionId =
  | "aiTaste"
  | "quantification"
  | "completeness"
  | "readability"
  | "ats"
  | "timeline"
  | "length";

/** 可 AI 改写的文本问题类型（引擎命中时标记，UI 据此挂「AI 改写」按钮） */
export type RewriteKind = "buzz" | "vague" | "weakVerb" | "adjective";

/** 体检允许直接应用的确定性排版补丁；禁止承载正文或个人事实。 */
export type CheckupLayoutPatch = Partial<
  Pick<
    LayoutSettings,
    | "fontSize"
    | "lineHeight"
    | "pageMargin"
    | "headerSize"
    | "subheaderSize"
    | "sectionSpacing"
    | "paragraphSpacing"
  >
>;

export type CheckupQuickFix =
  | {
      kind: "layout";
      /** 按钮上展示给用户的具体动作。 */
      label: string;
      patch: CheckupLayoutPatch;
    }
  | {
      kind: "template";
      label: string;
      templateId: TemplateId;
    };

export interface CheckupIssue {
  id: string;
  dimension: CheckupDimensionId;
  /** 严重度：info=建议 / warn=提示 / error=明显问题 */
  severity: "info" | "warn" | "error";
  message: string;
  /** 关联的分区/条目，用于点击定位 */
  targetSectionId?: string;
  targetItemId?: string;
  /** 关联的基本信息字段（如 name/label/email/summary），用于精确聚焦 */
  targetBasicField?: BasicFieldKey;
  /** 命中的原文片段（用于高亮） */
  highlight?: string;
  /** 可 AI 改写标记：仅正文文本类问题（黑话/空泛成就/弱动词/形容词） */
  rewriteKind?: RewriteKind;
  /** 仅用于无需补充事实的确定性排版修复；旧报告没有该字段时保持原行为。 */
  quickFix?: CheckupQuickFix;
  /**
   * 该问题对体检总分的扣分归因（统一口径为「总分 -N」）。
   * 未加权的维度原始扣分保存在 dimensionPenalty 中。
   */
  penalty?: number;
  /** 该问题对所属维度分（0-100）的原始扣分值 */
  dimensionPenalty?: number;
  /** 面向界面的统一扣分标签（格式为「总分 -N」） */
  penaltyLabel?: string;
}

export interface DimensionScore {
  dimension: CheckupDimensionId;
  /** 0-100 分项得分 */
  score: number;
  /** 权重（来自外置 JSON） */
  weight: number;
  issues: CheckupIssue[];
  /** 一句话解释当前维度表现；旧报告没有该字段时仍可正常读取。 */
  summary?: string;
  /** 维度内的客观子指标，用于图表和详情拆解；不参与旧报告反序列化。 */
  facets?: DimensionFacet[];
}

export interface DimensionFacet {
  id: string;
  label: string;
  /** 0-100 分；与所属维度使用同一分数方向（越高越好）。 */
  score: number;
}

export interface CheckupReport {
  total: number; // 0-100 加权总分
  dimensions: DimensionScore[];
  computedAt: string;
  /** 评分规则版本；旧报告无此字段，跨版本时不得直接比较分数趋势。 */
  methodologyVersion?: string;
}

/**
 * 体检快照（F3-1）：runCheckup 产出报告后落盘，供 dashboard 卡片回流展示
 * （分数徽章 / 较上次变化 / 「已过期 · 再测一次」）。
 * 存 IndexedDB `checkup:<resumeId>`，单条最新快照（覆盖写）。
 * contentHash 与首筛缓存同源（hashResumeContent），用于过期判断。
 */
export interface CheckupSnapshot {
  /** 0-100 加权总分 */
  total: number;
  /** 维度分简表：CheckupDimensionId → 0-100 分项得分 */
  dims?: Record<string, number>;
  /** 可优化问题数（severity 为 warn/error；正向 info 不计） */
  issueCount?: number;
  /** 计算时刻（epoch ms） */
  computedAt: number;
  /** 计算时的简历内容哈希（hashResumeContent） */
  contentHash: string;
  /** 旧快照无此字段；只有版本相同的快照才应比较分数趋势。 */
  methodologyVersion?: string;
}

/** 持久化在 IndexedDB 的 AI 陪练记录（深度体检 / 对话 / JD 语义） */
export interface PersistedCoachSession {
  resumeId: string;
  updatedAt: string;
  deep?: unknown;
  deepResumeHash?: string;
  semantic?: unknown;
  semanticResumeHash?: string;
  semanticJdHash?: string;
  jdText?: string;
  messages?: Array<{ role: "user" | "assistant"; content: string }>;
  chatEdits?: unknown[];
  appliedKeys?: string[];
}

/** 持久化在 IndexedDB 的 HR 二/三轮追问记录 */
export interface PersistedFollowupSession {
  reportId: string;
  resumeId: string;
  updatedAt: string;
  round2: Array<{ agentId: string; question: string; intent: string; feedback?: string }>;
  round3: Array<{ agentId: string; question: string; intent: string; feedback?: string }>;
  answers: Record<string, string>;
}

/** 体检分数趋势记录点（每份简历保留最近 30 次） */
export interface CheckupTrendPoint {
  /** 记录时刻（epoch ms） */
  timestamp: number;
  /** 体检加权总分 0-100 */
  score: number;
  /** ATS 兼容分 0-100 */
  atsScore: number;
  /** 评分规则版本 */
  methodologyVersion?: string;
  /** 对应简历内容哈希 */
  contentHash?: string;
}

/** 每份简历的有界撤销历史持久化记录 */
export interface PersistedUndoHistory {
  resumeId: string;
  past: Resume[];
  future: Resume[];
  updatedAt: string;
}

/** 本地投递看板状态 */
export type ApplicationStatus =
  | "saved"
  | "applied"
  | "screening"
  | "interview"
  | "offer"
  | "rejected";

/** 本地投递记录（仅存当前浏览器本地） */
export interface ApplicationRecord {
  id: string;
  company: string;
  role: string;
  resumeId: string;
  resumeTitle: string;
  jdText?: string;
  status: ApplicationStatus;
  appliedAt: string;
  updatedAt: string;
  notes: string;
  salaryRange?: string;
  link?: string;
}
