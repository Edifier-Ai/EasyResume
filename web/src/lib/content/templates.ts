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

const ACCENT_ALL = "支持一键更换主题色，切换配色不改内容";

export const TEMPLATE_DETAILS: TemplateDetail[] = [
  {
    id: "classic",
    label: "经典单栏",
    shortDesc: "应届生与通用网申首选",
    columns: "单栏",
    atsRisk: "低",
    recommendedBadge: "应届生/网申首选",
    bestFor: ["应届生/校招", "大厂/外企通用网申", "网申系统筛选"],
    layout: "自上而下单栏排版，标题居左，阅读顺序清晰",
    atsNote:
      "纯文本提取顺序与肉眼阅读顺序一致，起止日期、公司名与职位名称可被主流网申系统准确归档，适合应届生校招与绝大多数官网网申。",
    accent: ACCENT_ALL,
    tldr:
      "经典单栏采用自上而下单栏排版，通过简历自动筛选系统（ATS）实测为低风险，适合应届生校招、大厂与外企官网网申，机器解析与 HR 扫读都不易错位。",
  },
  {
    id: "modern",
    label: "现代双栏",
    shortDesc: "左彩栏·右主栏",
    columns: "双栏",
    atsRisk: "中",
    bestFor: ["互联网产品/设计/运营", "直接发给 HR 或猎头", "现场面试"],
    layout: "左侧彩色信息与技能栏 + 右侧主经历栏",
    atsNote:
      "左右双栏在部分网申解析器中会出现左右栏文字串行，打乱「公司、职位、起止月份」的对应关系。建议用于直接发给 HR 或现场面试，官网网申建议切换为经典单栏。",
    accent: ACCENT_ALL,
    tldr:
      "现代双栏将个人信息与专业技能放在左侧彩栏、核心经历放在右侧主栏，适合产品、设计、运营岗直接发给 HR 或打印面试；因简历自动筛选系统（ATS）存在双栏串行中风险，走官网网申时建议一键切换为经典单栏。",
  },
  {
    id: "minimal",
    label: "极简",
    shortDesc: "纯黑白·细线",
    columns: "单栏",
    atsRisk: "低",
    bestFor: ["外企/研发/学术研究", "黑白打印投递"],
    layout: "自上而下单栏纯黑白排版，细分隔线与宽松留白",
    atsNote:
      "自上而下单栏排版，网申系统提取文本顺序稳定；全程无彩色块，黑白激光打印字迹干净清晰。",
    accent: "纯黑白排版，不随主题色变化，黑白打印清晰",
    tldr:
      "极简模板采用纯黑白自上而下单栏排版，留白宽松、无彩色背景，简历自动筛选系统（ATS）实测为低风险，适合外企网申、研发岗位及需要黑白打印的面试场景。",
  },
  {
    id: "elegant",
    label: "典雅",
    shortDesc: "宋体·居中",
    columns: "单栏",
    atsRisk: "低",
    bestFor: ["国企/事业单位/高校", "银行与传统行业"],
    layout: "自上而下单栏宋体排版，抬头与模块标题居中",
    atsNote:
      "自上而下单栏排版，居中对齐仅改变视觉位置，不影响 PDF 纯文本按顺序提取，网申解析稳定。",
    accent: ACCENT_ALL,
    tldr:
      "典雅模板采用宋体字与标题居中的自上而下单栏排版，版面庄重端正，简历自动筛选系统（ATS）实测为低风险，适合投递国企、事业单位、银行及高校岗位。",
  },
  {
    id: "banner-curve",
    label: "弧形页眉",
    shortDesc: "彩眉·圆润",
    columns: "单栏",
    atsRisk: "低",
    bestFor: ["应届生/初级岗位", "职能与市场运营岗"],
    layout: "顶部弧形彩色页眉背景 + 自上而下单栏正文",
    atsNote:
      "彩色弧形仅作为顶部背景装饰，姓名、联系方式与正文仍按自上而下单栏顺序排列，网申系统提取稳定。",
    accent: ACCENT_ALL,
    tldr:
      "弧形页眉在顶部加入柔和彩色背景，正文保持自上而下单栏排版，简历自动筛选系统（ATS）实测为低风险，兼顾版面辨识度与官网网申兼容性，适合应届生与市场职能岗位。",
  },
  {
    id: "banner-flat",
    label: "平直页眉",
    shortDesc: "彩眉·利落",
    columns: "单栏",
    atsRisk: "低",
    bestFor: ["互联网/科技公司", "校招与社招通用"],
    layout: "顶部平直彩色页眉色块 + 自上而下单栏正文",
    atsNote:
      "顶部色块位于背景层，抬头文字与下方各模块均按自上而下单栏顺序输出，主流网申系统可正常解析。",
    accent: ACCENT_ALL,
    tldr:
      "平直页眉用利落的顶部色块突出姓名与求职意向，正文采用自上而下单栏排版，简历自动筛选系统（ATS）实测为低风险，适合互联网与科技企业的校招及社招投递。",
  },
  {
    id: "header-dark",
    label: "深色页眉",
    shortDesc: "深底眉·沉稳",
    columns: "单栏",
    atsRisk: "低",
    bestFor: ["金融/咨询/管理岗", "3 年以上社招骨干"],
    layout: "顶部深色页眉配主题色底线 + 自上而下单栏正文",
    atsNote:
      "深色仅作用于顶部背景层，文字可选中复制，正文保持自上而下单栏排版，网申系统文本提取稳定。",
    accent: "深色页眉搭配主题色分隔线与标题，切换配色不改内容",
    tldr:
      "深色页眉以深底色块搭配主题色细线，风格稳重干练，正文保持自上而下单栏排版，简历自动筛选系统（ATS）实测为低风险，适合金融、咨询及中高级管理岗位。",
  },
  {
    id: "sidebar-left",
    label: "左侧边栏",
    shortDesc: "左彩栏·技能",
    columns: "双栏",
    atsRisk: "高",
    bestFor: ["视觉设计/创意策划", "直接发给 HR 或现场面试"],
    layout: "左侧通高彩色边栏（联系方式与技能）+ 右侧主经历栏",
    atsNote:
      "左侧通高边栏在多数网申解析器中会与右侧正文按同一水平高度横向拼接，造成左右栏文字串行并打乱经历归属。仅建议直接发给 HR 或打印带去现场面试。",
    accent: ACCENT_ALL,
    tldr:
      "左侧边栏通过通高彩色边栏集中展示联系方式与技能，适合设计、创意岗位直接发给 HR 或现场面试；因简历自动筛选系统（ATS）存在较高的左右栏串行风险，官网网申请切换为经典单栏。",
  },
  {
    id: "sidebar-right",
    label: "右侧边栏",
    shortDesc: "左主栏·右彩栏",
    columns: "双栏",
    atsRisk: "高",
    bestFor: ["视觉设计/新媒体创意", "直接发给 HR 或现场面试"],
    layout: "左侧主经历栏 + 右侧通高彩色边栏（联系方式与技能）",
    atsNote:
      "左右分栏排版在多数网申系统中会触发同行横向拼接，导致主栏经历句子与右侧技能词串行。建议仅用于直接发给 HR 邮箱或现场面试，官网网申建议改用经典单栏。",
    accent: ACCENT_ALL,
    tldr:
      "右侧边栏把工作与项目经历放在左侧主视觉区、辅助信息收进右侧彩栏，适合直接发给 HR 或现场面试；因简历自动筛选系统（ATS）解析双栏风险高，走网申系统时请切换为经典单栏。",
  },
  {
    id: "timeline",
    label: "时间线",
    shortDesc: "圆点脉络",
    columns: "单栏",
    atsRisk: "中",
    bestFor: ["晋升路径清晰的社招岗位", "直接发给 HR 或猎头"],
    layout: "单栏排版，左侧用圆点与竖线串联各段起止时间",
    atsNote:
      "整体为单栏布局，但时间轴圆点与左侧独立日期列在部分网申解析器中可能与职位标题错行；直接发给 HR 阅读体验好，严格网申建议改用经典单栏。",
    accent: ACCENT_ALL,
    tldr:
      "时间线模板用左侧圆点轴清晰呈现多段履历的晋升演进，适合社招直接发给 HR 或猎头；因日期列在部分简历自动筛选系统（ATS）中存在错行中风险，官网网申更推荐经典单栏。",
  },
  {
    id: "compact",
    label: "紧凑商务",
    shortDesc: "高密度单栏",
    columns: "单栏",
    atsRisk: "低",
    bestFor: ["3–8 年经验社招", "项目较多需收进一页纸"],
    layout: "自上而下紧凑单栏排版，压缩段距容纳更多条目",
    atsNote:
      "自上而下单栏排版，网申系统提取顺序稳定；由于行距较紧凑，填写时建议控制单段字数，避免页面文字过密影响扫读。",
    accent: ACCENT_ALL,
    tldr:
      "紧凑商务采用高信息密度的自上而下单栏排版，能在单页内整齐容纳多段工作与项目经历，简历自动筛选系统（ATS）实测为低风险，适合履历丰富的社招求职者。",
  },
  {
    id: "card",
    label: "卡片模块",
    shortDesc: "圆角分块",
    columns: "单栏",
    atsRisk: "低",
    bestFor: ["互联网产品/运营/研发", "希望模块边界清晰"],
    layout: "自上而下单栏排版，各模块外加圆角边框分块",
    atsNote:
      "外层圆角边框仅作视觉分隔，框内文字仍按自上而下单栏顺序输出，对网申系统文本提取基本无干扰。",
    accent: ACCENT_ALL,
    tldr:
      "卡片模块用圆角边框把教育、工作、项目等模块清晰隔开，内部保持自上而下单栏文字流，简历自动筛选系统（ATS）实测为低风险，兼顾模块边界清晰与网申稳妥。",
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
