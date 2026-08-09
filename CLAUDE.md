# Easy Resume · 项目规则

Local First 的 AI 简历陪练：自研编辑器 MVP + 简历体检 + 5 位「大厂 HR」六秒首筛。里程碑 M1 / v0.1.0。需求见 `docs/PRD-M1.md`，总览见 `README.md`。

## 怎么跑

```bash
cd web && pnpm install && pnpm dev   # http://localhost:3000
```

或在 Claude Code 里用 preview 启动 `web`（已配置 `.claude/launch.json`）。构建：`cd web && pnpm build`。

## 技术栈

Next.js 16（App Router / Turbopack）· Tiptap v3 · Zustand + idb-keyval（IndexedDB）· Tailwind v4 + shadcn/ui · @react-pdf/renderer（bundled Noto Sans SC）· @dnd-kit · Motion。后端：开发用 `web/src/app/api/*` route handlers，生产对应 Cloudflare Workers + KV。

## 目录与约定

- `web/src/app`：路由（`/` 首页、`/dashboard` 简历列表、`/editor/[id]`、`/r/[code]` 分享页、`/privacy`、`/settings`、`/api/*`）。
- `web/src/components`：`editor/`、`preview/`、`checkup/`、`screening/`、`home/`、`settings/`、`privacy/`、`ui/`(shadcn)。
- `web/src/lib`：`types/schema/store/db`（数据与持久层）、`checkup/`（本地规则引擎，权重外置 `config.json`）、`llm/`（代理+BYOK+演示兜底）、`agents/`（5 人格 JSON）、`share.ts`、`privacy.ts`。
- **数据只存浏览器 IndexedDB**；服务端零持久化（分享快照除外，30 天 TTL）。
- HR 一律用黑话代称（宇宙厂/企鹅厂/福报厂/外企/体制内），不出现真实公司名/logo。
- **参考不 Fork**：默认不读、不复制 Magic Resume 任何代码与资源（合规基线见 `docs/PRD-M1.md` §3.2）；仅当用户逐次会话明确授权时，可对照其开源仓库提取字段/功能清单做对齐，实现一律自研代码。

## 写 Next 代码前必读

本仓库 Next.js 为 16.x，有 breaking changes（async `params`/`searchParams`、`middleware→proxy` 等）。先读 `web/AGENTS.md` 指向的 `node_modules/next/dist/docs/`。Tiptap 为 v3（`setContent` 用 options、`immediatelyRender:false`）。

## 当前状态与下一步

M1 五大 Epic 已实现并经浏览器逐页验证；编辑器字段/可编辑项于 2026-08-08 全量对齐 Magic Resume（magicv.art，经用户授权对照其开源仓库字段清单，仅参考不复制代码）：基础字段管理（排序/显隐/删除/图标）、自定义字段、头像设置与布局三选、GitHub 贡献图、教育 专业/学历/GPA、项目 链接/显示文字、条目与分区显隐、自我评价/证书作品模块、排版（模块标题/条目标题字号、模块/段落间距 px）、模式（图标模式/副标题居中/长标题模式/自动一页纸）、富文本（下划线/字色/背景色/四对齐）；旧数据自动迁移。模板库已扩至 **12 套**（types.ts `TemplateId` / TemplateGallery / ResumePreview / pdf.tsx 逐套对齐，全部跟随 accentColor，ATS 检查对双栏类模板警示）。编辑器为**三栏布局**：左模块导航+设计、中选中模块编辑、右体检+预览，分栏竖条可拖宽（`sidePanelW`/`centerPanelW` 持久化 localStorage `er:editor-panels`）；移动端保留三页签。

**SEO/GEO（2026-08-09 完成，浏览器逐页验证）**：基座 `lib/site.ts`（域名/品牌口径 SSOT，`NEXT_PUBLIC_SITE_URL` 可覆盖，回落正式域名 `https://resume.easylab.com`，VPS 部署）+ `lib/seo.ts`（`seoPage()` 统一公开页 metadata、`noindexPage()`）。`app/robots.ts`（允许抓取+声明 sitemap/host，**不**用 disallow 当隐私手段）、`app/sitemap.ts`（仅收录公开页：12 静态 + 12 模板 + 5 示例 = 29 条）、`app/opengraph-image.tsx`（ImageResponse 1200×630，bundled NotoSansSC 渲染中文）。索引边界：`/dashboard` `/settings` `/editor/[id]`（经 `editor/[id]/layout.tsx`）`/r/[code]` 均 `robots:{index:false}`；分享页 `generateMetadata` 动态无 PII 标题（`X/Y 个视角通过`）+ 过期 `unavailable_after`。Canonical 经 `metadataBase` 归一（HTTPS/resume.easylab.com/无尾斜杠）。品牌口径固定 `Easy Resume · AI简历大师` / 品类「Local First AI 简历陪练」/ 功能「5种招聘视角的 AI 模拟首筛」；首页 H1 落「免费在线简历制作」，「与大厂HR共创/真实训练」降级为「模拟招聘视角」，「数十种模板」统一 12 套。隐私页拆分为静态隐私政策（H1/数据流向/服务商/期限/更新时间）+ 嵌入式检查器（`PrivacyClient embedded`）。性能：Hero/Faq 拆 Server Component + 客户端岛（`HeroIsland`/`FaqList`），文案 SSR。P1 内容页矩阵：`/resume-builder` `/ai-resume-review` `/ats-resume-check` `/resume-templates`(+`[slug]`×12 SSG) `/resume-examples`(+`[role]`×5 SSG) `/guides`×3 `/methodology`×2，共享组件 `components/content/ContentPage.tsx`，数据 `lib/content/templates.ts`+`examples.ts`，均含 Byline（作者/更新时间/测试方法）。部署：自建 VPS + systemd（Next standalone，`server.js` 端口 3010）+ Nginx 反代 `resume.easylab.com`；下一步：配置真实 LLM Key 跑真实首筛；Nginx 补 HTTPS 回源（`lib/site.ts` 规范为 HTTPS，当前 nginx 仅 80）；上线后 Lighthouse/CrUX 复核性能；PII 脱敏管道（M1.5）。
