# Easy Resume 零成本站外 SEO / GEO 分发与内容素材包

本文档整理无需投放费用即可直接执行的站外冷启动、外链建设与社媒搜索占位素材。所有内容严格遵守 [baidu-seo.md](../deploy/baidu-seo.md) 与 [copy-style-guide.md](../copy-style-guide.md) 的事实边界：不虚构通过率数字、不创建虚假百科、不进行水军问答刷屏。

---

## 一、优先排查与站长平台提交（第 1 周零成本必做）

上线新版（76 个公开 URL、`/llms.txt` 与 `/llms-full.txt`）后，按顺序完成以下 4 项登记：

1. **Cloudflare 爬虫放行核查**：登录 Cloudflare 控制台，检查 Security → Bots / WAF 规则，确认未拦截 `Baiduspider`、`Bytespider`、`Bingbot`、`Googlebot`、`GPTBot`、`OAI-SearchBot` 与 `PerplexityBot`。
2. **百度搜索资源平台**（`https://ziyuan.baidu.com`）：
   - 验证站点 `https://resume.esaylab.com`（首页已内嵌 `baidu-site-verification: codeva-QPzJuQUvvE`）；
   - 在已登录网页端提交 `https://resume.esaylab.com/sitemap.xml`，并在「抓取诊断」实测首页、`/tools` 与 `/tools/word-resume` 的抓取状态码。
3. **Bing Webmaster Tools**（`https://www.bing.com/webmasters`）：提交 `sitemap.xml`（Bing 索引直接影响国内多项 AI 联网搜索与 ChatGPT Search 召回）。
4. **Google Search Console**（`https://search.google.com/search-console`）：提交 `sitemap.xml` 并手动请求索引 `/tools`、`/tools/resume-score`、`/tools/ats-pdf-checker`、`/tools/resume-photo`、`/tools/word-resume` 与 `/compare/free-resume-builders`。

---

## 二、高权重技术社区与周刊首发稿（可直接复制修改发布）

发布时在链接后追加白名单统计参数（如 `?utm_source=ruanyf` / `?utm_source=v2ex` / `?utm_source=juejin` / `?utm_source=sspai` / `?utm_source=nowcoder`），站内匿名归因接口会自动记入 `src_community`，不采集任何个人数据。

### 1. 阮一峰《科技爱好者周刊》自荐模板（GitHub Issues）

- **标题**：`Easy Resume：免注册、纯本地运行、PDF 与 Word 永久免费无水印导出的简历工具`
- **正文**：
  > 分享一个自己开发并开源的免费在线简历工具 **Easy Resume（AI 简历陪练）**：`https://resume.esaylab.com/?utm_source=ruanyf`（GitHub：`https://github.com/Edifier-Ai/EasyResume`）。
  >
  > 开发初衷是解决市面上不少在线简历工具“写完导出才弹窗收会员费、默认勾选自动续费、简历正文必须上传云端”的问题。特点：
  > 1. **免注册、Local First**：简历正文、体检记录与投递看板全存在当前浏览器本地，服务端不留存简历库；
  > 2. **PDF / Word 永久免费无水印导出**：提供 12 套单双栏模板，标注了每套模板在网申系统（ATS）里的解析风险，导出前可预览 PDF 纯文本提取顺序；
  > 3. **拆出了几个开箱即用的纯本地求职小工具**：PDF 文字层 ATS 检查、简历七维体检打分、JD 关键词匹配、纯前端 Canvas 简历证件照一寸/二寸换底色（照片不上传服务器）；
  > 4. **AI 能力按需自备密钥**：支持 10 家模型服务商与本地 Ollama，不加价订阅，无密钥也能完整免费使用编辑器、本地体检与全部导出。

### 2. V2EX（分享创造节点） / Linux.do 首发帖

- **标题**：`做了一个免注册、纯本地运行的免费简历工具：PDF/Word 无水印导出 + ATS 文字层检测 + 本地证件照换底`
- **正文要点**：
  - 链接：`https://resume.esaylab.com/?utm_source=v2ex`（发 Linux.do 换 `?utm_source=linuxdo`）
  - 附 3 张真实截图：三栏编辑器+实时预览、本地 PDF 文字层 ATS 检测页 `/tools/ats-pdf-checker`、证件照本地换底页 `/tools/resume-photo`。
  - 坦诚说明技术栈（Next.js 16 + Tiptap v3 + `@react-pdf/renderer` + `docx` + `pdfjs-dist` + 自托管 Tesseract OCR + `node:sqlite`）和隐私边界（公开页与工作台物理隔离根文档、内置最近 20 条网络请求检查器）。
  - 引导反馈：欢迎大家把旧 PDF 扔进 `/tools/ats-pdf-checker` 测一下自己的简历有没有双栏串行或乱码，有 Bug 直接回帖或提 Issue。

### 3. 掘金 / 少数派 / 知乎长文选题（兼顾搜索与 GEO 语料源）

