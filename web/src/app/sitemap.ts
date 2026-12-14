import type { MetadataRoute } from "next";
import {
  EXAMPLE_CONTENT_LAST_MODIFIED,
  PUBLIC_STATIC_ROUTES,
  SITE_URL,
  TEMPLATE_CONTENT_LAST_MODIFIED,
  localeAlternates,
} from "@/lib/site";
import { TEMPLATE_DETAILS } from "@/lib/content/templates";
import { RESUME_EXAMPLES } from "@/lib/content/examples";
import { EXTRA_GUIDES, EXTRA_GUIDE_LAST_MODIFIED } from "@/lib/content/extraGuides";

const ZH_TO_EN_PATH: Readonly<Record<string, string>> = {
  "/": "/",
  "/tools": "/tools",
  "/tools/resume-score": "/tools/resume-score",
  "/tools/ats-pdf-checker": "/tools/ats-pdf-checker",
  "/tools/jd-keyword-match": "/tools/jd-keyword-match",
  "/tools/resume-photo": "/tools/resume-photo",
  "/tools/word-resume": "/tools/resume-builder",
  "/resume-builder": "/tools/resume-builder",
  "/compare/free-resume-builders": "/compare/free-resume-builders",
  "/resume-examples": "/examples",
  "/guides": "/guides",
  "/privacy": "/privacy",
};

/**
 * sitemap.xml（SEO §robots 与 sitemap）。
 *
 * 只收录公开获客页：首页、免费工具页、选型对比页、核心专题页、12 套模板页、
 * 30 份岗位范文页、17 篇写作指南页与隐私页。私密路由（/dashboard /editor /settings /r）
 * 一律不收录，并配合页面级 noindex。
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const staticEntries: MetadataRoute.Sitemap = PUBLIC_STATIC_ROUTES.map((r) => {
    const enPath = ZH_TO_EN_PATH[r.path];
    return {
      url: `${SITE_URL}${r.path}`,
      lastModified: r.lastModified,
      changeFrequency: r.changeFrequency,
      priority: r.priority,
      ...(enPath ? { alternates: localeAlternates(r.path, enPath) } : {}),
    };
  });

  const templateEntries: MetadataRoute.Sitemap = TEMPLATE_DETAILS.map((t) => ({
    url: `${SITE_URL}/resume-templates/${t.id}`,
    lastModified: TEMPLATE_CONTENT_LAST_MODIFIED,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  const exampleEntries: MetadataRoute.Sitemap = RESUME_EXAMPLES.map((e) => ({
    url: `${SITE_URL}/resume-examples/${e.slug}`,
    lastModified: EXAMPLE_CONTENT_LAST_MODIFIED,
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  const extraGuideEntries: MetadataRoute.Sitemap = EXTRA_GUIDES.map((g) => ({
    url: `${SITE_URL}/guides/${g.slug}`,
    lastModified: EXTRA_GUIDE_LAST_MODIFIED,
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  return [
    ...staticEntries,
    ...templateEntries,
    ...exampleEntries,
    ...extraGuideEntries,
  ];
}
