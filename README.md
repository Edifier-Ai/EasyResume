# Easy Resume · AI简历大师

> 写简历，本该这么简单——但过筛，需要真话。

隐私优先（Local First）的 AI 简历陪练：先体检，再让 5 位「大厂 HR」帮你挑刺。

**里程碑**：M1 / v0.1.0（自研编辑器 MVP + 简历体检 + 大厂 HR 六秒首筛）

**需求文档**：[`docs/PRD-M1.md`](docs/PRD-M1.md)

**生产地址**：<https://resume.esaylab.com>

**公开内容**：[简历写作指南](https://resume.esaylab.com/guides) · [简历体检方法论](https://resume.esaylab.com/methodology/resume-checkup) · [六秒首筛方法论](https://resume.esaylab.com/methodology/six-second-screening) · [开发者项目实录](https://summer2077.com/projects/easy-resume/)

---

## 研发策略：参考不 Fork

本产品参考 Magic Resume 的**产品形态**（实时预览/自动保存/PDF 导出等通用模式），代码、资源、品牌全部自研原创，零源代码复用。默认不阅读、不复制其源码与资源；2026-08-08 经用户明确授权，一次性对照其开源仓库提取**字段/功能清单**做编辑项对齐（清单即用即删，未留副本），实现全部为自研代码。提交历史即为自研合规证据；现行参考协议以根目录 `AGENTS.md` 为准。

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

## 体检、AI 与导入能力

- 无需模型：7 维本地体检（表达可信度、成果证据、信息完整度、阅读效率、ATS 兼容、时间线、篇幅）、问题定位、JD 关键词匹配、确定性首筛演示，全程可离线运行
- 配置 API Key 后：真实首筛、深度体检、对话式追问改写、JD 语义差距与针对性改写、HR 第二/第三轮追问
- 所有模型改写先展示证据与风险；涉及经历、职责或数字时，必须由用户确认真实性后才能写回编辑器
- 支持粘贴文本和 PDF 导入；PDF 优先提取文字，扫描件使用本地 Tesseract OCR 兜底
- OCR 脚本、WASM 和中英文字库由本站提供；混合 PDF 保留文字页原文并识别扫描页。无 Key 导入、复查和 12 套模板 PDF 验收见 [第二周验收](docs/acceptance/week2-2026-11-14.md)。
- 无 Key 时高级 AI 仅展示能力结构，不生成伪造的分数、诊断或改写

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
| 后端（生产） | 自建 VPS：systemd 守护 Next standalone（`server.js`，端口 3010）+ Nginx 反代 `resume.esaylab.com`；Next Route Handlers 提供无状态模型转发和分享 API，分享快照用 SQLite 保存 30 天 |

## 本地运行

```bash
cd web
pnpm install
pnpm dev        # http://localhost:3000
```

或从仓库根目录（已配置 `.claude/launch.json`）：在 Claude Code 里用 preview 启动 `web`。

## AI 模型配置（BYOK）

服务端不保存、也不读取任何模型 Key；旧的服务端出钱首筛代理 `/api/screening` 已关闭（固定返回 410）。

在「设置 → AI 模型配置（BYOK）」填自己的 Key 即可启用真实首筛、深度体检、对话改写、JD 语义分析和 HR 追问：支持 Anthropic、DeepSeek、火山方舟 Coding Plan 和自定义 OpenAI 兼容接口。Key 只持久化在本机；预设模型因浏览器跨域限制，经 `/api/llm` 无状态转发（Key、简历与响应均不保存），自定义接口由浏览器直连。未配置 Key 时只展示明确标注的功能预览，不生成伪造的分数或改写。

用自己的 Key 跑一遍真实模型验收：首筛 ×5、深度体检、JD 语义分析、对话改写和 HR 二/三轮追问（会产生少量费用，CI 中自动跳过）：

```bash
cd web
LLM_E2E_PROVIDER=deepseek LLM_E2E_API_KEY=sk-... pnpm test:llm
# 可选：LLM_E2E_MODEL、LLM_E2E_BASE_URL（openai-compatible 必填）
```

可选环境变量：`NEXT_PUBLIC_SITE_URL`（正式域名，默认 `https://resume.esaylab.com`）、`SHARE_DB_PATH`（分享快照 SQLite 路径）、`BAIDU_SITE_VERIFICATION`（覆盖百度站长验证值）。

## 架构速览

```
浏览器（唯一数据权威）
├── 编辑器（Next.js + Tiptap + Zustand）  web/src/components/editor
├── IndexedDB（简历/首筛历史）            web/src/lib/db.ts
├── 体检规则引擎（纯本地，零成本）        web/src/lib/checkup
├── LLM 客户端（无 Key 预览 / BYOK 无状态转发或兼容接口直连） web/src/lib/llm
├── PDF 导入（文字提取 + 扫描件本地 OCR）  web/src/lib/pdfOcr.ts
├── HR Agent 人格（5 个，黑话代称）       web/src/lib/agents
└── 分享快照 + Canvas 分享图              web/src/lib/share.ts

后端（极薄）  web/src/app/api/{llm,share,health,page-view}（screening 已关闭，返回 410）
└── 分享快照 SQLite（WAL，30 天 TTL）       web/src/lib/share-store.ts
```

## 隐私三红线

1. **数据本地**：简历/首筛历史只存浏览器 IndexedDB，服务端零持久化（除主动分享的脱敏快照，30 天 TTL）。
2. **无状态代理**：后端只转发模型请求，不持久化 Key、简历或响应；`/api/llm` 与 `/api/share` 有请求体上限、单 IP 与全局限流（单机进程内存计数，重启清零；水平扩容前需换共享存储）。真实 AI 可能发送完整简历。
3. **BYOK 透明**：Key 只持久化在本机；预设模型经无状态代理，自定义兼容接口可由浏览器直连。实际目标端点与发送内容可在隐私检查器中查看。

隐私页内置「网络请求检查器」，可自行审计每次 AI 调用发送的内容。

## 合规声明

所有 HR 形象为虚构人格（宇宙厂/企鹅厂/福报厂/外企/体制内），仅供娱乐与参考，与任何真实公司无关。
