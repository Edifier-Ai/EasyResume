/**
 * Easy Resume · 核心数据模型
 *
 * 以 JSON Resume 社区标准 Schema 为基线扩展（jsonresume.org），
 * 保证未来与开源生态互通；ContentItem 增加 AI 元数据字段
 * （source / verified / aiGenerated），为 M2/M3 的 AI 能力预留"证据链"。
 */

// ---------------------------------------------------------------------------
// 基础信息（对齐 JSON Resume `basics`）
// ---------------------------------------------------------------------------

export interface ProfileLink {
  id: string;
  network: string; // 例：GitHub / LinkedIn / 个人网站
  label: string; // 展示名
  url: string;
}

export interface Basics {
  name: string;
  label: string; // 求职意向 / 头衔，例："前端工程师"
  email: string;
  phone: string;
  url: string;
  summary: string; // 个人简介
  location: string;
  /** 证件照 / 头像（dataURL，canvas 压缩后存本地） */
  photo?: string;
  profiles: ProfileLink[];
}

// ---------------------------------------------------------------------------
// 分区与内容条目
// ---------------------------------------------------------------------------

export type SectionType =
  | "education"
  | "work"
  | "project"
  | "skill"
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
}

export interface Section {
  id: string;
  type: SectionType;
  title: string;
  items: ContentItem[];
}

// ---------------------------------------------------------------------------
// 简历主题与模板
// ---------------------------------------------------------------------------

export type TemplateId = "classic" | "modern" | "minimal" | "elegant";

export interface ResumeTheme {
  accentColor: string;
  darkMode: boolean;
}

export type FontFamilyId = "sans" | "serif";
export type SpacingId = "compact" | "normal" | "loose";

/** 排版细调（对齐/超越 Magic Resume 的自定义主题能力） */
export interface LayoutSettings {
  /** 正文字号（px/pt） */
  fontSize: number;
  /** 行高倍数 */
  lineHeight: number;
  /** 段距/分区间距档位 */
  spacing: SpacingId;
  /** 页面边距（px/pt） */
  pageMargin: number;
  /** 侧栏模板的侧栏宽度百分比 */
  sidebarWidthPct: number;
  /** 字体族 */
  fontFamily: FontFamilyId;
}

export interface ResumeMeta {
  templateId: TemplateId;
  theme: ResumeTheme;
  layout: LayoutSettings;
  createdAt: string;
  updatedAt: string;
  /** 乐观锁，为 M2+ 多端同步预留 */
  version: number;
}

export interface Resume {
  id: string;
  basics: Basics;
  sections: Section[];
  meta: ResumeMeta;
}

/** 简历列表页用的轻量元数据 */
export interface ResumeSummary {
  id: string;
  name: string; // 展示名（取 basics.name 或"未命名简历"）
  label: string;
  updatedAt: string;
  templateId: TemplateId;
}

// ---------------------------------------------------------------------------
// HR 六秒首筛（Epic 3）
// ---------------------------------------------------------------------------

export interface ScreeningSuggestion {
  text: string;
  /** 关联简历段落，用于一键定位 */
  targetSectionId?: string;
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
  results: ScreeningResult[];
  createdAt: string;
}

// ---------------------------------------------------------------------------
// 分享快照（Epic 4）——服务端仅存脱敏报告 JSON
// ---------------------------------------------------------------------------

export interface ShareSnapshot {
  code: string; // 短链码
  /** 脱敏后的各 Agent 结果（不含简历正文） */
  results: ScreeningResult[];
  /** 默认隐藏姓名等基础信息 */
  resumeName?: string;
  passCount: number;
  total: number;
  createdAt: string;
  expiresAt: string; // 30 天 TTL
}

// ---------------------------------------------------------------------------
// 体检（Epic 2）
// ---------------------------------------------------------------------------

export type CheckupDimensionId =
  | "aiTaste"
  | "quantification"
  | "ats"
  | "timeline"
  | "length";

export interface CheckupIssue {
  id: string;
  dimension: CheckupDimensionId;
  /** 严重度：info=建议 / warn=提示 / error=明显问题 */
  severity: "info" | "warn" | "error";
  message: string;
  /** 关联的分区/条目，用于点击定位 */
  targetSectionId?: string;
  targetItemId?: string;
  /** 命中的原文片段（用于高亮） */
  highlight?: string;
}

export interface DimensionScore {
  dimension: CheckupDimensionId;
  /** 0-100 分项得分 */
  score: number;
  /** 权重（来自外置 JSON） */
  weight: number;
  issues: CheckupIssue[];
}

export interface CheckupReport {
  total: number; // 0-100 加权总分
  dimensions: DimensionScore[];
  computedAt: string;
}
