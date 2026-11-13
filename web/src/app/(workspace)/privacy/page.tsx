import { Database, Share2, Bot, KeyRound, Clock3, ShieldCheck } from "lucide-react";
import { PrivacyClient } from "@/components/privacy/PrivacyClient";
import { seoPage } from "@/lib/seo";
import { Byline } from "@/components/content/ContentPage";
import { SITE_NAME } from "@/lib/site";

/**
 * /privacy（P0 §隐私页拆分）。
 *
 * 拆成两层：
 * 1. 静态隐私政策（本文件，Server Component，可索引、可引用）——
 *    清晰 H1、数据流向、服务商、保存期限、更新时间，供搜索与引用。
 * 2. 本地数据检查器（PrivacyClient，Client Component）——
 *    保留原有的「本机存储清单 / 网络请求检查器 / 一键清除」自证工具。
 *
 * 该页可索引（canonical /privacy），让隐私承诺成为可被搜索与 AI 引用的公开声明。
 */
export const metadata = seoPage({
  title: "隐私政策",
  description:
    "Easy Resume 隐私政策：Local First，简历数据只存浏览器 IndexedDB，服务端零持久化（分享快照脱敏、30 天自动删除）。AI 调用使用无状态转发或自定义接口直连。含数据流向、服务商、保存期限与本地数据自查工具。",
  path: "/privacy",
  ogDescription:
    "Local First：简历数据只存你的浏览器，服务端零持久化。分享快照脱敏、30 天自动删除。可在线自查本机存储与每次 AI 请求。",
  keywords: ["隐私政策", "Local First", "简历数据安全", "BYOK", "数据本地存储"],
});

