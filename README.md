# Easy Resume · AI简历大师

> 写简历，本该这么简单——但过筛，需要真话。

隐私优先（Local First）的 AI 简历陪练：先体检，再让 5 位「大厂 HR」帮你挑刺。

**里程碑**：M1 / v0.1.0（自研编辑器 MVP + 简历体检 + 大厂 HR 六秒首筛）
**需求文档**：[`docs/PRD-M1.md`](docs/PRD-M1.md)

---

## 研发策略：参考不 Fork

本产品参考 Magic Resume 的**产品形态**（实时预览/自动保存/PDF 导出等通用模式），代码、资源、品牌全部自研原创，零源代码复用。默认不阅读、不复制其源码与资源；2026-08-08 经用户明确授权，一次性对照其开源仓库提取**字段/功能清单**做编辑项对齐（清单即用即删，未留副本），实现全部为自研代码。提交历史即为自研合规证据；现行参考协议以根目录 `CLAUDE.md` 为准。

## 编辑器能力

- 12 套模板（经典单栏/现代双栏/极简/典雅/弧形·平直·深色页眉/左·右侧边栏/时间线/紧凑商务/卡片分区），全部跟随强调色，一键切换不丢内容，Web 预览与 PDF 逐套对齐
- 基本信息字段管理：拖拽排序 / 显隐 / 删除 / 每字段图标；生日、求职状态；自定义字段（图标+标签+值+显示标签）
- 头像：上传（canvas 压缩，仅存本地）/ 在线链接 / 尺寸·宽高比·圆角设置 / 显隐；布局三选（头像居左/中/右）
- GitHub 贡献图（token 仅存浏览器，直连 api.github.com）
- 模块专属字段：教育 专业/学历/GPA、项目 链接/显示文字；条目与分区级显隐；删除确认
- 模块库：工作/项目/教育/专业技能/自我评价/证书作品（图片上传·粘贴·宽度拼接）/自定义
- 排版细调：基础/模块标题/条目标题字号、行高、页边距、模块/段落间距、侧栏宽、强调色、黑体·宋体
- 模式：图标模式 / 副标题居中 / 长标题模式 / 自动一页纸（预览与 PDF 同步）
- 富文本：加粗/斜体/下划线/字色/背景色/四对齐/列表/链接
- 导出：PDF（ATS 友好）/ JSON / Markdown；导入 JSON；旧数据自动迁移
- 编辑器三栏布局：模块导航 + 选中模块编辑 + 实时预览，分栏竖条可拖动调宽；移动端可编辑（编辑/体检/预览三页签）
- 撤销重做、自动保存、深色模式、多份简历管理（`/dashboard` 列表 + 新建/重命名/删除/复制）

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
| 后端（生产） | 自建 VPS：systemd 守护 Next standalone（`server.js`，端口 3010）+ Nginx 反代 `resume.esaylab.com`；分享快照 30 天 TTL。开发版为 Next route handlers（`web/src/app/api/*`） |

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

也可以在「设置 → AI 模型配置（BYOK）」填自己的 Key：支持 Anthropic、DeepSeek、火山方舟 Coding Plan 和自定义 OpenAI 兼容接口。预设模型通过无状态路由转发（不记录、不持久化），自定义接口由浏览器直连。

## 架构速览

```
浏览器（唯一数据权威）
├── 编辑器（Next.js + Tiptap + Zustand）  web/src/components/editor
├── IndexedDB（简历/首筛历史）            web/src/lib/db.ts
├── 体检规则引擎（纯本地，零成本）        web/src/lib/checkup
├── LLM 客户端（无 Key 预览 / BYOK 无状态转发或兼容接口直连） web/src/lib/llm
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
