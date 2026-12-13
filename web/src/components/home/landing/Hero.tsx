import Link from "next/link";
import { ArrowRight, KeyRound, Lock, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  API_KEY_FIRST_MENTION,
  KEY_REQUIRED_FEATURES,
  PREVIEW_MODE_LABEL,
} from "@/lib/copy";
import { FlipWord } from "./FlipWord";
import { HeroPreview } from "./HeroIsland";

const KEY_FEATURE_LIST_TEXT = KEY_REQUIRED_FEATURES.map((f) => f.name).join("、");

/**
 * Hero（Server Component，P0 §性能基线）。
 * 顶栏与 <main> 地标已上移至 (site)/layout.tsx 共享骨架，确保首页与全部公开页一致。
 */
export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="mx-auto max-w-5xl px-4 pb-6 pt-14 text-center sm:pt-20">
        <div className="animate-enter-fade-up">
          <Link
            href="/privacy"
            className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-foreground/80 transition-colors hover:border-primary/40 hover:text-foreground"
          >
            <Lock className="size-3.5 text-primary" aria-hidden />
            核心功能与导出永久免费 · 无需注册 · 隐私保护说明
          </Link>
        </div>

        <div className="animate-enter-fade-up" style={{ animationDelay: "60ms" }}>
          <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
            免费在线简历制作，
            <br className="sm:hidden" />
            本该
            <FlipWord words={["简单", "清晰", "高效", "顺手"]} />
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-muted-foreground sm:text-lg">
            从编辑排版、本地七维体检到 5 种招聘视角首筛，帮你在投递前先过自己这一关。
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
              永久免费 · 开箱可用（无需密钥）
            </p>
            <p className="mt-1 leading-relaxed text-foreground/80">
              在线编辑、12 套模板、本地七维体检、JD 关键词匹配、旧简历导入、PDF / DOCX / JSON / Markdown 无水印导出与本地投递看板。
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card/80 px-4 py-3 text-xs">
            <p className="flex items-center gap-1.5 font-semibold text-foreground">
              <KeyRound className="size-3.5 text-primary" />
              配置{API_KEY_FIRST_MENTION}后可用
            </p>
            <p className="mt-1 leading-relaxed text-foreground/80">
              {KEY_FEATURE_LIST_TEXT}。无密钥时提供{PREVIEW_MODE_LABEL}与一键复制提示词。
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
              <Link href="#free-promise">永久免费与密钥指南</Link>
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            PDF / Word (DOCX) 无水印导出 ·{" "}
            <Link href="/privacy" className="inline-flex items-center gap-1 hover:text-foreground hover:underline">
              <Lock className="size-3" aria-hidden /> 隐私与请求自查
            </Link>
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
