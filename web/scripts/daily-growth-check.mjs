#!/usr/bin/env node

/**
 * Easy Resume 每日 SEO / GEO / 漏斗数据自动采集脚本（零成本、只读、带审计头不污染统计）。
 *
 * 用法：
 *   node web/scripts/daily-growth-check.mjs
 *   node web/scripts/daily-growth-check.mjs --base-url https://resume.esaylab.com
 */

const DEFAULT_BASE_URL = "https://resume.esaylab.com";
const DEFAULT_GLOBAL_URL = "https://en.esaylab.com";
const AUDIT_HEADERS = {
  "user-agent": "EasyResumeDailyGrowthCheck/1.0 (+https://resume.esaylab.com)",
  "X-Easy-Resume-Audit": "1",
};

const CORE_ROUTES = [
  "/",
  "/tools",
  "/tools/resume-score",
  "/tools/ats-pdf-checker",
  "/tools/jd-keyword-match",
  "/tools/resume-photo",
  "/tools/word-resume",
  "/compare/free-resume-builders",
  "/resume-examples",
  "/guides",
];

function parseBaseUrl(argv) {
  let raw = process.env.SEO_AUDIT_BASE_URL?.trim() || DEFAULT_BASE_URL;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--base-url" && argv[i + 1]) {
      raw = argv[i + 1];
      i += 1;
    } else if (argv[i].startsWith("--base-url=")) {
      raw = argv[i].slice("--base-url=".length);
    }
  }
  return new URL(raw).origin;
}

async function fetchTimed(url) {
  const started = performance.now();
  try {
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(15_000),
      headers: AUDIT_HEADERS,
    });
    const text = await res.text();
    return {
      ok: res.ok,
      status: res.status,
      elapsedMs: Math.round(performance.now() - started),
      bytes: Buffer.byteLength(text, "utf8"),
      text,
      location: res.headers.get("location"),
      server: res.headers.get("server"),
      originCache: res.headers.get("x-origin-cache"),
      contentEncoding: res.headers.get("content-encoding"),
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      elapsedMs: Math.round(performance.now() - started),
      bytes: 0,
      text: "",
      location: null,
      server: null,
      originCache: null,
      contentEncoding: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

function safeJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function main() {
  const origin = parseBaseUrl(process.argv.slice(2));
  const [healthRes, releaseRes, eventsRes, sitemapRes, robotsRes, llmsRes, llmsFullRes] =
    await Promise.all([
      fetchTimed(`${origin}/api/health`),
      fetchTimed(`${origin}/release.json`),
      fetchTimed(`${origin}/api/events?days=30`),
      fetchTimed(`${origin}/sitemap.xml`),
      fetchTimed(`${origin}/robots.txt`),
      fetchTimed(`${origin}/llms.txt`),
      fetchTimed(`${origin}/llms-full.txt`),
    ]);

  // 顺序巡检核心公开路由：复用 keep-alive 连接，避免 10 路同时建连造成跨境链路排队失真。
  const routeChecks = [];
  for (const path of CORE_ROUTES) {
    const r = await fetchTimed(`${origin}${path}`);
    routeChecks.push({
      path,
      status: r.status,
      elapsedMs: r.elapsedMs,
      bytes: r.bytes,
      originCache: r.originCache,
      contentEncoding: r.contentEncoding,
      location: r.location,
      error: r.error ?? null,
    });
  }

  const sitemapUrls = [...sitemapRes.text.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => m[1]);
  const eventsJson = safeJson(eventsRes.text);
  const byDay = Array.isArray(eventsJson?.byDay) ? eventsJson.byDay : [];
  const totals = eventsJson?.totals ?? {};

  const sourceKeys = [
    "src_baidu",
    "src_bing",
    "src_google",
    "src_ai_search",
    "src_xhs",
    "src_zhihu",
    "src_bilibili",
    "src_community",
    "src_github",
    "src_reddit",
    "src_hackernews",
    "src_producthunt",
  ];
  const toolKeys = [
    "workspace_entered",
    "tool_score_checked",
    "tool_card_downloaded",
    "tool_ats_checked",
    "tool_jd_matched",
    "tool_photo_exported",
    "en_builder_exported",
    "mobile_send_to_pc",
  ];
  const coreKeys = [
    "resume_created",
    "resume_imported",
    "checkup_viewed",
    "screening_run",
    "screening_preview",
    "share_created",
    "export_pdf",
    "export_docx",
    "export_json",
    "export_md",
    "returning_day_active",
  ];

  const pick = (obj, keys) =>
    Object.fromEntries(keys.map((k) => [k, Number(obj?.[k] ?? 0)]));

  const [enHomeRes, enSitemapRes, enRobotsRes, enLlmsRes] = await Promise.all([
    fetchTimed(`${DEFAULT_GLOBAL_URL}/`),
    fetchTimed(`${DEFAULT_GLOBAL_URL}/sitemap.xml`),
    fetchTimed(`${DEFAULT_GLOBAL_URL}/robots.txt`),
    fetchTimed(`${DEFAULT_GLOBAL_URL}/llms.txt`),
  ]);
  const enSitemapUrls = [...enSitemapRes.text.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => m[1]);

  const report = {
    checkedAt: new Date().toISOString(),
    origin,
    globalSite: {
      origin: DEFAULT_GLOBAL_URL,
      homeStatus: enHomeRes.status,
      homeElapsedMs: enHomeRes.elapsedMs,
      server: enHomeRes.server,
      robotsStatus: enRobotsRes.status,
      sitemapStatus: enSitemapRes.status,
      sitemapUrlCount: enSitemapUrls.length,
      llmsTxtStatus: enLlmsRes.status,
      llmsTxtBytes: enLlmsRes.bytes,
    },
    release: safeJson(releaseRes.text),
    health: {
      status: healthRes.status,
      elapsedMs: healthRes.elapsedMs,
      server: healthRes.server,
      body: safeJson(healthRes.text),
    },
    seoGeo: {
      robotsStatus: robotsRes.status,
      sitemapStatus: sitemapRes.status,
      sitemapUrlCount: sitemapUrls.length,
      llmsTxtStatus: llmsRes.status,
      llmsTxtBytes: llmsRes.bytes,
      llmsFullTxtStatus: llmsFullRes.status,
      llmsFullTxtBytes: llmsFullRes.bytes,
    },
    routeChecks,
    events30d: {
      status: eventsRes.status,
      totalCount: Number(eventsJson?.totalCount ?? 0),
      supportedEventCount: Array.isArray(eventsJson?.events) ? eventsJson.events.length : 0,
      sourcesTotal: pick(totals, sourceKeys),
      toolsAndFunnelTotal: pick(totals, toolKeys),
      workspaceCoreTotal: pick(totals, coreKeys),
      recentDays: byDay.slice(0, 7),
    },
  };

  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
