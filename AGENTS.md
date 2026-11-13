# Easy Resume · 项目规则

Local First 的 AI 简历陪练：自研编辑器、简历体检、5 种招聘视角首筛，以及配置真实模型后可用的深度体检、对话改写、JD 语义分析和 HR 二/三轮追问。需求基线见 `docs/PRD-M1.md`，用户与架构总览见 `README.md`。

## 怎么跑

```bash
cd web && pnpm install && pnpm dev   # http://localhost:3000
```

预览配置见 `.claude/launch.json`。门禁：`cd web && pnpm lint && pnpm exec tsc --noEmit && CI=true pnpm build`。

## 技术栈与生产形态

Next.js 16 App Router / Turbopack · React 19 · Tiptap v3 · Zustand + idb-keyval（IndexedDB）· Tailwind v4 + shadcn/ui · @react-pdf/renderer（bundled Noto Sans/Serif SC）· pdfjs + Tesseract OCR · @dnd-kit · Motion。

生产为自建 VPS：Next standalone `server.js` 由 systemd 守护，监听 `127.0.0.1:3010`，Nginx 终止 TLS 并反代 `https://resume.esaylab.com`。分享快照使用 `node:sqlite`，`SHARE_DB_PATH` 必须位于 release 目录外；发布与回滚见 `docs/deploy/README.md`。禁止在低内存 VPS 上运行 Next 构建，必须本地构建 standalone 后上传。

## 目录与约定

- `web/src/app`：产品路由、SEO 内容页及 `api/{llm,share,health,page-view}` Route Handlers；`api/screening` 是已关闭的旧付费代理，固定返回 410，不要恢复。
- `web/src/components`：编辑器、预览、体检/AI 陪练、首筛、首页、设置、隐私和 UI 组件。
- `web/src/lib`：schema/store/db、checkup、llm、5 个 HR 人格、PDF/OCR、分享与隐私审计。
- 简历、首筛历史、设置和 API Key 只存浏览器 IndexedDB/localStorage；服务端仅持久化用户主动生成的脱敏分享快照（30 天 TTL）。
- 无 Key 时保留确定性演示或“能力预览”，不得把预览写成真实模型结果。预设 BYOK 模型经 `/api/llm` 无状态转发；自定义 OpenAI 兼容接口由浏览器直连。两种通道都需在隐私检查器中如实标明。
- HR 一律用宇宙厂/企鹅厂/福报厂/外企/体制内等黑话代称，不出现真实公司名或 logo。
- **参考不 Fork**：默认不读、不复制 Magic Resume 代码与资源；仅在用户逐次会话明确授权时，可提取字段/功能清单做对齐，实现必须自研。合规基线见 `docs/PRD-M1.md` §3.2。
- 修改前先检查 `git status`/diff，保留并隔离用户已有改动。

## 写 Next 代码前必读

本仓库使用 Next.js 16.x。写代码前先读 `web/AGENTS.md` 指向的 `web/node_modules/next/dist/docs/` 相关章节；动态 `params`/`searchParams` 为 Promise，`middleware` 已改为 `proxy`。Tiptap v3 使用 `setContent` options，并设 `immediatelyRender:false`。

## 当前状态与下一步（2026-11-13）

M1 编辑器、12 套模板、本地体检、首筛/分享、SEO/GEO、PWA 和 VPS + SQLite 生产形态已实现。M1.5 已加入粘贴/PDF 导入（文本提取 + OCR 兜底）、JD 关键词匹配、可审阅改写、深度体检、对话改写、JD 语义分析及 HR 二/三轮追问；真实语义能力仅在用户配置 API Key 后运行。生产已有 `/release.json` 与 `/api/health`，可核对提交与分享存储。公开内容页位于 `web/src/app/(site)`，简历应用、分享与隐私检查位于 `web/src/app/(workspace)`；不同根文档用于彻底卸载第三方统计。新统计口径与运维基线见 `docs/deploy/analytics-baseline-2026-11-13.md`。

下一步：用真实 LLM Key 跑 `pnpm test:llm` 完成端到端首筛/高级 AI 验收；扩展全链路 PII 脱敏；每次部署核对 commit-to-release 凭证；发布前逐项核对当前 dirty diff、PDF 文字层和多页预览。
