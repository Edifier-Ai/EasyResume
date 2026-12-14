import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarDays, ExternalLink, Lock, UserRound, FlaskConical, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { JsonLd, articleJsonLd, breadcrumbJsonLd } from "@/lib/jsonld";
import { SITE_PROJECT_STORY_URL } from "@/lib/site";

/**
 * 内容页共享骨架（P1 SEO/GEO）。
 * 全部为 Server Component（无 "use client"）——静态文案直接 SSR，
 * 不增加 hydration 成本（P0 §性能基线的原则同样适用于内容页）。
 */

/** 页头：面包屑返回 + 品类徽章 + H1 + 副描述 */
export function ContentHero({
  badge,
  title,
  desc,
  back = { href: "/", label: "返回首页" },
}: {
  badge: string;
  title: string;
  desc?: string;
  back?: { href: string; label: string };
}) {
  return (
    <div className="border-b border-border bg-muted/30">
      <div className="mx-auto max-w-3xl px-4 pb-10 pt-10 sm:pt-14">
        <div>
          <Link
            href={back.href}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" /> {back.label}
          </Link>
        </div>
        <Badge variant="secondary" className="mt-3.5">{badge}</Badge>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        {desc ? <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">{desc}</p> : null}
      </div>
    </div>
  );
}

/** 区块标题 */
export function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-xl font-bold tracking-tight sm:text-2xl">{children}</h2>
  );
}

/**
 * GEO「直接答案」速览块（TL;DR）。
 * 放在 Byline 之后、正文之前：50–80 字直接给出该页核心问题的结论，
 * 是 AI 搜索/答案引擎引用率最高的格式。视觉上左侧竖线 + 图标 + 浅色底，
 * 与正文区分开，标注「直接回答」。
 */
export function Tldr({ children }: { children: React.ReactNode }) {
  return (
    <aside
      aria-label="核心结论"
      className="rounded-xl border border-primary/25 border-l-4 border-l-primary bg-primary/5 px-5 py-4"
    >
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
        <Zap className="size-3.5" /> 核心结论
      </p>
      <p className="mt-2 leading-relaxed text-foreground/90">{children}</p>
    </aside>
  );
}

/** 小节标题 */
export function SubTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="text-base font-semibold sm:text-lg">{children}</h3>;
}

/** 正文段落容器（统一排版节奏） */
export function Prose({ children }: { children: React.ReactNode }) {
  return <div className="space-y-4 leading-relaxed text-foreground/90">{children}</div>;
}

function resolveBreadcrumbs(path: string, title: string): { name: string; path: string }[] {
  const items: { name: string; path: string }[] = [{ name: "首页", path: "/" }];
  if (path.startsWith("/guides/")) {
    items.push({ name: "写作指南", path: "/guides" });
  } else if (path.startsWith("/resume-templates/")) {
    items.push({ name: "简历模板", path: "/resume-templates" });
  } else if (path.startsWith("/resume-examples/")) {
    items.push({ name: "简历范文", path: "/resume-examples" });
  } else if (path.startsWith("/tools/")) {
    items.push({ name: "免费工具箱", path: "/tools" });
  } else if (path.startsWith("/compare/")) {
    items.push({ name: "免费工具箱", path: "/tools" });
  }
  items.push({ name: title, path });
  return items;
}

/** GEO 署名条：作者 / 更新时间 / 测试方法（E-E-A-T 信号 + Article & BreadcrumbList JSON-LD） */
export function Byline({
  updated,
  method,
  author = "Easy Resume 团队",
  article,
}: {
  /** 最近更新时间（YYYY-MM-DD） */
  updated: string;
  /** 测试/产出方法一句话（支持内嵌 Next Link） */
  method?: React.ReactNode;
  author?: string;
  /**
   * 传入即在署名条旁注入 Article 与 BreadcrumbList JSON-LD（结构化数据统一出口）。
   * headline/path 与页面 H1、canonical 一致；datePublished/dateModified 用 updated。
   */
  article?: { title: string; path: string; desc?: string };
}) {
  return (
    <>
      {article ? (
        <JsonLd
          data={{
            "@graph": [
              articleJsonLd({
                headline: article.title,
                description: article.desc,
                author,
                date: updated,
                path: article.path,
              }),
              breadcrumbJsonLd(resolveBreadcrumbs(article.path, article.title)),
            ],
          }}
        />
      ) : null}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-lg border border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <UserRound className="size-3.5" /> 作者：{author}
        </span>
        <a
          href={SITE_PROJECT_STORY_URL}
          target="_blank"
          rel="author noopener noreferrer"
          className="inline-flex items-center gap-1.5 hover:text-foreground"
        >
          <ExternalLink className="size-3.5" /> 开源与作者说明
        </a>
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="size-3.5" /> 更新于 {updated}
        </span>
        {method ? (
          <span className="inline-flex items-start gap-1.5">
            <FlaskConical className="mt-0.5 size-3.5 shrink-0" />
            <span>{method}</span>
          </span>
        ) : null}
      </div>
    </>
  );
}

/** 页底 CTA：导流到我的简历（支持携带 ?template= / ?example= 上下文） */
export function ContentCta({
  title = "打开浏览器，免费制作简历",
  desc,
  href = "/dashboard",
  buttonLabel = "免费制作简历",
}: {
  title?: string;
  desc?: string;
  href?: string;
  buttonLabel?: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-gradient-to-b from-muted/50 to-muted/20 p-8 text-center">
      <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
      {desc ? <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">{desc}</p> : null}
      <Button size="lg" asChild className="mt-6 h-11 px-7 text-base">
        <Link href={href}>
          {buttonLabel} <ArrowRight className="size-4" />
        </Link>
      </Button>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        <Link href="/tools/resume-score" className="hover:text-foreground hover:underline">
          免费简历打分
        </Link>
        <span aria-hidden>·</span>
        <Link href="/tools/ats-pdf-checker" className="hover:text-foreground hover:underline">
          ATS 文字层检测
        </Link>
        <span aria-hidden>·</span>
        <Link href="/tools/jd-keyword-match" className="hover:text-foreground hover:underline">
          JD 关键词匹配
        </Link>
        <span aria-hidden>·</span>
        <Link href="/tools/resume-photo" className="hover:text-foreground hover:underline">
          证件照换底
        </Link>
        <span aria-hidden>·</span>
        <Link
          href="/privacy"
          className="inline-flex items-center gap-1 hover:text-foreground hover:underline"
        >
          <Lock className="size-3" aria-hidden /> 隐私说明
        </Link>
      </div>
    </div>
  );
}

/** 相关阅读（内链，利于抓取与权重传递） */
export function RelatedLinks({
  links,
}: {
  links: { href: string; label: string }[];
}) {
  return (
    <nav aria-label="相关阅读" className="border-t border-border pt-6">
      <p className="text-sm font-semibold">相关阅读</p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className="group inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
            >
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
