import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Bot,
  Clock3,
  Database,
  KeyRound,
  Share2,
  ShieldCheck,
} from "lucide-react";
import { PrivacyClient } from "@/components/privacy/PrivacyClient";
import { Brand } from "@/components/shared/Brand";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { Button } from "@/components/ui/button";
import { SiteFooter } from "@/components/home/landing/Closing";
import { seoPage } from "@/lib/seo";
import { Byline } from "@/components/content/ContentPage";
import {
  API_KEY_FIRST_MENTION,
  KEY_REQUIRED_FEATURES,
  PREVIEW_MODE_LABEL,
} from "@/lib/copy";
import { MAX_AI_REQUEST_RECORDS } from "@/lib/privacy";
import { SITE_NAME, getStaticRouteLastModified } from "@/lib/site";
import { WORKSPACE_EVENT_CATALOG } from "@/lib/workspaceEvents";

const KEY_FEATURE_LIST = KEY_REQUIRED_FEATURES.map((f) => f.name).join("、");
const EVENT_COUNT = WORKSPACE_EVENT_CATALOG.length;

/**
 * /privacy（位于 (workspace) 根文档以彻底卸载第三方统计脚本）。
 */
export const metadata = seoPage({
  title: "隐私政策",
  description:
    `Easy Resume 隐私政策：简历、投递看板与设置默认仅保存在当前浏览器，服务端不保存简历。支持查看 ${EVENT_COUNT} 项可关闭的匿名次数统计公示与最近 20 条网络请求检查器。`,
  path: "/privacy",
  ogDescription:
    "简历数据仅存当前浏览器，服务端不留存简历；公开分享支持自定义有效期与访问密码。可在线核对本机存储、匿名统计与每次外发请求。",
  keywords: ["隐私政策", "本地保存", "简历数据安全", "个人 API 密钥", "请求检查器"],
});

