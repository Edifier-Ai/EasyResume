import Link from "next/link";
import { ArrowRight, KeyRound, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FlipWord } from "./FlipWord";
import { HeroPreview } from "./HeroIsland";

/**
 * Hero（Server Component，P0 §性能基线）。
 * 顶栏与 <main> 地标已上移至 (site)/layout.tsx 共享骨架，确保首页与全部公开页一致。
 */
export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="mx-auto max-w-5xl px-4 pb-6 pt-14 text-center sm:pt-20">
        <div className="animate-enter-fade-up">
          <p className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
            <ShieldCheck className="size-3.5 text-primary" />
            数据只存当前浏览器 · 无需注册账号
          </p>
        </div>

        <div className="animate-enter-fade-up" style={{ animationDelay: "60ms" }}>
          <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
            免费在线简历制作，
            <br className="sm:hidden" />
            本该
            <FlipWord words={["简单", "清晰", "高效", "顺手"]} />
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-muted-foreground sm:text-lg">
            从编辑排版、本地七维体检到多视角模拟首筛，帮你在投递前先过自己这一关。
          </p>
        </div>

        {/* 开箱免费 vs 个人 API 密钥两类能力明确区分 */}
        <div
          className="animate-enter-fade-up mx-auto mt-6 grid max-w-3xl gap-2.5 text-left sm:grid-cols-2"
          style={{ animationDelay: "90ms" }}
        >
          <div className="rounded-xl border border-border bg-card/80 px-4 py-3 text-xs">
            <p className="flex items-center gap-1.5 font-semibold text-foreground">
              <Sparkles className="size-3.5 text-success" />
              开箱可用（无需密钥）
            </p>
            <p className="mt-1 leading-relaxed text-muted-foreground">
              在线编辑、12 套模板、本地七维体检、JD 关键词匹配、PDF/OCR 导入与 PDF/JSON/Markdown 导出
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card/80 px-4 py-3 text-xs">
            <p className="flex items-center gap-1.5 font-semibold text-foreground">
              <KeyRound className="size-3.5 text-primary" />
              配置个人 API 密钥后可用
            </p>
            <p className="mt-1 leading-relaxed text-muted-foreground">
              5 种招聘视角真实首筛、HR 二/三轮追问、深度体检、JD 语义分析与对话改写（无密钥时提供效果预览）
            </p>
          </div>
        </div>

        <div className="animate-enter-fade-up" style={{ animationDelay: "120ms" }}>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Button size="lg" asChild className="h-11 px-6 text-base">
              <Link href="/dashboard">
                免费制作简历 <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild className="h-11 px-6 text-base">
              <Link href="#features">了解核心功能</Link>
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            PDF 导出保留真实可选中文字层 · 隐私检查器随时可核对网络请求
          </p>
        </div>
      </div>

      {/* 产品示意图：真实支持的 ATS 友好单栏平直页眉版式 + 5 种招聘视角首筛示意 */}
      <div className="mx-auto max-w-5xl px-4 pb-20">
        <HeroPreview />
      </div>
    </section>
  );
}
