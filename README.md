<div align="center">
  <a href="https://resume.esaylab.com">
    <img src="web/public/brand/easy-resume-icon.png" width="64" height="64" alt="Easy Resume" />
  </a>
  <h1>Easy Resume</h1>
  <p>免费开源的在线简历工具，简历数据只存在本地浏览器，无需登录即可排版、体检并导出无水印 PDF 与 Word。</p>
  <p><em>Open-source, local-first resume builder and ATS toolkit built with Next.js 16.</em></p>
  <p>
    <code>v0.5.0</code> · <a href="LICENSE">MIT License</a> · <a href="https://summer2077.com/projects/easy-resume/">项目故事与赞助</a>
  </p>
</div>

## 在线访问

| 站点 | 网址 | 说明 |
| :--- | :--- | :--- |
| 中文主站 | **[https://resume.esaylab.com](https://resume.esaylab.com)** | 国内直连，完整编辑器、12 套模板、本地七维体检与 AI 简历陪练 |
| Global English | **[https://en.esaylab.com](https://en.esaylab.com)** | 全球加速，英文简历制作、ATS 检测与本地求职工具 |

常用页面直达：

- 中文工具：[免费工具箱](https://resume.esaylab.com/tools) · [简历打分](https://resume.esaylab.com/tools/resume-score) · [ATS 文字层检测](https://resume.esaylab.com/tools/ats-pdf-checker) · [JD 关键词匹配](https://resume.esaylab.com/tools/jd-keyword-match) · [证件照换底](https://resume.esaylab.com/tools/resume-photo) · [免费 Word 简历](https://resume.esaylab.com/tools/word-resume)
- 模板与内容：[12 套简历模板](https://resume.esaylab.com/resume-templates) · [30 份岗位范文](https://resume.esaylab.com/resume-examples) · [17 篇写作指南](https://resume.esaylab.com/guides) · [免费工具对比](https://resume.esaylab.com/compare/free-resume-builders)
- English: [Resume Builder](https://en.esaylab.com/tools/resume-builder) · [All Tools](https://en.esaylab.com/tools) · [ATS PDF Checker](https://en.esaylab.com/tools/ats-pdf-checker) · [Resume Score](https://en.esaylab.com/tools/resume-score) · [JD Match](https://en.esaylab.com/tools/jd-keyword-match) · [Photo Resizer](https://en.esaylab.com/tools/resume-photo) · [Examples](https://en.esaylab.com/examples) · [Guides](https://en.esaylab.com/guides)

## 主要功能

### 免登录直接可用（全部在浏览器本地运行）

打开网站即可使用以下功能，导出不加水印，也无需配置任何密钥：

| 类别 | 功能说明 |
| :--- | :--- |
| 模板与排版 | 12 套模板，按简历自动筛选系统（ATS）解析风险分级（8 套低风险推荐、2 套中风险、2 套高风险）；支持强调色、黑体/宋体、字号与间距细调及自动一页纸，网页预览与 PDF 排版一致 |
| 编辑与证件照 | Tiptap v3 富文本编辑、模块与条目拖拽排序及显隐、可折叠的量化证据备注、证书与荣誉图片拼接、纯前端 Canvas 证件照裁剪（1 寸 / 2 寸 / 1:1）与换底（白 / 蓝 / 红 / 浅灰 / 原图）；可选展示 GitHub 贡献图（Token 只存本地，直连 `api.github.com`） |
| 导入与导出 | 导入 PDF（文本直提，扫描件自动回退本地 Tesseract OCR）、纯文本、JSON 备份、JSON Resume 与 LinkedIn 导出文件（支持新建、覆写、合并）；导出可选中文字 PDF、Word（`.docx`）、JSON 与 Markdown，导出前可预览 ATS 实际读取的文字层 |
| 本地体检与匹配 | 本地七维体检（表达可信度、成果证据、信息完整度、阅读效率、ATS 兼容、时间线、篇幅；规则与权重公开，问题定位到段落，扣分统一标示为 `总分 -N`）与中文词边界 JD 关键词匹配 |
| 版本与离线体验 | 按目标岗位创建定制版简历并对比差异、本地投递看板、最近 20 步撤销历史、30 次体检分数趋势、深色模式、移动端多页签编辑，以及 PWA 离线缓存（`/editor` 与核心静态资源离线可用，`/api/*` 不缓存） |

### 配置个人 API 密钥后可用（5 项 AI 简历陪练功能）

本站不提供平台托管的免费大模型额度。未配置个人 API 密钥（API Key）时，仍可查看明确标注的「效果预览（未调用模型）」，或一键复制脱敏提示词到外部 AI 工具；首页与设置页也附有主流服务商免费体验额度指引（如智谱清言 `glm-4-flash`、硅基流动新用户额度、Google AI Studio、DeepSeek 按量计费）。

在「设置 → AI 模型配置」填写个人 API 密钥后，可启用以下 5 项功能：

1. 深度体检：语义级诊断与证据核查。
2. 对话改写：追问真实事实并展示词句差异，涉及经历、职责或数字时须确认属实后才替换原文。
3. JD 语义分析：拆解岗位要求差距并给出针对性改写建议。
4. 5 种招聘视角首筛与追问：5 路并发扫读，支持二、三轮追问与留档。
5. 求职配套文案与双语翻译：生成打招呼文案、求职信、60 秒自我介绍、投递邮件与中英双语翻译。

支持 10 家服务商与兼容入口：DeepSeek、硅基流动（SiliconFlow）、智谱清言（GLM）、阿里云百炼（通义千问）、Kimi（Moonshot）、OpenAI（GPT）、Google Gemini、Anthropic（Claude）、火山方舟（Coding Plan），以及自定义 OpenAI 兼容接口（如本机 Ollama、LM Studio 或自建网关）。

真实首筛报告、带「效果预览（未调用模型）」标注的预览报告及本地体检报告卡均支持生成脱敏分享链接，可选访问密码（服务端 `scrypt` 加盐校验）、7 / 30 / 90 天有效期（默认 30 天）、隐藏联系方式与匿名浏览计数。

## 隐私与数据边界

- **简历存本地**：简历正文、撤销历史、体检趋势、首筛记录、投递看板、设置与个人 API 密钥只保存在当前浏览器（IndexedDB / localStorage）。除用户主动生成的脱敏分享快照外，服务端不保存简历内容。
- **模型外发脱敏**：调用大模型前自动剥离隐藏模块与联系方式。预设服务商因浏览器跨域限制经 `/api/llm` 无状态转发（设请求体上限、超时与限流），服务端不留存密钥、正文与响应；自定义接口由浏览器直连。旧接口 `/api/screening` 已永久关闭，固定返回 `410`。
- **匿名统计可关闭**：全站经同源 `/api/events`（SQLite 日汇总，38 项白名单事件）与 `/_ph` 同源反代（转发至 PostHog EU，已禁用自动点击捕获与录屏，路径去除简历 ID 与分享码）统计功能使用与页面停留，不采集简历正文、文档名、联系方式或个人资料；自动遵循浏览器 DNT，可在设置页或隐私页关闭。百度统计仅加载于中文公开阅读页，进入工作台、设置、分享、隐私页及英文站后不加载。
- **请求记录可核查**：隐私页（`/privacy`）内置网络请求检查器，保留最近 20 条外发模型请求与统计事件记录。

## 本地运行

运行环境：Node.js 24（见 [`web/.node-version`](web/.node-version)）与 `pnpm@11.17.0`。

```bash
cd web
pnpm install
pnpm dev        # 启动开发服务：http://localhost:3000
```

代码检查与构建：

```bash
cd web
pnpm lint && pnpm typecheck && pnpm test && CI=true pnpm build
pnpm test:e2e:standalone   # 可选：启动 standalone 产物执行 Playwright 端到端测试
```

使用个人 API 密钥运行真实模型验收（会产生少量费用，CI 中默认跳过）：

```bash
cd web
LLM_E2E_PROVIDER=deepseek LLM_E2E_API_KEY=sk-... pnpm test:llm
# 可选：LLM_E2E_MODEL、LLM_E2E_BASE_URL（自定义 openai-compatible 接口时必填）
```

可选环境变量：

- `NEXT_PUBLIC_SITE_URL`：站点基准地址，默认 `https://resume.esaylab.com`
- `SHARE_DB_PATH`：分享快照与匿名计数 SQLite 文件路径，需放在 release 目录外
- `BAIDU_SITE_VERIFICATION`：百度站长验证值

发布后可通过 `/release.json`（含 `version`、`sha`、`builtAt`、`dirty`）与 `/api/health` 核对当前线上版本与 SQLite 存储状态。生产部署与回滚步骤见 [生产部署手册](docs/deploy/README.md)。

## 技术栈与架构

| 层 | 选型 |
| :--- | :--- |
| 框架 | Next.js 16（App Router，Turbopack）+ React 19 |
| 富文本 | Tiptap v3 |
| 状态与存储 | Zustand + idb-keyval（浏览器 IndexedDB） |
| 样式 | Tailwind CSS v4 + shadcn/ui（radix-nova） |
| 导出 | `@react-pdf/renderer`（内置 Noto Sans / Serif SC）+ `docx` |
| 导入与 OCR | `pdfjs-dist` + 自托管 Tesseract OCR（WASM 与中英文字库） |
| 拖拽与动画 | `@dnd-kit` + Motion |
| 生产部署 | 自建 VPS（systemd 守护 Next standalone，监听 `127.0.0.1:3010`）+ Nginx 反代（中文站直连，英文站经 Cloudflare）+ `node:sqlite` |

<details>
<summary>查看路由划分与目录结构</summary>

路由按根文档隔离，工作台与英文站不加载百度统计脚本：

- `web/src/app/(site)`：中文公开内容页（首页、`/tools/*`、`/resume-templates/*`、`/resume-examples/*`、`/guides/*`、`/compare/*`、`/methodology/*`）
- `web/src/app/(workspace)`：中文简历工作台与隐私页（`/dashboard`、`/editor/[id]`、`/settings`、`/privacy`、`/r/[code]`）
- `web/src/app/(en)`：全球英文站（由 `web/src/proxy.ts` 按 Host 映射到 `en.esaylab.com`）
- 旧路径与短链 308 永久重定向（`web/next.config.ts`）：`/templates`、`/template` → `/resume-templates`；`/examples`、`/example` → `/resume-examples`；`/guide` → `/guides`；`/tool`、`/score`、`/ats`、`/jd`、`/photo`、`/word`、`/compare` 对应跳转到各工具与对比页

```text
浏览器（简历数据的唯一存储端）
├── 编辑器（Next.js + Tiptap + Zustand）              web/src/components/editor
├── 本地存储（简历/首筛历史/撤销栈/体检趋势/投递看板）  web/src/lib/db.ts
├── 体检与 JD 匹配引擎（纯本地）                       web/src/lib/checkup
├── 模型客户端（效果预览 / 10 家服务商 / 复制提示词）   web/src/lib/llm
├── 导入与导出（PDF/OCR/JSON Resume/LinkedIn/DOCX）    web/src/lib/{pdf.tsx,pdfExtract.ts,pdfOcr.ts,exportDocx.ts,backup.ts}
├── 5 种招聘视角人格（虚构代称）                       web/src/lib/agents
└── 分享快照 + 隐私审计（20 条） + 匿名统计            web/src/lib/{share.ts,privacy.ts,workspaceEvents.ts,posthogClient.ts}

服务端（Next Route Handlers + SQLite）
├── web/src/app/api/{llm,share,events,health,page-view}（screening 固定返回 410）
├── web/src/app/release.json
└── SQLite WAL（SHARE_DB_PATH）                        web/src/lib/share-store.ts
    ├── 脱敏分享快照（7 / 30 / 90 天 TTL，可选密码哈希与匿名浏览计数）
    └── 匿名事件日汇总表 workspace_event_counts（不含正文、PII、IP 与 UA）
```

</details>

## 相关文档

- [需求文档](docs/PRD-M1.md)
- [文案与术语规范](docs/copy-style-guide.md)
- [生产部署手册](docs/deploy/README.md)
- [统计口径与基线](docs/deploy/analytics-baseline-2026-11-13.md)

## 更新记录

### v0.5.0（2026-12）

- 上线全球英文站 `en.esaylab.com` 与多域名路由代理，提供英文简历制作、5 个浏览器本地工具、15 份范文与 10 篇指南，配套英文 `sitemap.xml`、`llms.txt` 与双向 `hreflang`。
- 接入经 `/_ph` 同源反代的 PostHog EU 行为统计，补充编辑器停留与导出转化计数（白名单扩展至 38 项，可在设置页或隐私页关闭）。
- 仓库新增 MIT 开源协议文件。

<details>
<summary>查看早期版本记录（v0.1.0 – v0.4.0）</summary>

### v0.4.0（2026-12）

- 新增 `/tools` 工具箱与 5 个本地求职工具页（简历打分与脱敏成绩单导出、ATS PDF 文字层检测、JD 关键词匹配、证件照裁剪换底、免费 Word 简历）及选型对比页。
- 岗位简历范文扩充至 30 份，写作指南扩充至 17 篇，公开索引页增至 76 页，并补充 7 个 308 永久短链。
- 升级 `/llms.txt` 并新增 `/llms-full.txt`，收紧动态路径校验，扩展匿名计数事件至 26 项，并加入移动端复制网址到电脑提示。

### v0.3.0（2026-12）

- 合并编辑器左侧面板为「内容 / 设计」双页签，支持分栏宽调节、预览焦点联动高亮及空白简历占位预览；移动端升级为编辑 / 设计 / 体检 / 预览四页签。
- 加入编辑器顶层实时体检（`useLiveCheckup`），补充本地七维体检规则，并为深度体检、对话改写与 JD 语义分析注入本地诊断上下文与联系方式自动脱敏。
- 精简首页首屏资源、延迟 Service Worker 预缓存，生产 Nginx 开启 Brotli 压缩，并统一全站文案风格。

### v0.2.0（2026-12）

- 新增无水印 Word（DOCX）导出、导出前 ATS 文字层预览、JSON Resume 与 LinkedIn 导入，完善 PDF 文本提取与自托管 Tesseract OCR 兜底。
- 新增中文年/月日期选择器、纯前端 Canvas 证件照裁剪换底、按岗位创建定制版简历与差异对比、本地投递看板、撤销历史（20 步）与体检趋势（30 次）持久化。
- 接入 10 家个人 API 密钥服务商及免费额度指引，新增求职配套文案与双语翻译，统一无密钥「效果预览（未调用模型）」标注与真实性确认流程。
- 分享链接支持访问密码（`scrypt` 加盐校验）、7 / 30 / 90 天有效期与匿名浏览计数；新增可关闭的 `/api/events` 匿名计数与 `/release.json` 版本接口。
- 为 12 套模板标注 ATS 风险等级，补充文案规范（[`docs/copy-style-guide.md`](docs/copy-style-guide.md)）与旧路径 308 重定向。

### v0.1.0（2026-08）

- 完成本地优先简历编辑器、12 套模板、PDF / JSON / Markdown 导出、本地体检、5 种招聘视角首筛、脱敏分享与自建 VPS + SQLite 生产部署。

</details>

## 协议与说明

- 本项目以 [MIT License](LICENSE) 开源，项目背景与赞助方式见 [作者项目页](https://summer2077.com/projects/easy-resume/)。
- 5 种招聘视角形象均为虚构模拟人格（宇宙厂 / 企鹅厂 / 福报厂 / 外企 / 体制内），仅供投递前自查参考，与任何真实公司或个人无关。
