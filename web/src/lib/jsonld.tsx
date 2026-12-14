import {
  SITE_URL,
  SITE_NAME,
  SITE_NAME_ZH,
  SITE_TAGLINE,
  SITE_DESCRIPTION,
  SITE_OG_IMAGE,
  SITE_AUTHOR,
  SITE_PROJECT_STORY_URL,
  SITE_REPO_URL,
} from "@/lib/site";

/**
 * JSON-LD 结构化数据（GEO/SEO §结构化数据）。
 *
 * Next 16 推荐：把 `<script type="application/ld+json">` 直接渲染在
 * layout/page 组件里（见 node_modules/next/dist/docs/01-app/02-guides/json-ld.md），
 * 用原生 <script> 而非 next/script（后者是给可执行 JS 用的）。
 *
 * 统一在此构造，避免口径散落；注入点：
 *  - 全站 Organization + WebSite：根 layout（app/layout.tsx）
 *  - SoftwareApplication：首页（app/page.tsx）
 *  - Article：内容页共享骨架（components/content/ContentPage.tsx 的 <ArticleJsonLd>）
 *  - FAQPage：首页 FAQ（components/home/landing/Faq.tsx）
 *
 * 防 XSS：JSON.stringify 不转义 HTML，按官方文档把 `<` 换成 <，
 * 防止内容里出现 `</script>` 提前闭合标签。
 */
function serialize(data: object): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** 渲染一个 JSON-LD <script>。多节点用 @graph 已在构造时合并。 */
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serialize(data) }}
    />
  );
}

/** 全站：Organization（品牌实体识别与 GEO 实体消歧） */
export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    alternateName: [SITE_NAME_ZH, `${SITE_NAME} ${SITE_NAME_ZH}`],
    url: SITE_URL,
    logo: SITE_OG_IMAGE,
    slogan: SITE_TAGLINE,
    description: SITE_DESCRIPTION,
    sameAs: [SITE_PROJECT_STORY_URL, SITE_REPO_URL],
  };
}

/** 全站：WebSite（站点实体 + 语言） */
export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: `${SITE_NAME} · ${SITE_NAME_ZH}`,
    alternateName: [SITE_NAME, SITE_NAME_ZH],
    url: SITE_URL,
    inLanguage: "zh-CN",
    publisher: { "@type": "Organization", name: SITE_NAME },
  };
}

/**
 * 首页：SoftwareApplication（免费在线工具）。
 * 显式声明核心免费功能列表，辅助搜索引擎与答案引擎准确识别免费边界。
 */
export function softwareApplicationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: `${SITE_NAME} · ${SITE_NAME_ZH}`,
    alternateName: [SITE_NAME, SITE_NAME_ZH],
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: SITE_URL,
    inLanguage: "zh-CN",
    isAccessibleForFree: true,
    description: SITE_DESCRIPTION,
    featureList: [
      "免注册纯浏览器本地保存简历数据",
      "12 套单双栏原创模板与 ATS 风险实测分级",
      "永久免费无水印导出 PDF、Word（DOCX）、JSON 与 Markdown",
      "免费本地七维简历体检与岗位 JD 关键词匹配",
      "免费简历 PDF 文字层 ATS 解析检测",
      "免费纯前端简历证件照裁剪与一键换底色",
      "支持自备 10 家个人 API 密钥开启 5 种招聘视角首筛与对话改写",
    ],
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "CNY",
    },
  };
}

/**
 * 内容页：Article（E-E-A-T / GEO）。
 * author 与 dateModified 取页面已有 Byline 的值（author / updated），保证口径一致。
 */
export function articleJsonLd(opts: {
  headline: string;
  description?: string;
  /** Byline 的作者，默认 SITE_AUTHOR */
  author?: string;
  /** Byline 的更新时间（YYYY-MM-DD），同时作为 datePublished/dateModified */
  date: string;
  /** canonical 路径（相对），用于 mainEntityOfPage */
  path: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: opts.headline,
    ...(opts.description ? { description: opts.description } : {}),
    inLanguage: "zh-CN",
    author: { "@type": "Organization", name: opts.author ?? SITE_AUTHOR },
    publisher: { "@type": "Organization", name: SITE_NAME },
    datePublished: opts.date,
    dateModified: opts.date,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${SITE_URL}${opts.path}`,
    },
  };
}

/** 首页 FAQ：FAQPage（富摘要）。mainEntity 由 FAQ 数据生成。 */
export function faqPageJsonLd(faqs: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: f.a,
      },
    })),
  };
}

/** 子页面包屑层级（BreadcrumbList 富摘要，辅助搜索引擎与答案引擎理解站点树） */
export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.path === "/" ? SITE_URL : `${SITE_URL}${item.path}`,
    })),
  };
}

/** 集合目录页（模板库 / 范文库 / 指南中心）：ItemList */
export function itemListJsonLd(opts: {
  name: string;
  items: { name: string; path: string; description?: string }[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: opts.name,
    numberOfItems: opts.items.length,
    itemListElement: opts.items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      url: `${SITE_URL}${item.path}`,
      ...(item.description ? { description: item.description } : {}),
    })),
  };
}

/** 操作流程页：HowTo */
export function howToJsonLd(opts: {
  name: string;
  description?: string;
  steps: { name: string; text: string }[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: opts.name,
    ...(opts.description ? { description: opts.description } : {}),
    inLanguage: "zh-CN",
    step: opts.steps.map((step, idx) => ({
      "@type": "HowToStep",
      position: idx + 1,
      name: step.name,
      text: step.text,
    })),
  };
}
