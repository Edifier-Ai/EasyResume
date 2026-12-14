# Easy Resume · Free Local-First Resume Builder & ATS Toolkit（AI 简历陪练）

> **Global English Site**: <https://en.esaylab.com> · **中文主站（中国大陆直连）**: <https://resume.esaylab.com> · **License**: [MIT](LICENSE)

**English**: Free, open-source, local-first resume builder and ATS toolkit built with Next.js 16. Zero sign-up, zero download paywalls, zero server-side resume storage — export watermark-free selectable-text PDF & Word (`.docx`), inspect PDF ATS text layers, score bullets across 7 dimensions, match job descriptions, and crop/recolor passport & resume headshots directly in your browser.

**中文**：隐私优先（Local First）的免费开源在线简历制作与 AI 简历陪练。编辑排版、12 套 ATS 分级模板、本地七维体检、5 个求职小工具与 PDF / Word 无水印导出永久免费；按需配置个人 API 密钥（BYOK）后可开启 5 种招聘视角首筛与深度陪练。

**当前版本**：`v0.5.0` · **双站架构**：中文站 `resume.esaylab.com`（76 页，国内直连低延迟 + 百度/必应/Google 适配） + 全球英文站 `en.esaylab.com`（37 页，Cloudflare 全球边缘加速 + 零国内第三方脚本 + 双向 `hreflang` + 英文 `/llms.txt`）

**文档索引**：[需求文档](docs/PRD-M1.md) · [文案规范](docs/copy-style-guide.md) · [生产部署手册](docs/deploy/README.md) · [统计基线](docs/deploy/analytics-baseline-2026-11-13.md)

**生产地址**：<https://resume.esaylab.com>（中文主站） · <https://en.esaylab.com>（Global English）

