#!/usr/bin/env node

const DEFAULT_BASE_URL = "https://resume.esaylab.com";
const MIN_PUBLIC_URLS = 29;

function parseArgs(argv) {
  const args = {
    baseUrl: process.env.SEO_AUDIT_BASE_URL?.trim() || DEFAULT_BASE_URL,
    requireBaiduVerification: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--base-url") {
      args.baseUrl = argv[i + 1] ?? "";
      i += 1;
    } else if (arg.startsWith("--base-url=")) {
      args.baseUrl = arg.slice("--base-url=".length);
    } else if (arg === "--require-baidu-verification") {
      args.requireBaiduVerification = true;
    } else if (arg === "--help" || arg === "-h") {
      console.log("用法: pnpm seo:audit [--base-url <origin>] [--require-baidu-verification]");
      process.exit(0);
    } else {
      throw new Error(`未知参数: ${arg}`);
    }
  }

  const base = new URL(args.baseUrl);
  if (!/^https?:$/.test(base.protocol)) throw new Error("--base-url 只支持 HTTP(S)");
  base.pathname = "/";
  base.search = "";
  base.hash = "";
  args.baseUrl = base.origin;
  return args;
}

const results = [];

function record(level, name, detail) {
  results.push({ level, name, detail });
}

function verify(condition, name, detail) {
  record(condition ? "PASS" : "FAIL", name, detail);
}

function warn(condition, name, detail) {
  record(condition ? "PASS" : "WARN", name, detail);
}

async function timedFetch(url, init = {}) {
  const startedAt = performance.now();
  const response = await fetch(url, {
    redirect: "manual",
    signal: AbortSignal.timeout(20_000),
    headers: {
      "user-agent": "EasyResumeSEOAudit/1.0 (+https://resume.esaylab.com)",
      ...init.headers,
    },
    ...init,
  });
  return { response, elapsedMs: Math.round(performance.now() - startedAt) };
}

function htmlAttribute(tag, name) {
  const match = tag.match(new RegExp(`\\b${name}=["']([^"']*)["']`, "i"));
  return match?.[1] ?? null;
}

function metaContent(html, name) {
  const tags = html.match(/<meta\b[^>]*>/gi) ?? [];
  const tag = tags.find((candidate) => htmlAttribute(candidate, "name")?.toLowerCase() === name.toLowerCase());
  return tag ? htmlAttribute(tag, "content") : null;
}

function linkHref(html, rel) {
  const tags = html.match(/<link\b[^>]*>/gi) ?? [];
  const tag = tags.find((candidate) => htmlAttribute(candidate, "rel")?.toLowerCase() === rel.toLowerCase());
  return tag ? htmlAttribute(tag, "href") : null;
}

function xmlValues(xml, tagName) {
  const expression = new RegExp(`<${tagName}>\\s*([^<]+?)\\s*</${tagName}>`, "g");
  return [...xml.matchAll(expression)].map((match) => match[1].replaceAll("&amp;", "&"));
}

