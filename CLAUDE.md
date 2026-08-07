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

- `web/src/app`：路由（`/` 首页、`/editor/[id]`、`/r/[code]` 分享页、`/privacy`、`/settings`、`/api/*`）。
- `web/src/components`：`editor/`、`preview/`、`checkup/`、`screening/`、`home/`、`settings/`、`privacy/`、`ui/`(shadcn)。
- `web/src/lib`：`types/schema/store/db`（数据与持久层）、`checkup/`（本地规则引擎，权重外置 `config.json`）、`llm/`（代理+BYOK+演示兜底）、`agents/`（5 人格 JSON）、`share.ts`、`privacy.ts`。
- **数据只存浏览器 IndexedDB**；服务端零持久化（分享快照除外，30 天 TTL）。
- HR 一律用黑话代称（宇宙厂/企鹅厂/福报厂/外企/体制内），不出现真实公司名/logo。
- **参考不 Fork**：不读、不复制 Magic Resume 任何源码与资源。

## 写 Next 代码前必读

本仓库 Next.js 为 16.x，有 breaking changes（async `params`/`searchParams`、`middleware→proxy` 等）。先读 `web/AGENTS.md` 指向的 `node_modules/next/dist/docs/`。Tiptap 为 v3（`setContent` 用 options、`immediatelyRender:false`）。

## 当前状态与下一步

M1 五大 Epic 已实现并经浏览器逐页验证；编辑器已对齐并超越 Magic Resume（证件照、排版细调、4 模板、黑体/宋体、Markdown 导出、移动端可编辑、动画），2026-08-07。下一步：配置真实 LLM Key 跑真实首筛；品牌 favicon/OG 设计；Cloudflare Worker 部署；PII 脱敏管道（M1.5）。