**公开内容**：[免费工具箱](https://resume.esaylab.com/tools) · [简历打分](https://resume.esaylab.com/tools/resume-score) · [ATS 文字层检测](https://resume.esaylab.com/tools/ats-pdf-checker) · [JD 关键词匹配](https://resume.esaylab.com/tools/jd-keyword-match) · [免费证件照换底](https://resume.esaylab.com/tools/resume-photo) · [免费 Word 简历](https://resume.esaylab.com/tools/word-resume) · [12 套简历模板](https://resume.esaylab.com/resume-templates) · [30 份岗位范文](https://resume.esaylab.com/resume-examples) · [17 篇写作指南](https://resume.esaylab.com/guides) · [选型对比](https://resume.esaylab.com/compare/free-resume-builders) · [项目故事与赞助支持](https://summer2077.com/projects/easy-resume/)

---

## 永久免费承诺与开源赞助

- **核心功能与全部导出永久免费、无水印、永不自动续费**：在线编辑、12 套模板、本地七维体检、JD 关键词匹配、旧简历导入、按 JD 派生版本与对比、本地投递看板，以及 PDF / DOCX / JSON / Markdown 导出全部免费开放，无需注册账号。
- **暂不提供平台托管免费 AI 额度**：大模型能力由用户自备个人 API 密钥（BYOK）直接驱动；无密钥时支持本地规则体检、明确标注的「效果预览（未调用模型）」、预览/体检分分享以及一键复制提示词到外部 AI 工具。
- **个人 API 密钥免费额度指南**：首页与设置页内置主流服务商免费体验额度直达指引（如智谱清言 `glm-4-flash`、硅基流动新用户额度、Google AI Studio、DeepSeek 低价按量计费等）。
- **开源共建与赞助**：项目说明、更新记录与开源赞助信息见 [项目故事与作者页](https://summer2077.com/projects/easy-resume/)。

---

## 编辑器与投递管理能力

- **12 套模板与 ATS 风险标注**：经典单栏（应届生与通用网申首选）、极简、典雅、弧形/平直/深色页眉、紧凑商务、卡片模块（以上 8 套为 ATS 低风险·推荐）、现代双栏、时间线（中风险）、左/右侧边栏（高风险）。除极简为纯黑白无彩色外，其余 11 套均跟随强调色；一键切换保留全部内容，Web 预览与 PDF 逐套对齐。
- **基本信息与证件照**：拖拽排序 / 显隐 / 删除 / 图标；全中文年/月日期选择器；纯前端 Canvas 证件照裁剪（1 寸 / 2 寸 / 1:1）与一键换底（白 / 蓝 / 红 / 浅灰 / 原图）；头像尺寸、宽高比、圆角与居左/中/右布局。
- **GitHub 贡献图**：Token 仅存本地浏览器，直连 `api.github.com`。
- **模块体系与证据链**：工作、项目、教育（含专业/学历/GPA）、专业技能、自我评价、证书与荣誉（支持图片上传与拼接）、自定义模块；支持模块与条目级显隐、可折叠的量化指标/证据来源/已核验备注。
- **排版细调与自动一页纸**：基础/模块标题/条目标题字号、行高、页边距、模块/段落间距、侧栏宽、强调色、黑体/宋体；支持图标模式、副标题居中、长标题模式、自动一页纸（预览与 PDF 同步）。
- **富文本编辑**：Tiptap v3（加粗、斜体、下划线、字色、背景色、四对齐、列表、链接）。
- **导入与导出**：
  - 导入：PDF（文字直提 + 扫描件本地 Tesseract OCR 兜底）、纯文本粘贴、JSON 备份、**JSON Resume 标准格式与 LinkedIn 导出文本/JSON**，支持新建 / 覆写 / 合并模式。
  - 导出：**PDF**（真实可选中文字层）、**Word（DOCX）**、**JSON**、**Markdown**，全部无水印；导出前提供 **ATS 实际读取文字层预览**。
- **版本派生与本地投递看板**：支持按目标岗位 JD 派生简历版本并进行结构化差异对比；内置本地投递看板（记录公司、岗位、关联简历、状态、薪资范围、链接与备注，全存本机 IndexedDB）。
- **持久化与离线体验**：撤销历史本地持久化（每份简历最近 20 步）、体检分数变化趋势（最近 30 次）、自动保存、深色模式、三栏可拖宽布局、移动端三页签编辑、PWA 预缓存扩展（`/editor` 与核心静态资源离线可用，`/api/*` 永不缓存）。

---

## 体检与 AI 陪练能力

- **无需密钥（开箱永久免费）**：
  - 本地七维体检（表达可信度、成果证据、信息完整度、阅读效率、ATS 兼容、时间线、篇幅；规则与权重公开，ATS < 100 时明确给出扣分原因，扣分统一标示为 `总分 -N`）、问题定位到段落；
  - JD 关键词匹配（中文词边界防子串误命中、同义词归一化、标注命中来源）；
  - 5 种招聘视角首筛与高级 AI 的明确标注版「效果预览（未调用模型）」，以及一键复制提示词闭环。
- **配置个人 API 密钥后可用（共 5 项大模型功能）**：
  1. **深度体检**（语义级诊断与证据核查）
  2. **对话改写**（追问真实事实，词/短语级差异对比，确认真实性后写回）
  3. **JD 语义分析**（岗位要求差距拆解与针对性改写）
  4. **5 种招聘视角首筛与追问**（5 路并发扫读、支持二/三轮面试式追问与留档）
  5. **求职配套文案与双语翻译**（BOSS 打招呼、求职信、60 秒自我介绍、投递邮件正文与中英双语翻译）
- **分享增强与预览闭环**：支持分享真实首筛报告、带明确「效果预览（未调用模型）」标注的预览报告以及本地体检分报告卡；支持可选访问密码（服务端 `scrypt` + 随机 salt 校验）、自定义有效期（7 / 30 / 90 天，默认 30 天）、隐藏联系方式脱敏增强与服务端匿名浏览计数。
- **事实边界**：所有模型改写先展示差异、证据与风险；涉及经历、职责或数字时，必须由用户确认真实性后才能写回。无密钥时绝不把预览伪装成真实模型结果。

---

## 技术栈

| 层 | 选择 |
|----|------|
| 框架 | Next.js 16（App Router，Turbopack） |
| 富文本 | Tiptap v3 |
| 状态与存储 | Zustand + idb-keyval（浏览器 IndexedDB） |
| 样式 | Tailwind CSS v4 + shadcn/ui（radix-nova） |
| PDF / DOCX 导出 | `@react-pdf/renderer`（客户端，bundled Noto Sans/Serif SC）+ `docx`（无水印 OOXML 生成） |
| 导入与 OCR | `pdfjs-dist` + 自托管 Tesseract OCR（WASM 与中英文字库随站托管） |
| 拖拽与动画 | `@dnd-kit` · Motion |
| 后端（生产） | 自建 VPS：systemd 守护 Next standalone（`server.js`，`127.0.0.1:3010`）+ Nginx 反代 `resume.esaylab.com`；Route Handlers 提供无状态模型转发、分享快照与匿名纯计数事件聚合（`node:sqlite`，`SHARE_DB_PATH` 位于 release 外） |

---

## 本地运行

运行环境要求：Node.js 24（见 [`web/.node-version`](web/.node-version)）与 `pnpm@11.17.0`。

```bash
cd web
pnpm install
pnpm dev        # http://localhost:3000
```

门禁检查与独立产物流水线验证：

```bash
cd web
pnpm lint && pnpm typecheck && pnpm test && CI=true pnpm build
pnpm test:e2e:standalone   # 可选：启动 standalone 产物执行 Playwright 端到端测试
```

---

## AI 模型配置（BYOK，支持 10 家服务商）

服务端不保存、也不读取任何个人 API 密钥；旧的匿名服务端出钱代理 `/api/screening` 已永久关闭（固定返回 `410`）。

在「设置 → AI 模型配置」填写个人 API 密钥即可启用 5 项大模型功能，内置 **10 家服务商与兼容入口**：

1. **DeepSeek**
2. **硅基流动（SiliconFlow）**
3. **智谱清言（GLM）**
4. **阿里云百炼（通义千问）**
5. **Kimi（Moonshot）**
6. **OpenAI（GPT）**
7. **Google Gemini**
8. **Anthropic（Claude）**
9. **火山方舟（Coding Plan）**
10. **自定义 OpenAI 兼容接口**（如本机 Ollama / LM Studio / 自建网关）

密钥仅保存在当前浏览器本机；预设服务商因浏览器跨域策略经 `/api/llm` 无状态转发（不保存密钥、简历与响应），自定义接口由浏览器直连。

使用个人密钥运行端到端真实模型验收（会产生少量费用，CI 中自动跳过）：

```bash
cd web
LLM_E2E_PROVIDER=deepseek LLM_E2E_API_KEY=sk-... pnpm test:llm
# 可选：LLM_E2E_MODEL、LLM_E2E_BASE_URL（openai-compatible 必填）
```

可选环境变量：`NEXT_PUBLIC_SITE_URL`（默认 `https://resume.esaylab.com`）、`SHARE_DB_PATH`（分享与匿名计数 SQLite 路径，须位于 release 目录外）、`BAIDU_SITE_VERIFICATION`（百度站长验证值）。发布后可通过 `/release.json`（含 `version`、`sha`、`builtAt`、`dirty`）与 `/api/health` 核对当前运行版本及 SQLite 分享存储状态。

---

## 路由与架构速览

- **公开内容页**（`web/src/app/(site)`）：首页、`/resume-builder`、`/ai-resume-review`、`/ats-resume-check`、`/resume-templates/[slug]`、`/resume-examples/[role]`、`/guides/*`、`/methodology/*`。
- **旧路径 308 永久重定向**（`web/next.config.ts`）：`/templates` 与 `/template` → `/resume-templates`、`/examples` 与 `/example` → `/resume-examples`、`/guide` → `/guides`。
- **简历工作台与隐私**（`web/src/app/(workspace)`）：`/dashboard`（我的简历）、`/editor/[id]`、`/settings`、`/privacy`、`/r/[code]`（独立根文档，彻底卸载公开页第三方统计脚本）。

```text
浏览器（唯一数据权威）
├── 编辑器（Next.js + Tiptap + Zustand）          web/src/components/editor
├── IndexedDB（简历/首筛历史/撤销栈/体检趋势/投递看板） web/src/lib/db.ts
├── 体检与 JD 匹配引擎（纯本地，零成本）           web/src/lib/checkup
├── LLM 客户端（效果预览 / 10 家 BYOK / 复制提示词） web/src/lib/llm
├── 导入与导出（PDF/OCR/JSON Resume/LinkedIn/DOCX/ATS 预览） web/src/lib/{pdf,exportDocx,backup}.ts
├── 5 种招聘视角人格（虚构黑话代称）               web/src/lib/agents
└── 分享快照 + Canvas 分享图 + 隐私审计（20 条）    web/src/lib/{share,privacy,workspaceEvents}.ts

后端（极薄）  web/src/app/{release.json,api/{llm,share,events,health,page-view}}（screening 返回 410）
└── SQLite WAL（SHARE_DB_PATH）                   web/src/lib/share-store.ts & api/events
    ├── 脱敏分享快照（7/30/90 天 TTL，可选密码哈希与匿名浏览计数）
    └── 匿名纯计数事件日汇总表 workspace_event_counts（零正文/PII/IP/UA）
```

---

## 隐私边界与匿名纯计数统计

1. **数据本地**：简历、撤销栈、体检趋势、首筛历史与投递看板仅存浏览器 IndexedDB；服务端除用户主动发布的脱敏分享快照外不保存任何简历相关内容。
2. **无状态转发与脱敏**：外发大模型前剥离隐藏项与联系方式；`/api/llm` 仅无状态中转并设请求体上限、超时与限流，不留存密钥、正文与响应。
3. **匿名纯计数统计（可随时关闭）**：工作台默认通过 `/api/events` 累加固定白名单事件（如创建、导入、体检、首筛、分享、导出）的每日总次数，严禁采集简历文本、文档名、PII、IP、UA 或用户标识；遵循 DNT 与自动化浏览器过滤，可在「设置」与「隐私」页一键关闭。
4. **可审计检查器**：隐私页内置「网络请求检查器」，保留最近 **20 条**外发大模型请求与匿名计数记录，供用户随时核对。

---

## 版本记录

### v0.4.0（2026-12）

- **独立免费求职工具矩阵**：新增 `/tools` 工具箱及 5 个纯浏览器本地工具落地页（`/tools/resume-score` 体检打分与脱敏成绩单 PNG 长图、`/tools/ats-pdf-checker` PDF 文字层解析检测、`/tools/jd-keyword-match` 岗位 JD 关键词匹配、`/tools/resume-photo` 证件照裁剪与一键换底、`/tools/word-resume` 免费无水印 Word 简历导出）及 `/compare/free-resume-builders` 选型对比页。
- **程序化 SEO 扩容**：岗位简历范文由 5 份扩充至 30 份（五大职类分组与岗位 FAQ），写作指南由 7 篇扩充至 17 篇（覆盖考研转春招、PDF vs Word、免费无水印避坑、空窗期、暑期实习、国企网申等高频搜索场景），公开索引页由 34 页增至 76 页并新增 7 个 308 永久短链。
- **GEO 与归因升级**：升级 `/llms.txt` 并新增 `/llms-full.txt` 完整机器可读知识库，增强 `robots.txt` AI 爬虫策略与 JSON-LD 实体信息；收紧动态路径校验拦截脏 URL，扩展匿名纯计数事件至 26 项（含白名单渠道归类与工具/工作台转化漏斗）并新增移动端复制网址发电脑引导条。

### v0.3.0（2026-12）

- **编辑器交互与实时预览**：合并左侧编辑栏（「内容 / 设计」双页签与单开折叠手风琴），支持分栏宽度调节、预览焦点联动高亮及空白简历占位预览；移动端升级为编辑 / 设计 / 体检 / 预览四页签。
- **实时体检与 AI 陪练增强**：新增编辑器顶层实时体检（`useLiveCheckup`），切换预览不中断建议定位与分数快照；强化本地七维体检规则与词库（AI 味模式识别、量化证据、时间线与 ATS 检测）；深度体检、对话改写与 JD 语义分析注入本地诊断上下文，增加原文证据与目标节点校验及全链路联系方式脱敏强化。
- **性能与传输优化**：精简首页首屏载荷与图标资源，延迟 Service Worker 预缓存，生产 Nginx 启用 Brotli 压缩并同步静态资源缓存策略。
- **全站文案治理**：统一公开内容页、写作指南、设置与隐私页的平实白描文案，并同步端到端验收断言。

### v0.2.0（2026-12）

- **全格式导入导出与 ATS 校验**：新增无水印 Word（DOCX）导出、导出前 ATS 文字层预览、JSON Resume 与 LinkedIn 数据导入，完善 PDF 文本提取与自托管 Tesseract OCR 兜底。
- **编辑器与投递工作流**：新增全中文年/月日期选择器、纯前端 Canvas 证件照裁剪与一键换底、按 JD 派生简历版本与结构化差异对比、本地投递看板、撤销历史（20 步）与体检趋势（30 次）本地持久化，以及 PWA 离线壳升级（v2）。
- **AI 陪练与多服务商接入**：支持 10 家自备个人 API 密钥服务商（含火山方舟 Coding Plan 与自定义兼容接口）及免费额度指引，新增求职配套文案与双语翻译，统一无密钥「效果预览（未调用模型）」标识与真实性确认流程。
- **分享、隐私与运维观测**：分享链接支持预览报告与体检分报告卡、可选访问密码（`scrypt` 加盐校验）、7 / 30 / 90 天自定义有效期与匿名浏览计数；新增可关闭的工作台白名单匿名纯计数事件接口（`/api/events`）、隐私检查器扩容至 20 条，并在 `/release.json` 与 `/api/health` 暴露语义化版本号。
- **模板分级与文案治理**：全部 12 套模板标注 ATS 风险等级（8 套低风险推荐、2 套中风险、2 套高风险），统一全站七维体检口径与文案规范（[`docs/copy-style-guide.md`](docs/copy-style-guide.md)），配置短链 308 永久重定向。

### v0.1.0（2026-08）

- 完成 M1 本地优先简历编辑器、12 套模板、PDF / JSON / Markdown 导出、本地体检、5 种招聘视角首筛、脱敏分享与自建 VPS + SQLite 生产架构落地。

---

## 合规声明

所有 5 种招聘视角形象均为虚构模拟人格（宇宙厂 / 企鹅厂 / 福报厂 / 外企 / 体制内），仅供投递前自查参考，与任何真实公司或个人无关。