export default function PrivacyPage() {
  const updated = getStaticRouteLastModified("/privacy");
  return (
    <div className="flex min-h-screen flex-col">
      {/* 顶部导航（独立文档，不加载第三方统计） */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur print:hidden">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4">
          <Brand />
          <nav aria-label="隐私页导航" className="flex items-center gap-1">
            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
              <Link href="/">返回首页</Link>
            </Button>
            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
              <Link href="/settings">设置</Link>
            </Button>
            <ThemeToggle />
            <Button size="sm" asChild className="ml-1">
              <Link href="/dashboard">
                我的简历 <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* 静态隐私政策（唯一完整本地存储说明） */}
        <article className="mx-auto max-w-2xl px-4 pb-4 pt-12 sm:pt-16">
          <div className="flex items-center gap-2 text-primary">
            <ShieldCheck className="size-5" />
            <span className="text-sm font-semibold">隐私优先 · 透明可查</span>
          </div>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            隐私政策
          </h1>
          <p className="mt-3 leading-relaxed text-foreground/85">
            在 {SITE_NAME} 中，
            <strong className="text-foreground">
              你的简历、投递记录、体检历史与个人设置默认只保存在当前浏览器，本站服务器不保存简历。
            </strong>
            下方列出了全部联网场景，并提供本机存储清单与最近 {MAX_AI_REQUEST_RECORDS} 条网络请求检查器。
          </p>
          <div className="mt-5">
            <Byline
              updated={updated}
              method="数据流向以下方检查器记录与实际网络请求为准"
            />
          </div>

          {/* 数据存储位置 */}
          <section className="mt-10">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Database className="size-5 text-primary" /> 数据存储在哪里
            </h2>
            <div className="mt-3 space-y-3 leading-relaxed text-foreground/90">
              <p>
                无需注册账号。在线编辑、切换 12 套模板、本地七维体检、JD 关键词匹配与全格式导出全部在浏览器本地完成，不会向服务器上传简历内容。
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
                <li>简历正文、首筛历史、体检分数趋势、撤销历史、投递看板与陪练记录：保存在当前浏览器本地存储空间。</li>
                <li>界面主题、分栏宽度与统计开关等偏好：保存在当前浏览器本地配置中。</li>
                <li>
                  {API_KEY_FIRST_MENTION}：仅保存在当前浏览器；调用预设服务商时仅用于当次请求中转，服务器不记录、不保存。
                </li>
              </ul>
            </div>
          </section>

          {/* 调用 AI 模型时发送什么 */}
          <section className="mt-10">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Bot className="size-5 text-primary" /> 调用 AI 模型时发送什么
            </h2>
            <div className="mt-3 space-y-3 leading-relaxed text-foreground/90">
              <p>
                仅当你配置了个人 API 密钥并主动使用 {KEY_REQUIRED_FEATURES.length} 项 AI 功能（{KEY_FEATURE_LIST}）时，才会发送当前任务所需文本。
                未配置密钥时仅在本地展示{PREVIEW_MODE_LABEL}，不向任何模型服务商发请求。
              </p>
              <p>
                发送前，浏览器会自动移除隐藏模块与联系方式（姓名、邮箱、电话、出生日期等），并替换正文中的敏感号码：
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
                <li>
                  <strong className="text-foreground">预设模型服务商（官方接口中转，不保存记录）</strong>：
                  因浏览器直连安全限制，请求经本站中转到你选择的官方模型服务商；密钥、简历内容与返回结果均不记录、不保存。
                </li>
                <li>
                  <strong className="text-foreground">自定义接口（浏览器直连）</strong>：
                  请求从浏览器直接发往你填写的地址（如本机 Ollama 或第三方中转），不经过 {SITE_NAME} 服务器。
                </li>
              </ul>
              <p>
                每次 AI 请求与功能次数统计都会记录在下方「网络请求检查器」（保留最近 {MAX_AI_REQUEST_RECORDS} 条），可随时展开查看、复制或导出。
              </p>
            </div>
          </section>

          {/* 哪些操作会联网 */}
          <section className="mt-10">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <BarChart3 className="size-5 text-primary" /> 哪些操作会联网？
            </h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed text-muted-foreground">
              <li>
                <strong className="text-foreground">全站匿名功能与漏斗统计（可随时关闭）</strong>：
                默认经同源路径 <code className="rounded bg-muted px-1">/api/events</code> 与{" "}
                <code className="rounded bg-muted px-1">/_ph</code>（转发至 PostHog EU）记录{" "}
                {EVENT_COUNT} 项白名单操作、脱敏路径（不含简历 ID 与分享口令）及编辑器前台可见停留时长；
                已禁用录屏与自动点击/表单捕获，不收集简历正文、文档名、联系方式或个人资料。
                可在下方开关或{" "}
                <Link href="/settings#analytics-setting" className="text-primary hover:underline">
                  设置页
                </Link>{" "}
                一键关闭，并自动遵循浏览器「请勿追踪」设置。
              </li>
              <li>
                <strong className="text-foreground">公开内容页百度统计</strong>：
                仅在中文首页、模板库与写作指南等公开阅读页运行；进入我的简历、编辑器、设置、分享页或本页时会彻底卸载百度统计脚本。
              </li>
              <li>
                <strong className="text-foreground">GitHub 公开贡献图（可选）</strong>：
                仅当你在「基本信息」填写 GitHub 用户名并开启展示时，浏览器直连{" "}
                <code className="rounded bg-muted px-1">api.github.com</code> 拉取公开提交日历；未开启则不联网。
              </li>
              <li>
                <strong className="text-foreground">AI 模型服务商</strong>：
                仅在你主动运行 AI 功能时接收脱敏后的任务内容，服务商与密钥由你自行选择。
              </li>
            </ul>
          </section>

          {/* 公开分享报告 */}
          <section className="mt-10">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Share2 className="size-5 text-primary" /> 主动分享报告时会保存什么
            </h2>
            <div className="mt-3 space-y-3 leading-relaxed text-foreground/90">
              <p>
                当你主动点击「分享报告」时，服务器仅保存一份脱敏后的首筛报告（含明确标注的{PREVIEW_MODE_LABEL}）或本地体检报告卡。
                分享页只包含评语、关键词与维度得分，不包含简历正文、姓名、联系方式或修改建议原文。
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
                <li className="flex items-start gap-2">
                  <Clock3 className="mt-0.5 size-4 shrink-0" />
                  <span>
                    保存期限与保护：默认 30 天（发布时可选 7 / 30 / 90 天），到期自动清理；支持设置访问密码与增强隐藏联系方式。
                  </span>
                </li>
                <li>
                  首次发布分享链接后，本机页面才会出现「我的分享」管理入口，用于复制链接、查看剩余有效期或提前撤回。
                </li>
                <li>
                  提前撤回依赖当前浏览器的撤回权限。如果一键清空了本机全部数据，将失去从界面提前撤回未过期链接的权限，建议先撤回再清除。
                </li>
                <li>
                  早期发布的旧格式链接不支持提前撤回，会在到期后自动删除；所有分享页均不进入搜索引擎公开索引。
                </li>
              </ul>
            </div>
          </section>

          {/* 控制权 */}
          <section className="mt-10">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <KeyRound className="size-5 text-primary" /> 你对数据的控制权
            </h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed text-muted-foreground">
              <li>
                随时在我的简历或{" "}
                <Link href="/settings" className="text-primary hover:underline">
                  设置页
                </Link>{" "}
                导出完整备份文件，并支持按新建、合并或覆盖方式重新导入。
              </li>
              <li>随时在下方关闭匿名次数统计，或一键清空当前浏览器的全部本地数据。</li>
              <li>在原发布浏览器中随时撤回未过期的公开分享链接。</li>
            </ul>
          </section>
        </article>

        {/* 现场自查工具区 */}
        <div className="mt-12 border-t border-border">
          <div className="mx-auto max-w-2xl px-4 pt-8">
            <h2 className="text-xl font-bold">本机数据与网络请求自查</h2>
          </div>
          <PrivacyClient embedded />
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
