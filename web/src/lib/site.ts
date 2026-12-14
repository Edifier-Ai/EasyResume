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
const ENV_GLOBAL_URL = process.env.NEXT_PUBLIC_GLOBAL_SITE_URL?.trim();

/** 规范站点源（origin），无尾斜杠。 */
export const SITE_URL: string = (ENV_URL && ENV_URL.replace(/\/+$/, "")) || "https://resume.esaylab.com";

/** 海外英文主站规范源（origin），经 Cloudflare 全球边缘节点分发，无尾斜杠。 */
export const GLOBAL_SITE_URL: string =
  (ENV_GLOBAL_URL && ENV_GLOBAL_URL.replace(/\/+$/, "")) || "https://en.esaylab.com";

export const GLOBAL_SITE_NAME = "Easy Resume";
export const GLOBAL_SITE_TAGLINE = "Free Local-First Resume Builder & ATS Checker";
export const GLOBAL_SITE_DESCRIPTION =
  "Free, open-source, local-first resume builder and ATS toolkit. No sign-up, no watermarks, no cloud upload — export ATS-friendly PDF & Word (.docx), check PDF text layers, score bullets, match job descriptions, and resize ID photos directly in your browser.";

export function localeAlternates(zhPath: string, enPath: string): {
  languages: Record<string, string>;
} {
  const normZh = zhPath === "/" ? "" : zhPath.replace(/\/+$/, "");
  const normEn = enPath === "/" ? "" : enPath.replace(/\/+$/, "");
  return {
    languages: {
      "zh-CN": `${SITE_URL}${normZh || "/"}`,
      en: `${GLOBAL_SITE_URL}${normEn || "/"}`,
      "x-default": `${GLOBAL_SITE_URL}${normEn || "/"}`,
    },
  };
}

/** 品牌与品类口径（全站统一为 Easy Resume · AI 简历陪练） */
export const SITE_NAME = "Easy Resume";
export const SITE_NAME_ZH = "AI 简历陪练";
export const SITE_TAGLINE = "隐私优先的 AI 简历陪练";
/** 功能一句话：5 种招聘视角的 AI 模拟首筛 */
export const SITE_FEATURE = "5 种招聘视角的 AI 模拟首筛";

/** 默认分享描述（无 PII，用于 OG / Twitter / 分享兜底） */
export const SITE_DESCRIPTION =
  "免注册的免费在线简历制作与 AI 简历陪练：12 套模板、本地七维体检、岗位 JD 匹配、旧 PDF 导入及 PDF / Word 无水印导出永久免费，数据仅存本地浏览器；配置个人 API 密钥可启用 5 种招聘视角首筛、深度体检与改写。";

/** 默认 OG / Twitter 图（绝对 URL，1200×630） */
export const SITE_OG_IMAGE = `${SITE_URL}/opengraph-image.png`;

/** 默认关键词（首页为主，内容页各自再补） */
export const SITE_KEYWORDS: string[] = [
  "简历",
  "免费在线简历制作",
  "在线简历制作",
  "免费简历模板",
  "免费 Word 简历模板",
  "简历怎么写",
  "应届生简历",
  "考研转春招简历",
  "简历范文",
  "简历体检",
  "AI 简历",
  "ATS 简历检查",
  "简历 PDF 文字层检查",
  "JD 关键词匹配",
  "免费简历证件照换底",
  "简历导出 Word",
  "Easy Resume",
  "AI 简历陪练",
];

/** 组织/作者署名（GEO：内容页标注作者与审核者） */
export const SITE_AUTHOR = "Easy Resume 团队";

/** 产品公开案例与作者背景，用于自然来源说明，不作为交换外链。 */
export const SITE_PROJECT_STORY_URL = "https://summer2077.com/projects/easy-resume/";
export const SITE_REPO_URL = "https://github.com/Edifier-Ai/EasyResume";

/**
 * 动态内容集合的实际内容更新时间。
 * 仅在模板/示例正文发生实质变化时更新；不要使用构建时间冒充页面更新时间。
 */
export const TEMPLATE_CONTENT_LAST_MODIFIED = "2026-12-13";
export const EXAMPLE_CONTENT_LAST_MODIFIED = "2026-12-14";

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
  { path: "/", changeFrequency: "weekly", priority: 1, lastModified: "2026-12-13" },
  { path: "/tools", changeFrequency: "weekly", priority: 0.9, lastModified: "2026-12-14" },
  { path: "/tools/resume-score", changeFrequency: "monthly", priority: 0.9, lastModified: "2026-12-14" },
  { path: "/tools/ats-pdf-checker", changeFrequency: "monthly", priority: 0.9, lastModified: "2026-12-14" },
  { path: "/tools/jd-keyword-match", changeFrequency: "monthly", priority: 0.9, lastModified: "2026-12-14" },
  { path: "/tools/resume-photo", changeFrequency: "monthly", priority: 0.9, lastModified: "2026-12-14" },
  { path: "/tools/word-resume", changeFrequency: "monthly", priority: 0.9, lastModified: "2026-12-14" },
  { path: "/compare/free-resume-builders", changeFrequency: "monthly", priority: 0.8, lastModified: "2026-12-14" },
  { path: "/resume-builder", changeFrequency: "monthly", priority: 0.9, lastModified: "2026-12-13" },
  { path: "/ai-resume-review", changeFrequency: "monthly", priority: 0.9, lastModified: "2026-12-13" },
  { path: "/ats-resume-check", changeFrequency: "monthly", priority: 0.9, lastModified: "2026-12-13" },
  { path: "/resume-templates", changeFrequency: "monthly", priority: 0.8, lastModified: "2026-12-13" },
  { path: "/resume-examples", changeFrequency: "weekly", priority: 0.8, lastModified: "2026-12-14" },
  { path: "/guides", changeFrequency: "weekly", priority: 0.8, lastModified: "2026-12-14" },
  { path: "/guides/work-experience", changeFrequency: "monthly", priority: 0.7, lastModified: "2026-12-13" },
  { path: "/guides/project-experience", changeFrequency: "monthly", priority: 0.7, lastModified: "2026-12-13" },
  { path: "/guides/quantify-achievements", changeFrequency: "monthly", priority: 0.7, lastModified: "2026-12-13" },
  { path: "/guides/fresh-graduate-resume", changeFrequency: "monthly", priority: 0.7, lastModified: "2026-12-13" },
  { path: "/guides/career-change-resume", changeFrequency: "monthly", priority: 0.7, lastModified: "2026-12-13" },
  { path: "/guides/ats-keywords", changeFrequency: "monthly", priority: 0.7, lastModified: "2026-12-13" },
  { path: "/guides/one-page-resume", changeFrequency: "monthly", priority: 0.7, lastModified: "2026-12-13" },
  { path: "/methodology/resume-checkup", changeFrequency: "monthly", priority: 0.6, lastModified: "2026-12-13" },
  { path: "/methodology/six-second-screening", changeFrequency: "monthly", priority: 0.6, lastModified: "2026-12-13" },
  { path: "/privacy", changeFrequency: "yearly", priority: 0.3, lastModified: "2026-12-14" },
];

/** 按静态路由读取与 sitemap 完全一致的内容更新时间（单一事实来源） */
export function getStaticRouteLastModified(path: string): string {
  return PUBLIC_STATIC_ROUTES.find((r) => r.path === path)?.lastModified ?? "2026-11-13";
}
