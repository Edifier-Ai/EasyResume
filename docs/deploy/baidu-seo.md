# 百度 SEO：站点验证与安全提交

状态：站点验证占位、稳定 sitemap 与生产巡检已就绪；自动 API 推送被安全禁用。

## 站点验证

在[百度搜索资源平台](https://ziyuan.baidu.com)添加 `https://resume.esaylab.com`，选择 HTML
标签验证，并把平台给出的真实 content 值设置为：

```ini
Environment=BAIDU_SITE_VERIFICATION=codeva-QPzJuQUvvE
```

执行 `systemctl daemon-reload` 并重启服务后，在页面源码确认验证 meta 存在。验证值不是推送
凭证，但仍应通过服务器环境配置，不要硬编码到开发分支。

ICP备案与站点所有权验证是两件事。未备案站点的 sitemap/API 配额可能更低；如需中国内地
CDN，则必须先完成备案。是否验证成功只以搜索资源平台后台为准，不能从 HTTP 200 推断。

## URL 清单校验

仓库脚本只读取 sitemap、打印公开 URL 并校验同源，不会读取或发送推送 token：

```bash
cd web
pnpm baidu:push:dry

# 离线校验构建产物
node scripts/baidu-push.mjs --dry-run --sitemap .next/server/app/sitemap.xml.body
```

清单来自 `src/app/sitemap.ts`，只含公开获客页；`/dashboard`、`/editor`、`/settings` 和
`/r/*` 不会进入清单。

## 生产 SEO 巡检

每次发布后和每周例行运行：

```bash
cd web
pnpm seo:audit

# 站长验证启用后，把验证 meta 也升级为硬门禁
pnpm seo:audit --require-baidu-verification
```

巡检覆盖 HTTPS、规范重定向、canonical、初始 HTML、JSON-LD、百度统计加载器、robots、
sitemap、34 个公开 URL、私密页 noindex、分享失败页缓存和 `/api/health`。脚本显示的单点耗时
不是国内 4G 验收；CDN 决策仍需国内三网多地域数据。

## 为什么禁用自动推送

百度当前公开文档给出的普通收录 API 使用 HTTP，且把站点 token 放在查询串中。HTTP 无法保护
网络链路中的 token；查询串还容易进入代理和调试日志。因此：

- `pnpm baidu:push` 会列出 URL 后以非零退出并明确说明安全原因；
- 仓库不读取 `BAIDU_ZZ_TOKEN`，也不会调用 `data.zz.baidu.com`；
- 不要用 curl、cron 或服务器脚本绕过这一保护。

需要提交时，优先使用搜索资源平台的已登录网页能力和 sitemap 提交。只有在百度提供并正式
记录 HTTPS API 后，才可恢复自动化；恢复前要验证 TLS、重定向、日志脱敏和 token 生命周期。

## CDN 决策门槛

不要把“已接 CDN”当成结果。先在移动网络冷缓存下采集华北/华东/华南、移动/联通/电信的
p75 TTFB 与 LCP；只有源站距离或静态资源传输确实是主要瓶颈时才接入。中国内地节点需先完成
ICP备案。缓存策略至少满足：

- 长缓存 `/_next/static/*`、字体、图标和公开静态资源；
- 公开内容页可缓存，但发布时要有可验证的刷新/版本策略；
- 永不缓存 `/api/*` 与 `/r/*`，并默认绕过 `/dashboard`、`/editor`、`/settings`；
- 保留 HTTP → HTTPS 与尾斜杠规范化，不制造跳转链。

## 站外内容边界

- 可以从个人作品集自然链接到产品，并在产品中如实提供项目与作者来源；
- 不制造“AI 简历工具哪个好”之类的百度知道问题，不按周铺软广；
- 文库/经验只发布独立有用、原创且可验证的教程，不复制站内正文；
- 没有真实样本、指标定义和计算过程时，不发布“通过率提升 23%”等数字；
- 没有独立媒体或第三方可靠来源前，不创建百科词条。

## 周监测与月复盘

周监测记录搜索资源平台的索引量、抓取异常、查询词、展现、点击、CTR 和落地页；百度统计记录
访问与产品入口转化。月复盘只在数据量足够时调整 title/正文和内链，不因短期名次波动频繁改词，
也不批量生成近义页面。

## 与站内统计的边界

仅在正式生产域名的白名单公开内容页加载站点 ID `18a36571df3afce699ade1dab6d3b8c1`。
统计由客户端在环境检查通过后启动，不要求初始 HTML 带 hm.js。自动 PV 和点击采集关闭，
通过 `_trackPageview` 主动上报公开 pathname。隐私检查、编辑器、列表、设置与分享页不加载，
跨根文档导航完整卸载旧统计环境。本地开发、自动化、DNT 与带查询/片段访问不参与统计。
公开页同源计数只写固定分类、时间、状态、耗时的日志，最多保留 14 天。
实际请求边界由浏览器 E2E 验证；HTML 巡检只检查公开统计入口。新基线与历史污染说明见
[统计基线](analytics-baseline-2026-11-13.md)。

官方接口依据：[关闭自动 PV](https://tongji.baidu.com/web/help/article?id=235&type=0)、
[关闭自动点击采集](https://tongji.baidu.com/holmes/Analytics/技术接入指南/JS%20API/JS%20API%20使用手册)。
