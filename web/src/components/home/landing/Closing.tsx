import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FadeIn } from "@/components/shared/Animated";
import { AGENT_DISCLAIMER } from "@/lib/agents";
import { SITE_NAME, SITE_NAME_ZH, SITE_PROJECT_STORY_URL } from "@/lib/site";

export function ClosingCta() {
  return (
    <section className="relative overflow-hidden border-t border-border/80 bg-muted/25">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-72"
        style={{
          background:
            "radial-gradient(55% 70% at 50% 100%, color-mix(in oklch, var(--primary) 13%, transparent), transparent 72%)",
        }}
      />
      <div className="mx-auto max-w-4xl px-4 py-20 text-center sm:py-28">
        <FadeIn>
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.28em] text-primary">
            {SITE_NAME}
          </p>
          <h2 className="mt-3.5 text-3xl font-bold tracking-tight sm:text-4xl">
            投递之前，把简历改到自己满意
          </h2>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Button
              size="lg"
              asChild
              className="h-12 rounded-xl px-7 text-[15px] font-semibold shadow-[0_1px_0_0_rgba(255,255,255,0.22)_inset,0_12px_30px_-8px_color-mix(in_oklch,var(--primary)_65%,transparent)]"
            >
              <Link href="/dashboard">
                进入我的简历 <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              asChild
              className="h-12 rounded-xl bg-card/80 px-6 text-[15px]"
            >
              <Link href="/resume-templates" prefetch={false}>
                挑选 12 套简历模板
              </Link>
            </Button>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
            <span>永久免费无水印 · 无需注册</span>
            <Link
              href="/privacy"
              prefetch={false}
              className="inline-flex items-center gap-1 transition-colors hover:text-foreground hover:underline"
            >
              <Lock className="size-3" aria-hidden /> 隐私与本地保存说明
            </Link>
          </div>
        </FadeIn>
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border/80 print:hidden">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-3.5 px-4 py-10 text-center">
        <p className="text-sm font-semibold">
          {SITE_NAME} · {SITE_NAME_ZH}
        </p>
        <nav
          aria-label="页脚导航"
          className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-xs text-muted-foreground"
        >
          <Link href="/tools" prefetch={false} className="transition-colors hover:text-foreground">
            免费工具箱
          </Link>
          <Link href="/resume-builder" prefetch={false} className="transition-colors hover:text-foreground">
            简历制作
          </Link>
          <Link href="/tools/word-resume" prefetch={false} className="transition-colors hover:text-foreground">
            Word 简历
          </Link>
          <Link href="/tools/resume-photo" prefetch={false} className="transition-colors hover:text-foreground">
            证件照换底
          </Link>
          <Link href="/ai-resume-review" prefetch={false} className="transition-colors hover:text-foreground">
            简历体检
          </Link>
          <Link href="/ats-resume-check" prefetch={false} className="transition-colors hover:text-foreground">
            ATS 检查
          </Link>
          <Link href="/resume-templates" prefetch={false} className="transition-colors hover:text-foreground">
            简历模板
          </Link>
          <Link href="/resume-examples" prefetch={false} className="transition-colors hover:text-foreground">
            简历范文
          </Link>
          <Link href="/guides" prefetch={false} className="transition-colors hover:text-foreground">
            写作指南
          </Link>
          <Link href="/compare/free-resume-builders" prefetch={false} className="transition-colors hover:text-foreground">
            工具对比
          </Link>
          <Link href="/privacy" prefetch={false} className="transition-colors hover:text-foreground">
            隐私政策
          </Link>
          <a
            href={SITE_PROJECT_STORY_URL}
            target="_blank"
            rel="author noopener noreferrer"
            className="transition-colors hover:text-foreground"
          >
            项目故事与作者
          </a>
        </nav>
        <p className="max-w-xl text-xs text-muted-foreground">{AGENT_DISCLAIMER}</p>
      </div>
    </footer>
  );
}
