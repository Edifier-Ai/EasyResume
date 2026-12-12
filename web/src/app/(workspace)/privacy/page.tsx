import Link from "next/link";
import { Database, Share2, Bot, KeyRound, Clock3, ShieldCheck, ArrowRight } from "lucide-react";
import { PrivacyClient } from "@/components/privacy/PrivacyClient";
import { Brand } from "@/components/shared/Brand";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { Button } from "@/components/ui/button";
import { SiteFooter } from "@/components/home/landing/Closing";
import { seoPage } from "@/lib/seo";
import { Byline } from "@/components/content/ContentPage";
import { SITE_NAME, getStaticRouteLastModified } from "@/lib/site";

/**
 * /privacy（位于 (workspace) 根文档以彻底卸载第三方统计脚本）。
 * 同时补齐返回首页与进入工作台的顶部导航与页脚，避免公开入口落入无导航孤岛。
 */
export const metadata = seoPage({
  title: "隐私政策",
  description:
    "Easy Resume 隐私政策：数据默认只存在当前浏览器本地，服务端不保存简历（主动分享的脱敏快照 30 天自动删除）。AI 调用前自动剥离隐藏字段与联系方式，支持内置检查器随时核对。",
  path: "/privacy",
  ogDescription:
    "简历数据只存你的浏览器，服务端不留存简历；分享快照脱敏且 30 天自动删除。可在线自查本机存储与每次 AI 请求。",
  keywords: ["隐私政策", "本地优先", "简历数据安全", "自备密钥", "数据本地存储"],
});

