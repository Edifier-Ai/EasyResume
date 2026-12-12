/**
 * SEO / GEO 基座：站点域名、品牌口径、公开路由清单。
 *
 * 单一事实来源（SSOT）——所有 metadata / robots / sitemap / canonical / OG 图
 * 都从这里取，避免散落各处口径不一。
 *
 * 域名策略（PRD SEO §）：正式域名为 https://resume.esaylab.com（VPS 部署），
 * 也可通过环境变量 NEXT_PUBLIC_SITE_URL 覆盖；未配置时回落到正式域名。
 * 统一「HTTPS + 无尾斜杠」为规范形式（子域 resume，本身无 www），重复 URL
 * 由 canonical 归一（详见各页 alternates.canonical）。
 * 注意：不要把 robots.txt 当隐私手段——需要防索引的页面一律用 metadata
 * `robots: { index: false }`，并允许爬虫抓到该指令（见 robots.ts）。
 */

const ENV_URL = process.env.NEXT_PUBLIC_SITE_URL?.trim();

/** 规范站点源（origin），无尾斜杠。 */
export const SITE_URL: string = (ENV_URL && ENV_URL.replace(/\/+$/, "")) || "https://resume.esaylab.com";

/** 品牌与品类口径（全站统一为 Easy Resume · AI 简历陪练） */
export const SITE_NAME = "Easy Resume";
export const SITE_NAME_ZH = "AI 简历陪练";
export const SITE_TAGLINE = "隐私优先的 AI 简历陪练";
/** 功能一句话：5 种招聘视角的 AI 模拟首筛 */
export const SITE_FEATURE = "5 种招聘视角的 AI 模拟首筛";

/** 默认分享描述（无 PII，用于 OG / Twitter / 分享兜底） */
export const SITE_DESCRIPTION =
  "隐私优先的 AI 简历陪练：免费在线编辑、12 套模板、本地七维体检、JD 关键词匹配与 PDF/OCR 导入导出开箱可用；配置个人 API 密钥后可开启 5 种招聘视角真实首筛、深度体检与对话改写。数据只存浏览器本地，无需注册。";

/** 默认 OG / Twitter 图（绝对 URL，1200×630） */
export const SITE_OG_IMAGE = `${SITE_URL}/opengraph-image.png`;

/** 默认关键词（首页为主，内容页各自再补） */
export const SITE_KEYWORDS: string[] = [
  "简历",
  "在线简历制作",
  "免费简历制作",
  "简历模板",
  "AI 简历",
  "AI 简历体检",
  "简历体检",
  "ATS 简历",
  "ATS 优化",
  "简历首筛",
  "Easy Resume",
];

/** 组织/作者署名（GEO：内容页标注作者与审核者） */
export const SITE_AUTHOR = "Easy Resume 团队";

/** 产品公开案例与作者背景，用于自然来源说明，不作为交换外链。 */
export const SITE_PROJECT_STORY_URL = "https://summer2077.com/projects/easy-resume/";

/**
 * 动态内容集合的实际内容更新时间。
 * 仅在模板/示例正文发生实质变化时更新；不要使用构建时间冒充页面更新时间。
 */
export const TEMPLATE_CONTENT_LAST_MODIFIED = "2026-08-10";
export const EXAMPLE_CONTENT_LAST_MODIFIED = "2026-08-10";

export type PublicStaticRoute = {
  path: string;
  changeFrequency: "weekly" | "monthly" | "yearly";
  priority: number;
  /** 页面正文的实际更新时间（YYYY-MM-DD），不是 sitemap 生成时间。 */
  lastModified: string;
};

/**
 * 公开可索引路由（sitemap 收录范围 = 这里 + 动态内容页）。
 * 私密路由（/dashboard /editor /settings /r）刻意不在此列。
 */
export const PUBLIC_STATIC_ROUTES: PublicStaticRoute[] = [
  { path: "/", changeFrequency: "weekly", priority: 1, lastModified: "2026-11-13" },
  { path: "/resume-builder", changeFrequency: "monthly", priority: 0.9, lastModified: "2026-11-13" },
  { path: "/ai-resume-review", changeFrequency: "monthly", priority: 0.9, lastModified: "2026-11-13" },
  { path: "/ats-resume-check", changeFrequency: "monthly", priority: 0.9, lastModified: "2026-11-13" },
  { path: "/resume-templates", changeFrequency: "monthly", priority: 0.8, lastModified: "2026-08-10" },
  { path: "/resume-examples", changeFrequency: "monthly", priority: 0.7, lastModified: "2026-08-10" },
  { path: "/guides", changeFrequency: "weekly", priority: 0.8, lastModified: "2026-08-14" },
  { path: "/guides/work-experience", changeFrequency: "monthly", priority: 0.7, lastModified: "2026-08-14" },
  { path: "/guides/project-experience", changeFrequency: "monthly", priority: 0.7, lastModified: "2026-08-14" },
  { path: "/guides/quantify-achievements", changeFrequency: "monthly", priority: 0.7, lastModified: "2026-08-14" },
  { path: "/guides/fresh-graduate-resume", changeFrequency: "monthly", priority: 0.7, lastModified: "2026-08-14" },
  { path: "/guides/career-change-resume", changeFrequency: "monthly", priority: 0.7, lastModified: "2026-08-14" },
  { path: "/guides/ats-keywords", changeFrequency: "monthly", priority: 0.7, lastModified: "2026-08-14" },
  { path: "/guides/one-page-resume", changeFrequency: "monthly", priority: 0.7, lastModified: "2026-08-14" },
  { path: "/methodology/resume-checkup", changeFrequency: "monthly", priority: 0.6, lastModified: "2026-08-11" },
  { path: "/methodology/six-second-screening", changeFrequency: "monthly", priority: 0.6, lastModified: "2026-08-11" },
  { path: "/privacy", changeFrequency: "yearly", priority: 0.3, lastModified: "2026-11-13" },
];

/** 按静态路由读取与 sitemap 完全一致的内容更新时间（单一事实来源） */
export function getStaticRouteLastModified(path: string): string {
  return PUBLIC_STATIC_ROUTES.find((r) => r.path === path)?.lastModified ?? "2026-11-13";
}
