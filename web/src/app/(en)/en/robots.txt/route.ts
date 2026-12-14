import { GLOBAL_SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

export function GET(): Response {
  const body = `User-Agent: *
Allow: /
Disallow: /api/

User-Agent: Googlebot
User-Agent: Bingbot
User-Agent: GPTBot
User-Agent: OAI-SearchBot
User-Agent: PerplexityBot
User-Agent: ClaudeBot
User-Agent: Bytespider
Allow: /
Allow: /llms.txt
Allow: /llms-full.txt
Disallow: /api/

Host: ${GLOBAL_SITE_URL}
Sitemap: ${GLOBAL_SITE_URL}/sitemap.xml
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
