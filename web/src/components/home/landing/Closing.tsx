import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FadeIn } from "@/components/shared/Animated";
import { AGENT_DISCLAIMER } from "@/lib/agents";
import { SITE_NAME, SITE_NAME_ZH, SITE_PROJECT_STORY_URL } from "@/lib/site";

export function ClosingCta() {
  return (
    <section className="border-t border-border bg-muted/30">
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:py-24">
        <FadeIn>
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.3em] text-muted-foreground">
            {SITE_NAME}
          </p>
          <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
            投递之前，把简历改到自己满意
          </h2>
          <div className="mt-7">
            <Button size="lg" asChild className="h-11 px-7 text-base">
              <Link href="/dashboard">
                进入我的简历 <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span>永久免费无水印 · 无需注册</span>
            <Link
              href="/privacy"
              prefetch={false}
              className="inline-flex items-center gap-1 hover:text-foreground hover:underline"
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
    <footer className="border-t border-border print:hidden">
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-3 px-4 py-8 text-center">
        <p className="text-sm font-semibold">
          {SITE_NAME} · {SITE_NAME_ZH}
        </p>
        <nav aria-label="页脚导航" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <Link href="/resume-builder" prefetch={false} className="hover:text-foreground">简历制作</Link>
          <Link href="/ai-resume-review" prefetch={false} className="hover:text-foreground">简历体检</Link>
          <Link href="/ats-resume-check" prefetch={false} className="hover:text-foreground">ATS 检查</Link>
          <Link href="/resume-templates" prefetch={false} className="hover:text-foreground">简历模板</Link>
          <Link href="/resume-examples" prefetch={false} className="hover:text-foreground">简历范文</Link>
          <Link href="/guides" prefetch={false} className="hover:text-foreground">写作指南</Link>
          <Link href="/privacy" prefetch={false} className="hover:text-foreground">隐私政策</Link>
          <a
            href={SITE_PROJECT_STORY_URL}
            target="_blank"
            rel="author noopener noreferrer"
            className="hover:text-foreground"
          >
            项目故事与作者
          </a>
        </nav>
        <p className="max-w-xl text-xs text-muted-foreground">{AGENT_DISCLAIMER}</p>
      </div>
    </footer>
  );
}
