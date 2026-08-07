# Easy Resume · 简单简历

> 写简历，本该这么简单——但过筛，需要真话。

隐私优先（Local First）的 AI 简历陪练：先体检，再让 5 位「大厂 HR」帮你挨打。

**里程碑**：M1 / v0.1.0（自研编辑器 MVP + 简历体检 + 大厂 HR 六秒首筛）
**需求文档**：[`docs/PRD-M1.md`](docs/PRD-M1.md)

---

## 研发策略：参考不 Fork

本产品参考 Magic Resume 的**产品形态**（实时预览/自动保存/PDF 导出等通用模式），但**代码、资源、品牌全部自研原创，零源代码复用**。不克隆参考仓库，提交历史即为自研合规证据。

## 编辑器能力（对齐并超越参考对象）

- 4 套模板：经典单栏 / 现代双栏 / 极简 / 典雅，一键切换不丢内容
- 证件照/头像上传（canvas 压缩，仅存本地）
- 排版细调：字号 / 行高 / 间距 / 页边距 / 侧栏宽 / 强调色 / 黑体·宋体
- 导出：PDF（ATS 友好）/ JSON / Markdown；导入 JSON
- 移动端可编辑（编辑/体检/预览三页签），桌面端左编辑右预览
- 撤销重做、自动保存、深色模式、多份简历管理

## 技术栈

| 层 | 选择 |
|----|------|
| 框架 | Next.js 16（App Router，Turbopack） |
| 富文本 | Tiptap v3 |
| 状态 | Zustand（+ idb-keyval IndexedDB 持久层） |
| 样式 | Tailwind CSS v4 + shadcn/ui（radix-nova） |
| PDF | @react-pdf/renderer（客户端，bundled Noto Sans SC + Noto Serif SC，ATS 友好文字层） |
| 拖拽 | @dnd-kit |
| 动画 | Motion |
| 后端（生产） | Cloudflare Workers + KV（极薄无状态代理 + 分享快照 30 天 TTL）；开发版为 Next route handlers |

## 本地运行

```bash
cd web
pnpm install
pnpm dev        # http://localhost:3000
```

或从仓库根目录（已配置 `.claude/launch.json`）：在 Claude Code 里用 preview 启动 `web`。

## 环境变量（可选，真实 LLM 首筛）

在 `web/.env.local` 配置其一即可启用真实首筛（否则使用演示模式）：

```bash
ANTHROPIC_API_KEY=sk-ant-...     # 经无状态代理
# 或
DEEPSEEK_API_KEY=sk-...
# 免费配额（默认 10/天，可收紧）
NEXT_PUBLIC_QUOTA_PER_DAY=10
```

也可以在「设置 → 极客模式（BYOK）」填自己的 Key：请求从浏览器直连模型商，不经过服务器且不限次。

## 架构速览

```
浏览器（唯一数据权威）
├── 编辑器（Next.js + Tiptap + Zustand）  web/src/components/editor
├── IndexedDB（简历/首筛历史）            web/src/lib/db.ts
├── 体检规则引擎（纯本地，零成本）        web/src/lib/checkup
├── LLM 客户端（默认代理 / BYOK 直连）    web/src/lib/llm
├── HR Agent 人格（5 个，黑话代称）       web/src/lib/agents
└── 分享快照 + Canvas 分享图              web/src/lib/share.ts

后端（极薄）  web/src/app/api/{screening,share}
```

## 隐私三红线

1. **数据本地**：简历/首筛历史只存浏览器 IndexedDB，服务端零持久化（除主动分享的脱敏快照，30 天 TTL）。
2. **无状态代理**：后端仅鉴权/转发/限流，不持久化、不落日志正文。
3. **BYOK 兜底**：用自己的 Key 完全绕过 Easy Resume 服务器。

隐私页内置「网络请求检查器」，可自行审计每次 AI 调用发送的内容。

## 合规声明

所有 HR 形象为虚构人格（宇宙厂/企鹅厂/福报厂/外企/体制内），仅供娱乐与参考，与任何真实公司无关。