async function mapWithConcurrency(items, limit, mapper) {
  const output = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      output[index] = await mapper(items[index], index);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return output;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const base = new URL(args.baseUrl);

  const homeResult = await timedFetch(`${base.origin}/`);
  const homeHtml = await homeResult.response.text();
  verify(homeResult.response.status === 200, "HTTPS 首页", `HTTP ${homeResult.response.status}, ${homeResult.elapsedMs}ms`);
  verify(!homeResult.response.headers.get("location"), "首页无多余跳转", homeResult.response.headers.get("location") ?? "规范 URL 直接返回");
  const homeCanonical = linkHref(homeHtml, "canonical");
  verify(
    homeCanonical === base.origin || homeCanonical === `${base.origin}/`,
    "canonical",
    homeCanonical ?? "缺失",
  );
  verify(homeHtml.includes("免费在线简历制作"), "初始 HTML 正文", `${Buffer.byteLength(homeHtml, "utf8")} bytes，包含首页主文案`);
  verify(homeHtml.includes('type="application/ld+json"'), "JSON-LD", "初始 HTML 内存在结构化数据");
    verify(homeHtml.includes('data-analytics-policy="public-production-only"'), "公开页统计边界", "存在仅正式生产域名启用的客户端统计入口；实际请求由浏览器验收");
  verify(homeHtml.includes("https://summer2077.com/projects/easy-resume/"), "项目来源链接", "首页提供自然的项目故事与作者链接");

  const baiduVerification = metaContent(homeHtml, "baidu-site-verification");
  if (args.requireBaiduVerification) {
    verify(Boolean(baiduVerification), "百度站点验证", baiduVerification ?? "缺少验证 meta");
  } else {
    warn(Boolean(baiduVerification), "百度站点验证", baiduVerification ?? "未配置；需在站长平台取得真实验证码后启用");
  }

  if (base.protocol === "https:" && !/^(localhost|127\.0\.0\.1)$/.test(base.hostname)) {
    const httpUrl = new URL(base);
    httpUrl.protocol = "http:";
    const redirect = await timedFetch(httpUrl);
    const location = redirect.response.headers.get("location");
    verify(
      [301, 308].includes(redirect.response.status) && location === `${base.origin}/`,
      "HTTP → HTTPS",
      `HTTP ${redirect.response.status}, location=${location ?? "缺失"}`,
    );
  }

  const slashRedirect = await timedFetch(`${base.origin}/resume-builder/`);
  verify(
    [301, 308].includes(slashRedirect.response.status) && slashRedirect.response.headers.get("location") === "/resume-builder",
    "尾斜杠规范化",
    `HTTP ${slashRedirect.response.status}, location=${slashRedirect.response.headers.get("location") ?? "缺失"}`,
  );

  const robotsResult = await timedFetch(`${base.origin}/robots.txt`);
  const robots = await robotsResult.response.text();
  verify(robotsResult.response.status === 200, "robots.txt", `HTTP ${robotsResult.response.status}`);
  verify(robots.includes(`Sitemap: ${base.origin}/sitemap.xml`), "robots sitemap 声明", `指向 ${base.origin}/sitemap.xml`);

  const sitemapResult = await timedFetch(`${base.origin}/sitemap.xml`);
  const sitemapXml = await sitemapResult.response.text();
  const publicUrls = xmlValues(sitemapXml, "loc");
  const lastModifiedValues = xmlValues(sitemapXml, "lastmod");
  verify(sitemapResult.response.status === 200, "sitemap.xml", `HTTP ${sitemapResult.response.status}, ${sitemapResult.elapsedMs}ms`);
  verify(publicUrls.length >= MIN_PUBLIC_URLS, "公开 URL 数量", `${publicUrls.length} 条，最低要求 ${MIN_PUBLIC_URLS} 条`);
  verify(new Set(publicUrls).size === publicUrls.length, "sitemap 无重复 URL", `${publicUrls.length} 条 URL`);
  verify(publicUrls.every((url) => url.startsWith(`${base.origin}/`)), "sitemap 同源", `全部属于 ${base.origin}`);
  verify(
    publicUrls.every((url) => !/\/(dashboard|editor|settings|r)(\/|$)/.test(new URL(url).pathname)),
    "sitemap 排除私密路由",
    "dashboard/editor/settings/r 均未收录",
  );
  verify(
    lastModifiedValues.length === publicUrls.length && lastModifiedValues.every((value) => /^\d{4}-\d{2}-\d{2}$/.test(value)),
    "sitemap 真实日期格式",
    `${lastModifiedValues.length} 个 YYYY-MM-DD 日期；不再使用构建时间戳`,
  );

  const publicChecks = await mapWithConcurrency(publicUrls, 6, async (url) => {
    try {
      const { response } = await timedFetch(url);
      return { url, status: response.status, location: response.headers.get("location") };
    } catch (error) {
      return { url, status: 0, location: error instanceof Error ? error.message : String(error) };
    }
  });
  const brokenPublicUrls = publicChecks.filter((result) => result.status !== 200 || result.location);
  verify(
    brokenPublicUrls.length === 0,
    "公开 URL 可访问",
    brokenPublicUrls.length === 0 ? `${publicChecks.length} 条全部直接返回 200` : JSON.stringify(brokenPublicUrls.slice(0, 5)),
  );

  for (const path of ["/dashboard", "/settings"]) {
    const { response } = await timedFetch(`${base.origin}${path}`);
    const html = await response.text();
    const robotsMeta = metaContent(html, "robots") ?? "";
    verify(response.status === 200 && robotsMeta.includes("noindex"), `${path} noindex`, `HTTP ${response.status}, robots=${robotsMeta || "缺失"}`);
  }

  const privateShare = await timedFetch(`${base.origin}/r/seo-audit-invalid-code`);
  verify(privateShare.response.status === 404, "无效分享返回 404", `HTTP ${privateShare.response.status}`);
  verify(
    (privateShare.response.headers.get("cache-control") ?? "").includes("no-store"),
    "分享失败页不缓存",
    privateShare.response.headers.get("cache-control") ?? "缺失",
  );

  const healthResult = await timedFetch(`${base.origin}/api/health`);
  const health = await healthResult.response.json().catch(() => null);
  verify(
    healthResult.response.status === 200 && health?.status === "ok" && health?.shareStore === "ok",
    "生产健康标记",
    `HTTP ${healthResult.response.status}, status=${health?.status ?? "缺失"}, shareStore=${health?.shareStore ?? "缺失"}`,
  );

  for (const geoPath of ["/llms.txt", "/llms-full.txt"]) {
    const geoRes = await timedFetch(`${base.origin}${geoPath}`);
    const geoText = await geoRes.response.text();
    verify(
      geoRes.response.status === 200 && geoText.includes("Easy Resume"),
      `GEO ${geoPath}`,
      `HTTP ${geoRes.response.status}, ${Buffer.byteLength(geoText, "utf8")} bytes`,
    );
  }

  warn(
    homeResult.elapsedMs < 3_000,
    "单点响应时间（非国内 4G 验收）",
    `${homeResult.elapsedMs}ms；CDN 决策仍需国内三网多地域 p75 LCP/TTFB`,
  );

  for (const result of results) {
    console.log(`${result.level.padEnd(4)} ${result.name}: ${result.detail}`);
  }

  const failures = results.filter((result) => result.level === "FAIL");
  const warnings = results.filter((result) => result.level === "WARN");
  console.log(`\nSEO 巡检：${results.length - failures.length - warnings.length} 通过，${warnings.length} 警告，${failures.length} 失败。`);
  return failures.length === 0 ? 0 : 1;
}

main().then(
  (code) => process.exit(code),
  (error) => {
    console.error("SEO 巡检异常：", error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
