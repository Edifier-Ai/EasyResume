import Link from "next/link";
import { ArrowRight, ChevronRight, KeyRound, Lock, Sparkles } from "lucide-react";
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
 * 首页 Hero（Server Component）。
 * 保持核心主标题、主 CTA 与透明边界文本由 SSR 直出，
 * 将交互式简历工作台预览封装在客户端岛 HeroPreview 内。
 */
export function Hero() {
  return (
    <section className="relative overflow-x-clip">
      {/* 顶部克制环境光与细点阵纹理 */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[560px]"
        style={{
          background:
            "radial-gradient(60% 55% at 50% 0%, color-mix(in oklch, var(--primary) 12%, transparent), transparent 72%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[480px] opacity-45 [mask-image:radial-gradient(ellipse_75%_65%_at_50%_15%,black,transparent)] dark:opacity-35"
        style={{
          backgroundImage: "radial-gradient(var(--border) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
        }}
      />

      <div className="mx-auto max-w-5xl px-4 pb-10 pt-14 text-center sm:pb-12 sm:pt-20">
        <div>
          <Link
            href="/privacy"
            prefetch={false}
            className="mx-auto inline-flex items-center gap-2 rounded-full border border-border/80 bg-card/80 px-3.5 py-1.5 text-xs font-medium text-foreground/85 shadow-2xs backdrop-blur-sm transition-colors hover:border-primary/45 hover:text-foreground"
          >
            <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
            <span>免注册 · 数据存本机 · PDF / Word 无水印免费导出</span>
            <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden />
          </Link>
        </div>

        <h1 className="mx-auto mt-6 max-w-4xl text-4xl font-bold tracking-[-0.03em] text-foreground sm:text-5xl lg:text-[56px] lg:leading-[1.12]">
          免费在线简历制作，
          <br />
          让好经历一眼
          <FlipWord words={["出彩", "过筛", "亮眼", "扎实"]} className="ml-1 text-primary" />
        </h1>

        <p className="mx-auto mt-4 max-w-xl text-base text-muted-foreground sm:text-lg">
          12 套实测模板 · 本地七维体检 · 5 视角首筛
        </p>

        <div
          className="animate-enter-fade-up mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-3.5"
          style={{ animationDelay: "90ms" }}
        >
          <Button
            size="lg"
            asChild
            className="h-12 w-full max-w-[260px] rounded-xl px-7 text-[15px] font-semibold shadow-[0_1px_0_0_rgba(255,255,255,0.22)_inset,0_12px_30px_-8px_color-mix(in_oklch,var(--primary)_65%,transparent)] transition-all hover:brightness-105 sm:w-auto sm:max-w-none"
          >
            <Link href="/dashboard">
              免费制作简历 <ArrowRight className="size-4" />
            </Link>
          </Button>
          <Button
            size="lg"
            variant="outline"
            asChild
            className="h-12 w-full max-w-[260px] rounded-xl border-border/90 bg-card/80 px-6 text-[15px] font-medium backdrop-blur-sm hover:bg-accent sm:w-auto sm:max-w-none"
          >
            <Link href="#try-checkup" prefetch={false}>
              粘贴经历当场体检
            </Link>
          </Button>
        </div>

        <div
          className="animate-enter-fade-up mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-xs text-muted-foreground"
          style={{ animationDelay: "130ms" }}
        >
          <Link href="#templates" prefetch={false} className="transition-colors hover:text-foreground">
            12 套单双栏实测模板
          </Link>
          <span aria-hidden className="text-border">·</span>
          <Link href="#free-promise" prefetch={false} className="transition-colors hover:text-foreground">
            永久免费与密钥说明
          </Link>
          <span aria-hidden className="text-border">·</span>
          <Link
            href="/privacy"
            prefetch={false}
            className="inline-flex items-center gap-1 transition-colors hover:text-foreground"
          >
            <Lock className="size-3" aria-hidden /> 隐私与请求自查
          </Link>
        </div>
      </div>

      {/* 交互式简历工作台实景展示 */}
      <div className="mx-auto max-w-6xl px-4 pb-10">
        <HeroPreview />

        {/* 能力与计费边界透明说明条（置于工作台下方，不打断首屏行动冲动） */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="flex items-start gap-3 rounded-xl border border-border/80 bg-card/70 px-4 py-3 text-xs backdrop-blur-xs">
            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
              <Sparkles className="size-3.5" aria-hidden />
            </span>
            <p className="leading-relaxed text-muted-foreground">
              <strong className="font-semibold text-foreground">开箱永久免费：</strong>
              在线编辑、12 套模板、本地七维体检、岗位 JD 匹配、旧简历导入、投递看板与 PDF / Word 无水印导出。
            </p>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-border/80 bg-card/70 px-4 py-3 text-xs backdrop-blur-xs">
            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/12 text-primary">
              <KeyRound className="size-3.5" aria-hidden />
            </span>
            <p className="leading-relaxed text-muted-foreground">
              <strong className="font-semibold text-foreground">
                配置{API_KEY_FIRST_MENTION}解锁：
              </strong>
              {KEY_FEATURE_LIST_TEXT}；无密钥支持{PREVIEW_MODE_LABEL}与一键复制提示词。
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
