import Link from "next/link";
import { ArrowRight, ShieldCheck, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/shared/Brand";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { FlipWord } from "./FlipWord";
import { HeroPreview } from "./HeroIsland";

/**
 * Hero（Server Component，P0 §性能基线）。
 *
 * 静态文案（H1 / 副标 / CTA / 顶栏链接）直接在服务端渲染进 HTML——
 * 搜索引擎与读屏无需等 hydration 即可读到完整主题句。
 * 仅两个「动效岛」是客户端组件：
 * - FlipWord：H1 里的翻页词（hover 循环）。
 * - HeroPreview：按容器缩放的简历 mock（见 HeroIsland.tsx）。
 *
 * 渐入动画用全局 CSS class（animate-enter-fade-up），不引入 client 边界。
 */
export function Hero({ children }: { children?: React.ReactNode }) {
  return (
    <>
      {/* 顶栏 */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Brand />
          <nav className="flex items-center gap-1">
            <Button variant="ghost" size="sm" asChild className="hidden md:inline-flex">
              <Link href="/resume-builder">简历制作</Link>
            </Button>
            <Button variant="ghost" size="sm" asChild className="hidden md:inline-flex">
              <Link href="/resume-templates">模板</Link>
            </Button>
            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
              <Link href="#features">产品特性</Link>
            </Button>
            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
              <Link href="#faq">常见问题</Link>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/privacy">
                <ShieldCheck className="size-4" /> 隐私
              </Link>
            </Button>
            <ThemeToggle />
            <Button size="sm" asChild className="ml-1">
              <Link href="/dashboard">免费制作简历</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main>
      {/* Hero 文案（服务端渲染，搜索引擎可直接读到主题） */}
      <section className="relative overflow-hidden">
        <div className="mx-auto max-w-5xl px-4 pb-6 pt-16 text-center sm:pt-24">
          <div className="animate-enter-fade-up">
            <p className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
              <Timer className="size-3.5" />
              Local First · AI 简历陪练
            </p>
          </div>
          <div className="animate-enter-fade-up" style={{ animationDelay: "60ms" }}>
            <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
              免费在线简历制作，
              <br className="sm:hidden" />
              本该
              <FlipWord words={["简单", "免费", "高效", "轻松"]} />
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base text-muted-foreground sm:text-lg">
              Local First AI 简历陪练：免费制作 · AI 简历体检 · ATS 优化，
              再用 5种招聘视角的 AI 模拟首筛帮你挑刺
            </p>
          </div>
          <div className="animate-enter-fade-up" style={{ animationDelay: "120ms" }}>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button size="lg" asChild className="h-11 px-6 text-base">
                <Link href="/dashboard">
                  免费制作简历 <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild className="h-11 px-6 text-base">
                <Link href="#features">查看介绍</Link>
              </Button>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              无需注册，免费制作，免费导出，12 套精美模板任选
            </p>
          </div>
        </div>

        {/* 产品截图：自绘简历 + 5种视角首筛（客户端岛，仅负责缩放/动效） */}
        <div className="mx-auto max-w-5xl px-4 pb-20">
          <HeroPreview />
        </div>
      </section>
      {children}
      </main>
    </>
  );
}
