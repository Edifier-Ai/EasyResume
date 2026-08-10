#!/usr/bin/env node
/**
 * 百度搜索资源平台 · 主动推送（普通收录）脚手架
 *
 * 现状：**默认未启用**。等域名完成 ICP 备案、在百度站长平台验证站点并拿到
 * 推送 token 后，把 token 配进环境变量 BAIDU_ZZ_TOKEN 即可用（见
 * docs/deploy/baidu-seo.md）。代码里不写死任何密钥。
 *
 * 用法：
 *   node scripts/baidu-push.mjs              # 实际推送（需要 BAIDU_ZZ_TOKEN）
 *   node scripts/baidu-push.mjs --dry-run    # 只列出将推送的 URL，不发请求
 *   node scripts/baidu-push.mjs --sitemap ./sitemap.xml   # 用本地/自定义 sitemap
 *
 * 环境变量：
 *   BAIDU_ZZ_TOKEN   百度站长平台「普通收录-主动推送」的 token（必填，未启用时留空）
 *   BAIDU_ZZ_SITE    推送接口的 site 参数（可选，默认 https://resume.esaylab.com，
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
 * 接口：POST http://data.zz.baidu.com/urls?site=SITE&token=TOKEN
 *   body 为纯文本、每行一个 URL；返回 JSON：{"success":N,"remain":M}
 *   或 {"error":code,"message":"..."}。配额为天级，remain 为当日剩余条数。
 */

const DEFAULT_SITE = "https://resume.esaylab.com";
const PUSH_API = "http://data.zz.baidu.com/urls";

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

/** 主动推送：body 每行一个 URL，打印回执。 */
async function push(urls, site, token) {
  const endpoint = `${PUSH_API}?site=${encodeURIComponent(site)}&token=${encodeURIComponent(token)}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "text/plain; charset=utf-8" },
    body: urls.join("\n"),
    signal: AbortSignal.timeout(30_000),
  });
  const text = await res.text();
  let receipt;
  try {
    receipt = JSON.parse(text);
  } catch {
    receipt = { raw: text };
  }
  if (typeof receipt.success === "number") {
    console.log(`推送成功：${receipt.success} 条，当日剩余配额 remain=${receipt.remain}`);
    return 0;
  }
  console.error(`推送失败（HTTP ${res.status}）：`, receipt);
  console.error("常见原因：token 与 site 不匹配 / 站点未验证 / 域名未备案 / 当天配额已用完。");
  return 1;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log("用法: node scripts/baidu-push.mjs [--dry-run] [--sitemap <path|url>]");
    console.log("环境变量: BAIDU_ZZ_TOKEN（必填，未启用留空） BAIDU_ZZ_SITE（可选）");
    return 0;
  }

  const site = (process.env.BAIDU_ZZ_SITE ?? "").trim() || DEFAULT_SITE;
  const token = (process.env.BAIDU_ZZ_TOKEN ?? "").trim();

  const urls = await loadUrls(args.sitemapSource);
  console.log(`待推送 URL 共 ${urls.length} 条（site=${site}）：`);
  for (const u of urls) console.log(`  ${u}`);

  if (args.dryRun) {
    console.log("\n--dry-run：未发送任何请求。");
    return 0;
  }

  if (!token) {
    // 脚手架默认不启用：缺 token 时提示并正常退出，不当错误处理。
    console.log("\n未配置 BAIDU_ZZ_TOKEN，跳过推送（功能默认未启用）。");
    console.log("备案 + 站长平台验证通过后，按 docs/deploy/baidu-seo.md 配置 token 再运行。");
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

  return push(urls, site, token);
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error("baidu-push 运行失败：", err instanceof Error ? err.message : err);
    process.exit(1);
  },
);
