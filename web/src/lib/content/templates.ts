import type { TemplateId } from "@/lib/types";

/**
 * 模板 SEO 详情（P1 /resume-templates/[slug]）。
 * 每套模板一页：适用岗位、单/双栏、ATS 风险、强调色行为、一键使用。
 * slug 即 TemplateId，URL 稳定可索引。
 *
 * ATS 风险为实测结论（见 /methodology/resume-checkup 的文本提取实测方法），
 * 与该模板在 ATS 检查中的警示口径一致（双栏/侧边栏类整体偏低）。
 *
 * 注意：本文件仅依赖 types（server 安全，可被 sitemap/metadata 引用），
 * 不要从 TemplateGallery（client 组件）取数据，短 desc 直接内联在 shortDesc。
 */

export type AtsRisk = "低" | "中" | "高";

export const ATS_RISK_BADGE: Record<
  AtsRisk,
  { label: string; shortLabel: string; tone: "low" | "mid" | "high" }
> = {
  低: { label: "ATS 低风险·推荐", shortLabel: "低风险·推荐", tone: "low" },
  中: { label: "ATS 中风险", shortLabel: "中风险", tone: "mid" },
  高: { label: "ATS 高风险", shortLabel: "高风险", tone: "high" },
};

export interface TemplateDetail {
  id: TemplateId;
  label: string;
  /** 列表卡片用的一句话短描述（与 TemplateGallery 的 desc 对齐） */
  shortDesc: string;
  /** 单栏 / 双栏 */
  columns: "单栏" | "双栏";
  /** ATS 文本提取风险 */
  atsRisk: AtsRisk;
  /** 面向特定人群的优先推荐标记 */
  recommendedBadge?: string;
  /** 适用岗位/场景 */
  bestFor: string[];
  /** 版式特征一句话 */
  layout: string;
  /** ATS 与可读性实测说明（第一手证据） */
  atsNote: string;
  /** 该模板的强调色行为 */
  accent: string;
  /** GEO 直接答案（详情页速览块）：一句话说清这套模板适不适合你 */
  tldr: string;
}

const ACCENT_ALL = "整页跟随强调色，一键换色不改内容";

