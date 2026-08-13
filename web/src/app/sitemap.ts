import type { MetadataRoute } from "next";
import {
  EXAMPLE_CONTENT_LAST_MODIFIED,
  PUBLIC_STATIC_ROUTES,
  SITE_URL,
  TEMPLATE_CONTENT_LAST_MODIFIED,
} from "@/lib/site";
import { TEMPLATE_DETAILS } from "@/lib/content/templates";
import { RESUME_EXAMPLES } from "@/lib/content/examples";

/**
 * sitemap.xml（SEO §robots 与 sitemap）。
 *
 * 只收录「公开获客页」：首页、各主题内容页、每套模板页、每个示例页、隐私页。
 * 私密路由（/dashboard /editor /settings /r）一律不收录——它们还应配合页面级
 * noindex（见各页 metadata），从索引层面彻底排除。
 *
 * lastModified 来自人工维护的实际内容更新时间，不使用构建期时间；否则每次发布都会
 * 向搜索引擎错误宣告全站内容已更新。
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const staticEntries: MetadataRoute.Sitemap = PUBLIC_STATIC_ROUTES.map((r) => ({
    url: `${SITE_URL}${r.path}`,
    lastModified: r.lastModified,
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));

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
    priority: 0.6,
  }));

  return [...staticEntries, ...templateEntries, ...exampleEntries];
}
