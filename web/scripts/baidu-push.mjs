#!/usr/bin/env node
/**
 * 百度搜索资源平台 · 主动推送（普通收录）脚手架
 *
 * 安全现状：百度官方普通收录 API 目前只公布 HTTP 地址，且 token 位于 query。
 * 本脚本因此只保留 URL 清单验证，不发送 token 或推送请求。
 *
 * 用法：
 *   node scripts/baidu-push.mjs              # 安全阻止不加密的 token 传输
 *   node scripts/baidu-push.mjs --dry-run    # 只列出将推送的 URL，不发请求
 *   node scripts/baidu-push.mjs --sitemap ./sitemap.xml   # 用本地/自定义 sitemap
 *
 * 环境变量：
 *   BAIDU_ZZ_SITE    清单校验的 site 参数（可选，默认 https://resume.esaylab.com，
 *                    必须与 token 绑定的站点一致，且与 sitemap URL 同源）
 *
 * URL 清单来源（与 sitemap.ts 同一份 SSOT 的产物）：
 *   默认抓取线上 sitemap.xml（它由 src/app/sitemap.ts 生成，只含公开获客页，
 *   私密页 /dashboard /editor /settings /r 本来就不在 sitemap 里，不会误推）。
 *   离线/未部署时可用 --sitemap 指向本地文件，例如构建产物
 *   .next/server/app/sitemap.xml.body。
 *
 * 前置条件（百度侧硬性要求，缺了推送只会报错）：
 *   1. 域名已完成 ICP 备案（百度对未备案站点基本不给收录/配额）；
 *   2. 站点能在国内正常访问（data.zz.baidu.com 与站点均需国内可达）；
 *   3. 已在百度搜索资源平台（ziyuan.baidu.com）添加并验证站点所有权
 *      （HTML 标签验证对应根 layout 的 BAIDU_SITE_VERIFICATION 占位）；
 *   4. 拿到的 token 与 --site 的域名对应（换域名要重新验证、换 token）。
 *
 * 不实现官方 HTTP 推送接口；避免网络路径上的 token 泄露。
 */

const DEFAULT_SITE = "https://resume.esaylab.com";

/** @returns {{dryRun: boolean, sitemapSource: string, help: boolean}} */
function parseArgs(argv) {
  const args = { dryRun: false, sitemapSource: "", help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--dry-run") args.dryRun = true;
    else if (a === "--help" || a === "-h") args.help = true;
    else if (a === "--sitemap") {
      args.sitemapSource = argv[i + 1] ?? "";
      i += 1;
    } else if (a.startsWith("--sitemap=")) {
      args.sitemapSource = a.slice("--sitemap=".length);
    } else {
      console.error(`未知参数: ${a}（支持 --dry-run / --sitemap <path|url>）`);
      process.exit(2);
    }
  }
  return args;
}

/**
 * 取 URL 清单：默认拉线上 sitemap.xml；--sitemap 可指向本地文件或任意 URL。
 * @param {string} source 空串表示默认线上 sitemap
 * @returns {Promise<string[]>}
 */
async function loadUrls(source) {
  const site = (process.env.BAIDU_ZZ_SITE ?? "").trim() || DEFAULT_SITE;
  const src = source || `${site}/sitemap.xml`;
  let xml;
  if (/^https?:\/\//i.test(src)) {
    const res = await fetch(src, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) {
      throw new Error(`拉取 sitemap 失败：${src} → HTTP ${res.status}`);
    }
    xml = await res.text();
  } else {
    const { readFile } = await import("node:fs/promises");
    xml = await readFile(src, "utf8");
  }
  // Next 生成的 sitemap 结构稳定（见 .next/server/app/sitemap.xml.body），
  // 直接取 <loc> 文本即可，不引 XML 解析依赖。
  const urls = [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => m[1]);
  if (urls.length === 0) {
    throw new Error(`sitemap 中没有解析到任何 <loc>：${src}`);
  }
  return urls;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log("用法: node scripts/baidu-push.mjs [--dry-run] [--sitemap <path|url>]");
    console.log("环境变量: BAIDU_ZZ_SITE（可选，仅用于校验 URL 同源）");
    return 0;
  }

  const site = (process.env.BAIDU_ZZ_SITE ?? "").trim() || DEFAULT_SITE;
  const urls = await loadUrls(args.sitemapSource);
  console.log(`待推送 URL 共 ${urls.length} 条（site=${site}）：`);
  for (const u of urls) console.log(`  ${u}`);

  if (args.dryRun) {
    console.log("\n--dry-run：未发送任何请求。");
    return 0;
  }

  // 防呆：site 与 URL 不同源时百度会整批拒绝，提前拦住。
  const origin = new URL(site).origin;
  const foreign = urls.filter((u) => !u.startsWith(origin));
  if (foreign.length > 0) {
    console.error(`有 ${foreign.length} 条 URL 不属于 site=${origin}，百度会拒绝，已中止：`);
    for (const u of foreign.slice(0, 5)) console.error(`  ${u}`);
    return 1;
  }

  console.error("\n已安全中止：百度官方普通收录 API 当前只公布 HTTP token 接口。");
  console.error("为避免明文泄露站点凭证，本仓库不自动调用该接口；请使用站长平台的网页提交能力。");
  return 1;
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error("baidu-push 运行失败：", err instanceof Error ? err.message : err);
    process.exit(1);
  },
);
