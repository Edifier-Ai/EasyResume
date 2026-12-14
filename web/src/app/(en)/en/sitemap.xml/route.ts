import { EN_CONTENT_UPDATED, EN_RESUME_EXAMPLES } from "@/lib/content/enExamples";
import { EN_GUIDES, EN_GUIDES_UPDATED } from "@/lib/content/enGuides";
import { GLOBAL_SITE_URL, SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

interface EnSitemapEntry {
  path: string;
  lastmod: string;
  changefreq: "weekly" | "monthly";
  priority: string;
  zhPath?: string;
}

const EN_STATIC_ENTRIES: readonly EnSitemapEntry[] = [
  { path: "/", lastmod: "2026-12-14", changefreq: "weekly", priority: "1.0", zhPath: "/" },
  { path: "/tools", lastmod: "2026-12-14", changefreq: "weekly", priority: "0.9", zhPath: "/tools" },
  { path: "/tools/resume-builder", lastmod: "2026-12-14", changefreq: "weekly", priority: "1.0", zhPath: "/tools/word-resume" },
  { path: "/tools/ats-pdf-checker", lastmod: "2026-12-14", changefreq: "monthly", priority: "0.9", zhPath: "/tools/ats-pdf-checker" },
  { path: "/tools/resume-score", lastmod: "2026-12-14", changefreq: "monthly", priority: "0.9", zhPath: "/tools/resume-score" },
  { path: "/tools/jd-keyword-match", lastmod: "2026-12-14", changefreq: "monthly", priority: "0.9", zhPath: "/tools/jd-keyword-match" },
  { path: "/tools/resume-photo", lastmod: "2026-12-14", changefreq: "monthly", priority: "0.9", zhPath: "/tools/resume-photo" },
  { path: "/examples", lastmod: EN_CONTENT_UPDATED, changefreq: "weekly", priority: "0.8", zhPath: "/resume-examples" },
  { path: "/guides", lastmod: EN_GUIDES_UPDATED, changefreq: "weekly", priority: "0.8", zhPath: "/guides" },
  { path: "/compare/free-resume-builders", lastmod: "2026-12-14", changefreq: "monthly", priority: "0.9", zhPath: "/compare/free-resume-builders" },
  { path: "/compare/zety-resume-io-alternatives", lastmod: "2026-12-14", changefreq: "monthly", priority: "0.9" },
  { path: "/privacy", lastmod: "2026-12-14", changefreq: "monthly", priority: "0.4", zhPath: "/privacy" },
];

export function buildEnSitemapXml(): string {
  const entries: EnSitemapEntry[] = [
    ...EN_STATIC_ENTRIES,
    ...EN_RESUME_EXAMPLES.map((ex): EnSitemapEntry => ({
      path: `/examples/${ex.slug}`,
      lastmod: EN_CONTENT_UPDATED,
      changefreq: "monthly",
      priority: "0.7",
    })),
    ...EN_GUIDES.map((g): EnSitemapEntry => ({
      path: `/guides/${g.slug}`,
      lastmod: EN_GUIDES_UPDATED,
      changefreq: "monthly",
      priority: "0.7",
    })),
  ];

  const urls = entries
    .map((e) => {
      const loc = e.path === "/" ? `${GLOBAL_SITE_URL}/` : `${GLOBAL_SITE_URL}${e.path}`;
      const hreflang = e.zhPath
        ? `\n    <xhtml:link rel="alternate" hreflang="en" href="${loc}" />\n    <xhtml:link rel="alternate" hreflang="x-default" href="${loc}" />\n    <xhtml:link rel="alternate" hreflang="zh-CN" href="${SITE_URL}${e.zhPath}" />`
        : "";
      return `  <url>\n    <loc>${loc}</loc>${hreflang}\n    <lastmod>${e.lastmod}</lastmod>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`;
}

export function GET(): Response {
  return new Response(buildEnSitemapXml(), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