- **掘金技术向文章**：《纯前端做完一套简历编辑器：PDF 真实文字层、浏览器本地 OCR、ATS 文本提取与 Canvas 证件照换底实践》（附源码仓库与在线工具体验地址 `?utm_source=juejin`）。
- **少数派 / 知乎实操向文章**：《投简历为什么总已读不回？实测 12 套简历版式的网申（ATS）文字提取顺序，顺便整理免费无水印做简历的方法》（客观展示单栏 vs 双栏文本提取差异，引导使用 `?utm_source=zhihu` / `?utm_source=sspai`）。
- **牛客网（春招/暑期实习大本营）**：《考研转春招 / 27 届暑期实习：整理了 30 个岗位简历范文与免费无水印导出 Word/PDF 的本地工具》（附 `?utm_source=nowcoder`）。

---

## 三、小红书 / B 站高搜索意图图文与短视频脚本（10 个可直接拍）

小红书正文避免直接放外链，在首图固定角标展示中文检索名 **「Easy Resume AI 简历陪练」**，评论区置顶提示“浏览器搜 Easy Resume 简历 或访问简介页入口”，配合知乎/B站承接直接搜索流量。

| 序号 | 瞄准的高搜索关键词 | 标题方向 | 画面/图文演示重点 | 对应站内落地页 |
|---:|---|---|---|---|
| 1 | 免费简历制作网站 / 导出收费避雷 | 写完简历导出要开会员？这个免费网站 PDF 和 Word 都能直接无水印导出 | 15 秒录屏：免注册打开 → 换模板 → 一键导出无水印 `.pdf` 和 `.docx` | `/tools/word-resume` |
| 2 | ATS 简历检测 / 已读不回 | 投了 80 份简历没回音？先用这个免费工具查查你的 PDF 是不是乱码或串行 | 拖入双栏 PDF 演示文字串行 vs 单栏清晰顺序 | `/tools/ats-pdf-checker` |
| 3 | 简历证件照换底免费 | 别再花 19.9 给简历证件照换底了！纯本地浏览器免费换白蓝红底、不上传照片 | 实拍上传照片 → 一键切一寸蓝底/白底 → 无水印下载 JPG | `/tools/resume-photo` |
| 4 | 简历空话 / 简历怎么改 | 把简历贴进去 1 秒揪出「赋能、闭环、抓手」空话，还能免费存体检成绩单 | 演示 `/tools/resume-score` 粘贴经历出分 + 保存脱敏成绩单长图 | `/tools/resume-score` |
| 5 | JD 关键词匹配 / 针对性改简历 | 海投没面试？把岗位 JD 和简历放一起，免费查出漏了哪几个高频关键词 | 演示 `/tools/jd-keyword-match` 标出已命中与缺失关键词 | `/tools/jd-keyword-match` |
| 6 | 考研转春招简历 | 考研结束转春招没实习怎么写简历？整理了免费可直接套用的春招范文模板 | 展示考研转春招范文结构 + 一键载入改写 | `/resume-examples/postgrad-spring-job` |
| 7 | 大学生暑期实习简历 | 大二大三零实习怎么写第一份暑期实习简历？把社团和课程项目这样改 | 对照展示“负责日常工作”改写为量化数据句 | `/resume-examples/summer-intern` |
| 8 | 国企简历模板 Word | 投国企银行被要求传 Word 简历？8 套端正单栏模板免费在线排完直接出 docx | 展示典雅宋体模板 + 导出可编辑 `.docx` | `/resume-examples/soe-civil-service` |
| 9 | 简历发 PDF 还是 Word | 投简历到底发 PDF 还是 Word？5 种常见投递场景一次说清 | 表格对比官网网申、邮箱直投、BOSS、猎头与国企 | `/guides/resume-pdf-or-word` |
| 10 | 简历超出一页怎么办 | 简历多出三行变两页别硬调 8 号字！按这个顺序删减 3 分钟收进一页纸 | 演示编辑器一键自动一页纸与删减顺序 | `/guides/one-page-resume` |

---

## 四、免费工具导航站与开源榜单提交清单（外链底座）

统一提交 URL：`https://resume.esaylab.com/?utm_source=nav`（纯工具导航站可直接提交主域 `https://resume.esaylab.com` 以最大化传递主域外链权重）：

- **中文效率与小众软件媒体**：小众软件（appinn.com）、异次元软件世界（iplaysoft.com）、反斗软件、奔跑中的奶酪、少数派精选工具、爱范儿/AppSo 自荐
- **国内 AI 与工具导航**：AIbase（aibase.com）、Toolify（toolify.ai）、AI 工具集（ai-bot.cn）、AINav、独立开发者导航（indiehacker / indie.cn）、HelloGitHub（适合开源项目月刊自荐）
- **GitHub 生态**：在仓库 `Edifier-Ai/EasyResume` 补全 GitHub Topics（`resume-builder`、`ats`、`local-first`、`nextjs`、`docx`、`chinese-resume`、`open-source`）与 Release 说明，并向 `awesome-resume` / `awesome-selfhosted` 等开源合集提交合规 PR。
