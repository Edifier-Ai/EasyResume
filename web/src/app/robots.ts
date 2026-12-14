import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/**
 * robots.txt（SEO & GEO 抓取策略）。
 *
 * - 显式欢迎主流搜索引擎爬虫与 AI 搜索/答案引擎爬虫抓取公开内容页、/llms.txt 与 /llms-full.txt；
 * - 仅 disallow 动态 /api/ 端点以节省抓取配额；
 * - 私密 HTML 页（/dashboard /editor /settings /r）保持可抓取以让爬虫读取页面级 noindex 指令，
 *   防止“禁止抓取却仅索引 URL”。
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: "/api/",
      },
      {
        userAgent: [
          "Baiduspider",
          "Bingbot",
          "Googlebot",
          "Bytespider",
          "GPTBot",
          "OAI-SearchBot",
          "PerplexityBot",
          "ClaudeBot",
        ],
        allow: ["/", "/llms.txt", "/llms-full.txt"],
        disallow: "/api/",
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
