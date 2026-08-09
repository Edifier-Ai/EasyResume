import type { MetadataRoute } from "next";
import { SITE_URL, PUBLIC_STATIC_ROUTES } from "@/lib/site";
import { TEMPLATE_DETAILS } from "@/lib/content/templates";
import { RESUME_EXAMPLES } from "@/lib/content/examples";

/**
 * sitemap.xml（SEO §robots 与 sitemap）。
 *
 * 只收录「公开获客页」：首页、各主题内容页、每套模板页、每个示例页、隐私页。
 * 私密路由（/dashboard /editor /settings /r）一律不收录——它们还应配合页面级
 * noindex（见各页 metadata），从索引层面彻底排除。
 *
 * lastModified 用构建期时间即可：这些是相对静态的内容页，变更频率低。
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = PUBLIC_STATIC_ROUTES.map((r) => ({
    url: `${SITE_URL}${r.path}`,
    lastModified: now,
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));

  const templateEntries: MetadataRoute.Sitemap = TEMPLATE_DETAILS.map((t) => ({
    url: `${SITE_URL}/resume-templates/${t.id}`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  const exampleEntries: MetadataRoute.Sitemap = RESUME_EXAMPLES.map((e) => ({
    url: `${SITE_URL}/resume-examples/${e.slug}`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [...staticEntries, ...templateEntries, ...exampleEntries];
}
