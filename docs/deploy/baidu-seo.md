# 百度 SEO：站点验证与安全提交

状态：站点验证占位与 sitemap 已就绪；自动 API 推送被安全禁用。

## 站点验证

完成 ICP 备案后，在[百度搜索资源平台](https://ziyuan.baidu.com)添加
`https://resume.esaylab.com`，选择 HTML 标签验证，并把平台给出的 content 值设置为：

```ini
Environment=BAIDU_SITE_VERIFICATION=codeva-xxxxxxxxxxxxxxxx
```

执行 `systemctl daemon-reload` 并重启服务后，在页面源码确认验证 meta 存在。验证值不是推送
凭证，但仍应通过服务器环境配置，不要硬编码到开发分支。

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

## 为什么禁用自动推送

百度当前公开文档给出的普通收录 API 使用 HTTP，且把站点 token 放在查询串中。HTTP 无法保护
网络链路中的 token；查询串还容易进入代理和调试日志。因此：

- `pnpm baidu:push` 会列出 URL 后以非零退出并明确说明安全原因；
- 仓库不读取 `BAIDU_ZZ_TOKEN`，也不会调用 `data.zz.baidu.com`；
- 不要用 curl、cron 或服务器脚本绕过这一保护。

需要提交时，优先使用搜索资源平台的已登录网页能力和 sitemap 提交。只有在百度提供并正式
记录 HTTPS API 后，才可恢复自动化；恢复前要验证 TLS、重定向、日志脱敏和 token 生命周期。

## 与站内统计的边界

页面加载站点 ID `18a36571df3afce699ade1dab6d3b8c1` 对应的百度统计脚本，用于访问趋势
分析；隐私页必须如实披露其第三方请求。公开营销/内容页同时发送固定分类、无简历正文、无
凭证的同源 `/api/page-view/*` 请求，可按 Nginx access log 聚合计数；私密应用页和分享页仅
被排除在该同源计数之外。生产日志按部署手册最多保留 14 天。