export default function PrivacyPage() {
  const updated = getStaticRouteLastModified("/privacy");
  return (
    <div className="flex min-h-screen flex-col">
      {/* 顶部导航（不加载第三方统计） */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur print:hidden">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4">
          <Brand />
          <nav aria-label="隐私页导航" className="flex items-center gap-1">
            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
              <Link href="/">返回首页</Link>
            </Button>
            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
              <Link href="/settings">AI 设置</Link>
            </Button>
            <ThemeToggle />
            <Button size="sm" asChild className="ml-1">
              <Link href="/dashboard">
                进入工作台 <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* ── 静态隐私政策（可索引） ─────────────────────────── */}
        <article className="mx-auto max-w-2xl px-4 pb-4 pt-12 sm:pt-16">
          <div className="flex items-center gap-2 text-primary">
            <ShieldCheck className="size-5" />
            <span className="text-sm font-semibold">隐私优先 · 本地保存</span>
          </div>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            隐私政策
          </h1>
          <p className="mt-3 leading-relaxed text-muted-foreground">
            {SITE_NAME} 是一款数据默认保存在你本机的简历工具。我们的核心承诺只有一句：
            <strong className="text-foreground">你的简历数据默认只存在你自己的浏览器里，
            我们的服务器不保存你的简历。</strong>本页用通俗语言说明数据如何流动、经过哪些外部服务、
            保存多久，并提供可现场核对的自查工具。
          </p>
          <div className="mt-5">
            <Byline updated={updated} method="数据流向以下方代码与实际网络请求为准，可用检查器实测" />
          </div>

          {/* 数据流向 */}
          <section className="mt-10">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Database className="size-5 text-primary" /> 数据存储在哪里
            </h2>
            <div className="mt-3 space-y-3 leading-relaxed text-foreground/90">
              <p>
                你的简历、首筛历史、追问/陪练记录、界面偏好与个人 API 密钥，全部保存在当前浏览器的本地存储空间
                （浏览器数据库与轻量本地配置）中；在线编辑、换模板与本地七维体检完全不经过我们的服务器。
                没有账号体系，也没有云端简历数据库。
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
                <li>简历正文、首筛报告、AI 追问与陪练记录 → 浏览器本地数据库（IndexedDB，库名 easy-resume）</li>
                <li>分栏宽度、主题与引导状态等界面偏好 → 浏览器轻量配置（localStorage）</li>
                <li>个人 API 密钥 → 仅保存在你当前浏览器；调用预设服务商时随当次请求经本站接口临时中转，用完即丢不落盘</li>
              </ul>
            </div>
          </section>

          {/* 数据流向：AI 调用 */}
          <section className="mt-10">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Bot className="size-5 text-primary" /> AI 调用时的数据流向与自动脱敏
            </h2>
            <div className="mt-3 space-y-3 leading-relaxed text-foreground/90">
              <p>
                只有你主动触发真实 AI 功能（5 种招聘视角首筛、二/三轮追问、深度体检、对话改写、单条润色或导入增强）时，
                才会把任务所需内容发给大语言模型。发送前，浏览器会<strong>默认剥离你隐藏的模块与联系方式</strong>（邮箱、手机、出生日期、姓名等），
                并对正文里的敏感号码做可逆占位替换。根据配置不同，有两种发送通道：
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
                <li>
                  <strong className="text-foreground">预设模型服务商（本站临时中转）</strong>：
                  请求经 {SITE_NAME} 的 <code>/api/llm</code> 转发到你选择的官方模型商，
                  用于解决浏览器跨域限制；<strong>密钥、简历内容与模型返回均不记录、不保存</strong>。
                </li>
                <li>
                  <strong className="text-foreground">自定义兼容接口（浏览器直连）</strong>：
                  请求从你的浏览器直接发往你填写的接口地址，不经过 {SITE_NAME} 服务器，是否可用取决于目标服务是否允许浏览器直连。
                </li>
              </ul>
              <p>
                全部真实 AI 请求都会统一记录在下方的「网络请求检查器」里，你可以逐条展开查看、复制与导出实际发送内容。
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
                仅在你主动运行真实 AI 功能时接收脱敏后的任务内容；模型商与密钥完全由你自选与控制。
              </li>
              <li>
                <strong className="text-foreground">GitHub 公开接口（可选）</strong>：
                仅当你在「基本信息」中主动填写 GitHub 用户名并开启贡献图展示时，浏览器会直接请求{" "}
                <code>api.github.com</code>（或你配置的公开接口）拉取公开提交日历；未开启则零请求。
              </li>
              <li>
                <strong className="text-foreground">本站服务器</strong>：
                仅承载静态页面、预设模型的临时无状态转发以及你主动创建的脱敏分享快照，不接触你未分享的本地简历。
              </li>
              <li>
                <strong className="text-foreground">公开页面访问计数</strong>：
                首页与公开指南页会向本站发送不含正文的同源计数请求；工作台、编辑器、设置页、分享页与本隐私页不发送。
                最小访问日志只记录固定页面分类、时间、状态与耗时，不记录 IP、User-Agent、查询参数或简历内容。
              </li>
              <li>
                <strong className="text-foreground">百度统计</strong>：
                仅在正式域名的公开内容页加载，用于了解整体访问趋势；进入工作台、编辑器、设置、分享页或本隐私页时会重新加载独立根文档，彻底卸载统计脚本。
                本地开发、自动化浏览器、开启「请勿追踪（Do Not Track）」以及带 <code>?audit=1</code> 审计参数的访问均不参与统计；关闭自动点击采集，仅主动上报白名单内的公开路径，绝不上报简历正文、本地数据或 API 密钥。
              </li>
            </ul>
          </section>

          {/* 分享快照 + 保存期限 */}
          <section className="mt-10">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Share2 className="size-5 text-primary" /> 唯一的例外：公开分享快照
            </h2>
            <div className="mt-3 space-y-3 leading-relaxed text-foreground/90">
              <p>
                当你<strong>主动</strong>点击「分享报告」时，服务端会暂存一份
                <strong>脱敏</strong>的首筛报告：只含 5 种招聘视角的评语、关键词与分数，
                <strong>不含</strong>简历正文、姓名、联系方式、网址、GitHub 用户名或公司/学校名称。
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
                <li className="flex items-start gap-2">
                  <Clock3 className="mt-0.5 size-4 shrink-0" />
                  保存期限：自发布起 30 天，到期自动删除。
                </li>
                <li>
                  新版 12 位分享链接可在原发布浏览器的「我的分享」中提前撤回，立即失效。
                  请注意：如果一键清除了本机数据，将失去从界面提前撤回未过期链接的凭证，建议先撤回再清除。
                </li>
                <li>
                  历史 6 位旧链接未生成独立撤回凭证，因此无法提前撤回，会按原承诺在发布 30 天后自动删除。
                </li>
                <li>分享页对搜索引擎禁止收录（noindex），不会出现在公开搜索结果中。</li>
              </ul>
            </div>
          </section>

          {/* 你的权利 */}
          <section className="mt-10">
            <h2 className="text-xl font-bold">你对数据的完全控制</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed text-muted-foreground">
              <li>随时在工作台或编辑器将简历导出为 JSON 备份，并可重新导入。</li>
              <li>一键清除本浏览器里的全部本地数据（包含简历、首筛历史、追问/陪练记录、设置、界面偏好与密钥）。</li>
              <li>用原发布浏览器随时撤回未过期的公开分享链接。</li>
            </ul>
            <p className="mt-3 text-sm text-muted-foreground">
              本政策更新时会同步修改上方「更新于」日期。下方「本地数据检查器」可用于现场核对本机实际存储与每次 AI 外发请求。
            </p>
          </section>
        </article>

        {/* ── 本地数据检查器（自证工具） ─────────────── */}
        <div className="mt-12 border-t border-border">
          <div className="mx-auto max-w-2xl px-4 pt-8">
            <h2 className="text-xl font-bold">本地数据与请求检查器</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              口说无凭——用下面的工具现场核对本机存了什么、每次 AI 调用实际发了什么。
            </p>
          </div>
          <PrivacyClient embedded />
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
