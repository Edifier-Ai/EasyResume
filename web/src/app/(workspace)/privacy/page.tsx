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

const KEY_FEATURE_LIST = KEY_REQUIRED_FEATURES.map((f) => f.name).join("、");

/**
 * /privacy（位于 (workspace) 根文档以彻底卸载第三方统计脚本）。
 */
export const metadata = seoPage({
  title: "隐私政策",
  description:
    "Easy Resume 隐私政策：简历、投递看板与设置默认仅保存在当前浏览器，服务端不保存简历。支持查看 11 项可关闭的匿名次数统计公示与最近 20 条网络请求检查器。",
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
            {SITE_NAME} 采用本机优先架构。
            <strong className="text-foreground">
              你的简历、投递记录、体检历史与个人配置默认只保存在当前浏览器本地，本站服务器不建立云端简历库。
            </strong>
            本页用通俗语言说明数据去向、保存期限与匿名计数规则，并在下方提供可现场核对的检查器。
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
                  {API_KEY_FIRST_MENTION}：仅保存在当前浏览器；调用预设服务商时随当次请求临时转发，用完即丢不落盘。
                </li>
              </ul>
            </div>
          </section>

          {/* 大模型调用流向与自动脱敏 */}
          <section className="mt-10">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Bot className="size-5 text-primary" /> 大模型调用流向与自动脱敏
            </h2>
            <div className="mt-3 space-y-3 leading-relaxed text-foreground/90">
              <p>
                仅当你配置了个人 API 密钥并主动使用 {KEY_REQUIRED_FEATURES.length} 项大模型功能（{KEY_FEATURE_LIST}）时，才会发送任务所需内容。
                未配置密钥时仅在本地展示{PREVIEW_MODE_LABEL}，不会向任何模型服务商发请求。
              </p>
              <p>
                发送前，浏览器会自动剥离隐藏的模块与联系方式（姓名、邮箱、电话、出生日期等），并对正文中的敏感号码做占位替换。根据所选服务商分为两种通道：
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
                <li>
                  <strong className="text-foreground">预设模型服务商（本站临时转发）</strong>：
                  因浏览器直连安全限制，请求经本站中转接口发往你选择的官方模型商；密钥、简历内容与模型返回均不记录、不保存。
                </li>
                <li>
                  <strong className="text-foreground">自定义兼容接口（浏览器直连）</strong>：
                  请求从浏览器直接发往你填写的地址（含本机模型或自建服务），不经过 {SITE_NAME} 服务器。
                </li>
              </ul>
              <p>
                上述请求及工作台匿名计数事件均会记录在下方的「网络请求检查器」（保留最近 {MAX_AI_REQUEST_RECORDS} 条），支持逐条展开查看、复制与导出。
              </p>
            </div>
          </section>

          {/* 外部服务与统计口径 */}
          <section className="mt-10">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <BarChart3 className="size-5 text-primary" /> 匿名纯计数统计与外部服务
            </h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed text-muted-foreground">
              <li>
                <strong className="text-foreground">工作台纯计数匿名事件统计（可随时关闭）</strong>：
                默认仅统计 11 项基础功能（如新建、导入、体检、导出、分享）的每日总次数，严禁采集简历正文、文档名、联系方式、IP、浏览器指纹或任何个人标识。
                你可以在下方开关或{" "}
                <Link href="/settings#analytics-setting" className="text-primary hover:underline">
                  设置页
                </Link>{" "}
                一键关闭，且自动尊重浏览器「请勿追踪」设置。
              </li>
              <li>
                <strong className="text-foreground">公开内容页访问统计</strong>：
                仅在首页、模板库与写作指南等公开阅读页运行，用于了解整体阅读趋势；进入我的简历、编辑器、设置、分享页或本隐私页时会彻底卸载第三方统计脚本。
              </li>
              <li>
                <strong className="text-foreground">GitHub 公开贡献图（可选）</strong>：
                仅当你在「基本信息」主动填写 GitHub 用户名并开启展示时，浏览器直连{" "}
                <code className="rounded bg-muted px-1">api.github.com</code> 拉取公开提交日历；未开启则零请求。
              </li>
              <li>
                <strong className="text-foreground">大语言模型服务商</strong>：
                仅在你主动调用大模型能力时接收脱敏后的任务内容，服务商与密钥完全由你自选。
              </li>
            </ul>
          </section>

          {/* 公开分享快照 */}
          <section className="mt-10">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Share2 className="size-5 text-primary" /> 服务端唯一留存：主动发布的脱敏分享
            </h2>
            <div className="mt-3 space-y-3 leading-relaxed text-foreground/90">
              <p>
                当你主动点击「分享报告」时，服务端仅保存一份脱敏后的首筛报告（含明确标注的{PREVIEW_MODE_LABEL}）或本地体检分报告卡。
                快照只包含评语、关键词与维度分数，不包含简历正文、姓名、联系方式或修改建议原文。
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
                导出完整 JSON 备份，并支持以新建、合并或覆盖方式重新导入。
              </li>
              <li>随时在下方一键关闭匿名次数统计，或一键清空本浏览器的全部本地数据。</li>
              <li>在原发布浏览器中随时撤回未过期的公开分享链接。</li>
            </ul>
          </section>
        </article>

        {/* 现场自查工具区 */}
        <div className="mt-12 border-t border-border">
          <div className="mx-auto max-w-2xl px-4 pt-8">
            <h2 className="text-xl font-bold">匿名统计公示、本机清单与请求检查器</h2>
            <p className="mt-1.5 text-sm text-foreground/80">
              使用下方工具现场核对匿名计数事件清单、本机保存条目以及最近 {MAX_AI_REQUEST_RECORDS} 条实际外发记录。
            </p>
          </div>
          <PrivacyClient embedded />
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