const UPDATED = "2026-11-13";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen">
      {/* ── 静态隐私政策（可索引） ─────────────────────────── */}
      <article className="mx-auto max-w-2xl px-4 pb-4 pt-12 sm:pt-16">
        <div className="flex items-center gap-2 text-primary">
          <ShieldCheck className="size-5" />
          <span className="text-sm font-semibold">隐私优先 · Local First</span>
        </div>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
          隐私政策
        </h1>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          {SITE_NAME} 是一款 Local First 的简历工具。我们的核心承诺只有一句：
          <strong className="text-foreground">你的简历数据默认只存在你自己的浏览器里，
          我们的服务器不保存你的简历。</strong>本页说明数据如何流动、经过哪些服务商、
          保存多久，并提供可在线自查的工具。
        </p>
        <div className="mt-5">
          <Byline updated={UPDATED} method="数据流向以下方代码与实际网络请求为准，可用检查器实测" />
        </div>

        {/* 数据流向 */}
        <section className="mt-10">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <Database className="size-5 text-primary" /> 数据存储在哪里
          </h2>
          <div className="mt-3 space-y-3 leading-relaxed text-foreground/90">
            <p>
              你的简历、首筛历史、体检快照、设置与 API Key，全部存储在你浏览器的
              <strong> IndexedDB 与 localStorage</strong> 中；本地编辑与规则体检不经过我们的服务器。
              没有账号体系，也没有云端简历数据库。
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
              <li>简历、首筛报告、体检快照 → 浏览器 IndexedDB（库名 easy-resume）</li>
              <li>编辑器分栏宽度、主题等界面偏好 → 浏览器 localStorage</li>
              <li>API Key（BYOK）→ 只持久化在本机；调用预设模型时随单次请求经过无状态代理，不留存</li>
            </ul>
          </div>
        </section>

        {/* 数据流向：AI 调用 */}
        <section className="mt-10">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <Bot className="size-5 text-primary" /> AI 调用时的数据流向
          </h2>
          <div className="mt-3 space-y-3 leading-relaxed text-foreground/90">
            <p>
              只有你主动运行真实 AI 能力时，才会把任务所需的简历内容发给大语言模型；首筛、深度体检等任务可能发送完整简历。根据模型配置，有两种通道：
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
              <li>
                <strong className="text-foreground">预设模型</strong>：
                请求经 {SITE_NAME} 的 <code>/api/llm</code> 转发到模型商，
                用于兼容不开放浏览器跨域的接口；<strong>Key、简历与响应均不保存</strong>（无状态、用完即走）。
              </li>
              <li>
                <strong className="text-foreground">自定义 OpenAI 兼容接口</strong>：
                请求从浏览器直接发往你填写的 Base URL，是否可用取决于该接口是否允许浏览器跨域访问。
              </li>
            </ul>
            <p>
              每次 AI 调用实际发送的内容，都可在下方「网络请求检查器」中逐条查看、
              复制与导出，口说无凭、以请求为准。
            </p>
          </div>
        </section>

        {/* 服务商与访问统计 */}
        <section className="mt-10">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <KeyRound className="size-5 text-primary" /> 涉及的外部服务与访问统计
          </h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed text-muted-foreground">
            <li>
              <strong className="text-foreground">大语言模型服务商</strong>：
              仅在你主动运行真实 AI 时接收任务所需内容，可能包括完整简历；BYOK 模式下由你自选。
            </li>
            <li>
              <strong className="text-foreground">托管与 CDN（部署平台）</strong>：
              承载页面与分享快照的读写，不接触你的本地简历数据。
            </li>
            <li>
              <strong className="text-foreground">公开页面访问计数</strong>：
              首页和公开内容页会向本站发送一个不含正文的同源计数请求；编辑器、简历列表、
              设置和分享链接不会发送。该请求不读取
              localStorage、IndexedDB、API Key、查询参数或来源页。该同源请求的最小访问日志
              只记录固定页面分类、请求时间、响应状态与耗时，用于聚合计数，不记录 IP 与 User-Agent；
              不记录具体路径、查询串或来源页。
            </li>
            <li>
              <strong className="text-foreground">百度统计</strong>：
              仅在正式域名的生产环境公开内容页加载，用于了解访问趋势；编辑器、简历列表、设置、分享页及本隐私检查页不加载。跨入这些页面时会重新加载文档，卸载统计脚本。本地开发、自动化浏览器、开启 Do Not Track 的浏览器以及带查询参数或片段的访问不参与统计。浏览器会按百度统计机制向
              百度发送公开页面地址、来源页、设备与网络等访问数据；关闭自动页面与点击采集，仅主动上报白名单内的公开页面路径。本站不会主动把简历正文、
              IndexedDB 数据或 API Key 作为统计参数发送。
            </li>
          </ul>
        </section>

        {/* 分享快照 + 保存期限 */}
        <section className="mt-10">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <Share2 className="size-5 text-primary" /> 唯一的例外：分享快照
          </h2>
          <div className="mt-3 space-y-3 leading-relaxed text-foreground/90">
            <p>
              当你<strong>主动</strong>点击「分享报告」时，服务端会暂存一份
              <strong>脱敏</strong>的报告 JSON：只含各招聘视角的评语、关键词与分数，
              <strong>不含</strong>简历正文与姓名。
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
              <li className="flex items-start gap-2">
                <Clock3 className="mt-0.5 size-4 shrink-0" />
                保存期限：自发布起 30 天，到期自动删除，说删就删。
              </li>
              <li>
                新版分享可在原发布浏览器的「我的分享」中提前撤回，立即失效。
              </li>
              <li>
                历史 6 位旧链接未生成独立撤回凭证。为了不再把公开读码当作删除凭证，
                这类旧链接无法提前撤回，只会按原承诺在发布 30 天后自动删除。
              </li>
              <li>分享页对搜索引擎 noindex，不作为公开页面被收录。</li>
            </ul>
          </div>
        </section>

        {/* 你的权利 */}
        <section className="mt-10">
          <h2 className="text-xl font-bold">你对数据的完全控制</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed text-muted-foreground">
            <li>随时导出全部数据（JSON），可重新导入。</li>
            <li>一键清除本浏览器里的全部本地数据（下方工具）。</li>
            <li>
              用原发布浏览器撤回新版分享快照，使其立即失效；历史 6 位旧链接依上述
              30 天到期策略处理。
            </li>
          </ul>
          <p className="mt-3 text-sm text-muted-foreground">
            本政策更新时会同步修改上方「更新于」日期。政策主体为静态声明，
            下方的本地数据检查器为交互工具，用于现场自证上述承诺。
          </p>
        </section>
      </article>

      {/* ── 本地数据检查器（自证工具，保留原实现） ─────────────── */}
      <div className="mt-12 border-t border-border">
        <div className="mx-auto max-w-2xl px-4 pt-8">
          <h2 className="text-xl font-bold">本地数据检查器</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            口说无凭——用下面的工具现场核对本机存了什么、每次 AI 调用发了什么。
          </p>
        </div>
        <PrivacyClient embedded />
      </div>
    </div>
  );
}
