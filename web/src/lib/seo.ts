import type { Metadata } from "next";
import {
  SITE_NAME,
  SITE_NAME_ZH,
  SITE_TAGLINE,
  SITE_FEATURE,
  SITE_OG_IMAGE,
  SITE_AUTHOR,
  GLOBAL_SITE_URL,
  GLOBAL_SITE_NAME,
  GLOBAL_SITE_TAGLINE,
  localeAlternates,
} from "@/lib/site";

/**
 * 公开获客页 metadata 统一入口（P0 §页面 Metadata）。
 *
 * 每个公开页都要有：独立标题、描述、canonical、OG 与 Twitter 社交预览。
 * canonical 用相对路径——配合根 layout 的 metadataBase 自动归一为绝对 URL，
 * 统一「HTTPS + 正式域名 + 无尾斜杠」，防止重复 URL 分散权重。
 *
 * 标题沿用根 layout 的 `%s · Easy Resume` 模板，保持品牌尾部一致。
 */
export function seoPage(opts: {
  /** 页面独立标题（不带品牌后缀，由模板补 `%s · Easy Resume`） */
  title: string;
  description: string;
  /** canonical 路径，例如 "/resume-builder"（相对路径，由 metadataBase 归一） */
  path: string;
  /** 可选：对应的海外英文站路径，用于输出双向 hreflang */
  enPath?: string;
  /** 覆盖默认 OG 描述（社交分享时用更短、更有钩子的话术） */
  ogDescription?: string;
  /** 额外关键词 */
  keywords?: string[];
  /** 内容类型，默认 website；文章类用 article */
  type?: "website" | "article";
}): Metadata {
  const ogDesc = opts.ogDescription ?? opts.description;
  return {
    title: opts.title,
    description: opts.description,
    keywords: opts.keywords,
    authors: [{ name: SITE_AUTHOR }],
    creator: SITE_AUTHOR,
    publisher: SITE_NAME,
    alternates: {
      canonical: opts.path,
      ...(opts.enPath ? localeAlternates(opts.path, opts.enPath) : {}),
    },
    openGraph: {
      title: `${opts.title} · ${SITE_NAME}`,
      description: ogDesc,
      url: opts.path,
      siteName: `${SITE_NAME} · ${SITE_NAME_ZH}`,
      locale: "zh_CN",
      type: opts.type ?? "website",
      images: [
        {
          url: SITE_OG_IMAGE,
          width: 1200,
          height: 630,
          alt: `${SITE_NAME} · ${SITE_TAGLINE}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${opts.title} · ${SITE_NAME}`,
      description: ogDesc,
      images: [SITE_OG_IMAGE],
    },
  };
}

/** Global English public page metadata bound to https://en.esaylab.com */
export function enSeoPage(opts: {
  title: string;
  description: string;
  /** Canonical path on en.esaylab.com (without /en prefix), e.g. "/" or "/tools/ats-pdf-checker" */
  path: string;
  /** Optional counterpart path on resume.esaylab.com for bidirectional hreflang */
  zhPath?: string;
  keywords?: string[];
  type?: "website" | "article";
}): Metadata {
  const normalizedPath = opts.path === "/" ? "/" : opts.path.replace(/\/+$/, "");
  const absoluteUrl = normalizedPath === "/" ? `${GLOBAL_SITE_URL}/` : `${GLOBAL_SITE_URL}${normalizedPath}`;
  const ogImage = `${GLOBAL_SITE_URL}/opengraph-image.png`;
  return {
    title: opts.title,
    description: opts.description,
    keywords: opts.keywords,
    authors: [{ name: "Easy Resume Team" }],
    creator: "Easy Resume Team",
    publisher: GLOBAL_SITE_NAME,
    alternates: {
      canonical: absoluteUrl,
      ...(opts.zhPath ? localeAlternates(opts.zhPath, normalizedPath) : {}),
    },
    openGraph: {
      title: `${opts.title} · ${GLOBAL_SITE_NAME}`,
      description: opts.description,
      url: absoluteUrl,
      siteName: GLOBAL_SITE_NAME,
      locale: "en_US",
      type: opts.type ?? "website",
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: `${GLOBAL_SITE_NAME} · ${GLOBAL_SITE_TAGLINE}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${opts.title} · ${GLOBAL_SITE_NAME}`,
      description: opts.description,
      images: [ogImage],
    },
  };
}

/** 私密页 noindex metadata（SEO §索引边界）。允许 follow 以便传递内链权重。 */
export function noindexPage(title: string): Metadata {
  return {
    title,
    robots: {
      index: false,
      follow: true,
      googleBot: {
        index: false,
        follow: true,
      },
    },
  };
}

export { SITE_NAME, SITE_NAME_ZH, SITE_TAGLINE, SITE_FEATURE };
