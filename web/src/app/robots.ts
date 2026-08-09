import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/**
 * robots.txt（SEO §索引边界）。
 *
 * 关键取舍：需要防索引的私密页（/dashboard /editor /settings /r）**不**在
 * 这里 disallow——disallow 会阻止爬虫抓取，爬虫读不到页面上的 `noindex`
 * 指令，反而可能「只索引 URL、不索引内容」造成更糟的结果。正确做法是
 * 允许抓取 + 页面级 `robots: { index: false }`（见各私密页 metadata）。
 *
 * 因此这里只声明 sitemap，不拿 robots.txt 当隐私保护手段。
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