export const TEMPLATE_DETAILS: TemplateDetail[] = [
  {
    id: "classic",
    label: "经典单栏",
    shortDesc: "应届生与通用网申首选",
    columns: "单栏",
    atsRisk: "低",
    recommendedBadge: "应届生/网申首选",
    bestFor: ["应届生/校招", "大厂/外企通用网申", "ATS 机器筛选"],
    layout: "自上而下单栏，标题居左，线性阅读",
    atsNote: "文本提取顺序与视觉阅读顺序完全一致，日期、公司、职位可被主流 ATS 稳定解析，适合应届生与绝大多数网申场景。",
    accent: ACCENT_ALL,
    tldr: "应届生校招与绝大多数 ATS 网申场景默认选经典单栏：单栏线性结构，机器和真人都能顺着读，稳妥不易错位。",
  },
  {
    id: "modern",
    label: "现代双栏",
    shortDesc: "左彩栏·右主栏",
    columns: "双栏",
    atsRisk: "中",
    bestFor: ["互联网产品/设计/运营", "直接发给 HR/猎头", "现场面试"],
    layout: "左侧彩栏（信息/技能）+ 右主栏（经历）",
    atsNote: "双栏在部分 ATS 中会把左右栏文本交错提取，打乱「公司—职位—时间」的对应关系。建议仅用于人对人传递，网申请换经典单栏。",
    accent: ACCENT_ALL,
    tldr: "互联网产品/设计/运营、要直接发 HR 或现场面试，可用现代双栏换设计感；但走 ATS 网申请改用经典单栏，避免双栏被机器交错误读。",
  },
  {
    id: "minimal",
    label: "极简",
    shortDesc: "纯黑白·细线",
    columns: "单栏",
    atsRisk: "低",
    bestFor: ["设计/学术/外企", "内容本身很强的人"],
    layout: "单栏纯黑白、细分隔线，留白大",
    atsNote: "单栏线性结构，ATS 解析稳定；纯黑白无彩色对打印友好。",
    accent: "纯黑白无彩色，不跟随强调色，打印与阅读更克制",
    tldr: "设计/学术/外企、内容本身很强的人适合极简：单栏纯黑白、大留白，ATS 解析稳定、打印友好，让内容自己说话。",
  },
  {
    id: "elegant",
    label: "典雅",
    shortDesc: "宋体·居中",
    columns: "单栏",
    atsRisk: "低",
    bestFor: ["国企/事业单位/高校", "偏正式场合"],
    layout: "单栏宋体、标题居中",
    atsNote: "单栏结构解析稳定；居中标题不影响文本层提取。",
    accent: ACCENT_ALL,
    tldr: "投国企/事业单位/高校等偏正式场合，选典雅：单栏宋体、标题居中，正式稳重，同时单栏结构对 ATS 依然友好。",
  },
  {
    id: "banner-curve",
    label: "弧形页眉",
    shortDesc: "彩眉·圆润",
    columns: "单栏",
    atsRisk: "低",
    bestFor: ["应届生/初级岗", "想要一点设计感但不冒险"],
    layout: "顶部弧形彩色页眉 + 单栏正文",
    atsNote: "装饰在页眉背景、正文仍是单栏线性结构，对 ATS 影响小。",
    accent: ACCENT_ALL,
    tldr: "应届生/初级岗想要一点设计感但不冒险，选弧形页眉：色块只在页眉背景，正文仍是单栏，ATS 友好又比纯单栏更有活力。",
  },
  {
    id: "banner-flat",
    label: "平直页眉",
    shortDesc: "彩眉·利落",
    columns: "单栏",
    atsRisk: "低",
    bestFor: ["互联网/科技公司", "校招/社招通用"],
    layout: "顶部平直彩色页眉 + 单栏正文",
    atsNote: "同弧形页眉——色块在背景层，正文单栏，ATS 友好。",
    accent: ACCENT_ALL,
    tldr: "互联网/科技公司、校招社招通用，选平直页眉：利落彩色页眉提气场，正文单栏结构 ATS 友好，设计感与稳妥兼得。",
  },
  {
    id: "header-dark",
    label: "深色页眉",
    shortDesc: "深底眉·沉稳",
    columns: "单栏",
    atsRisk: "低",
    bestFor: ["金融/咨询/管理岗", "想显得沉稳"],
    layout: "顶部深色页眉 + 强调色细条 + 单栏正文",
    atsNote: "深色仅作用于页眉背景，正文单栏线性，解析稳定。",
    accent: "深色页眉配强调色底条与标题，一键换色不改内容",
    tldr: "金融/咨询/管理岗想显得沉稳，选深色页眉：深色只压在页眉背景，正文单栏线性，ATS 解析稳定，气质更稳重。",
  },
  {
    id: "sidebar-left",
    label: "左侧边栏",
    shortDesc: "左彩栏·技能",
    columns: "双栏",
    atsRisk: "高",
    bestFor: ["设计/创意岗", "直接发给 HR/猎头"],
    layout: "左侧彩色边栏（技能/联系）+ 右主栏",
    atsNote: "彩色边栏会被多数 ATS 当成独立文本块，与主栏交错提取，最易打乱经历结构。仅建议人对人传递。",
    accent: ACCENT_ALL,
    tldr: "设计/创意岗、直接发 HR 用左侧边栏最出效果；但它的 ATS 风险最高，走网申机器筛选务必改用经典单栏。",
  },
  {
    id: "sidebar-right",
    label: "右侧边栏",
    shortDesc: "左主栏·右彩栏",
    columns: "双栏",
    atsRisk: "高",
    bestFor: ["设计/创意岗", "直接发给 HR/猎头"],
    layout: "左主栏 + 右侧彩色边栏",
    atsNote: "与左侧边栏同理——双栏交错提取风险高。网申请改用经典单栏。",
    accent: ACCENT_ALL,
    tldr: "主栏在左、彩色边栏在右，适合设计/创意岗人对人传递；但双栏交错提取的 ATS 风险高，网申机器筛选请改用经典单栏。",
  },
  {
    id: "timeline",
    label: "时间线",
    shortDesc: "圆点脉络",
    columns: "单栏",
    atsRisk: "中",
    bestFor: ["职业脉络清晰的人", "直接发给 HR/猎头"],
    layout: "左侧圆点时间轴串联各段经历",
    atsNote: "时间轴为视觉装饰，但日期与正文的对应关系在部分 ATS 中可能错位；建议人对人传递。",
    accent: ACCENT_ALL,
    tldr: "职业脉络清晰、直接发 HR 的人适合时间线模板：圆点轴串联经历很有叙事感；但日期在部分 ATS 中可能错位，网申建议换单栏。",
  },
  {
    id: "compact",
    label: "紧凑商务",
    shortDesc: "高密度单栏",
    columns: "单栏",
    atsRisk: "低",
    bestFor: ["经历较多的人", "一页装不下的中高级岗"],
    layout: "单栏高密度排版",
    atsNote: "单栏线性结构解析稳定；密度高时注意篇幅维度评分。",
    accent: ACCENT_ALL,
    tldr: "经历多、一页装不下的中高级岗，选紧凑商务：单栏高密度排版能装更多内容，ATS 解析稳定；注意别排太密影响读感。",
  },
  {
    id: "card",
    label: "卡片模块",
    shortDesc: "圆角分块",
    columns: "单栏",
    atsRisk: "低",
    bestFor: ["互联网/创意岗", "想模块化呈现"],
    layout: "单栏，各模块为圆角卡片分块",
    atsNote: "卡片为视觉容器，内部仍是单栏线性文本，ATS 影响小。",
    accent: ACCENT_ALL,
    tldr: "互联网/创意岗想模块化呈现，选卡片模块：圆角卡片分块有设计感，内部仍是单栏线性文本，对 ATS 影响小、稳妥。",
  },
];

export function getTemplateDetail(id: TemplateId): TemplateDetail | undefined {
  return TEMPLATE_DETAILS.find((t) => t.id === id);
}

const RISK_ORDER: Record<AtsRisk, number> = { 低: 0, 中: 1, 高: 2 };

/** 模板列表页用：按 ATS 风险从低到高排列，与页面文案说明完全一致 */
export const TEMPLATE_LIST: TemplateDetail[] = [...TEMPLATE_DETAILS].sort(
  (a, b) => RISK_ORDER[a.atsRisk] - RISK_ORDER[b.atsRisk]
);
