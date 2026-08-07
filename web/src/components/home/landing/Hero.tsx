"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, CheckCircle2, FileText, ShieldCheck, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { AgentAvatarGroup, FadeIn } from "@/components/shared/Animated";

/**
 * Hero 产品截图：手绘的「现代双栏」简历 mock（原创 JSX，无外部图片）。
 * 以固定 794×860 画布绘制，再按容器宽度等比缩放，任何视口下都清晰。
 * 注：此前尝试直接渲染 ResumePreview，但仓库内另一条数据模型重构线尚未完成，
 * 暂用自绘 mock 解耦；重构稳定后可换回真实预览组件。
 */

const SHEET_W = 794;
const SHEET_H = 860;

function MiniResumeMock() {
  return (
    <div className="flex h-full w-full bg-white text-neutral-800" style={{ fontFamily: "'Noto Sans SC','PingFang SC','Microsoft YaHei',system-ui,sans-serif" }}>
      {/* 侧栏 */}
      <div className="flex w-[34%] shrink-0 flex-col bg-[#2563eb] px-7 py-8 text-white">
        <div className="flex size-16 items-center justify-center rounded-full bg-white/20 text-xl font-bold">
          王
        </div>
        <p className="mt-4 text-[26px] font-bold leading-tight">王晓明</p>
        <p className="mt-1 text-[13px] opacity-90">前端工程师</p>
        <div className="mt-6 space-y-1.5 text-[11px] opacity-90">
          <p>xiaoming@example.com</p>
          <p>138-0000-0000</p>
          <p>上海 · 在职 · 看机会</p>
        </div>
        <p className="mt-7 border-b border-white/30 pb-1.5 text-[13px] font-bold tracking-wider">
          技能
        </p>
        <div className="mt-3 space-y-2.5 text-[11px]">
          {["TypeScript", "React", "Node.js", "性能优化"].map((s, i) => (
            <div key={s}>
              <p>{s}</p>
              <div className="mt-1 h-1 rounded-full bg-white/25">
                <div
                  className="h-full rounded-full bg-white/90"
                  style={{ width: `${90 - i * 12}%` }}
                />
              </div>
            </div>
          ))}
        </div>
        <p className="mt-7 border-b border-white/30 pb-1.5 text-[13px] font-bold tracking-wider">
          教育经历
        </p>
        <p className="mt-3 text-[12px] font-semibold">某大学</p>
        <p className="text-[11px] opacity-90">计算机科学与技术 · 本科</p>
        <p className="text-[10px] opacity-75">2015.09 – 2019.06</p>
      </div>

      {/* 主栏 */}
      <div className="flex-1 px-8 py-8">
        <p className="border-b border-[#2563eb]/25 pb-1.5 text-[14px] font-bold tracking-wider text-[#2563eb]">
          工作经历
        </p>
        <div className="mt-4 space-y-5">
          <div>
            <div className="flex items-baseline justify-between">
              <p className="text-[13px] font-semibold">
                某互联网公司 <span className="font-normal text-neutral-500">· 高级前端工程师</span>
              </p>
              <p className="text-[10px] tabular-nums text-neutral-400">2022.03 – 至今</p>
            </div>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-neutral-600">
              <li>主导交易链路前端架构升级，首屏 3.2s → 1.1s，转化率 +18%</li>
              <li>搭建组件库与设计系统，覆盖 40+ 业务组件</li>
              <li>推动 CI/CD 流程改造，发布效率提升 60%</li>
            </ul>
          </div>
          <div>
            <div className="flex items-baseline justify-between">
              <p className="text-[13px] font-semibold">
                某创业公司 <span className="font-normal text-neutral-500">· 前端工程师</span>
              </p>
              <p className="text-[10px] tabular-nums text-neutral-400">2019.07 – 2022.02</p>
            </div>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-neutral-600">
              <li>从 0 到 1 搭建 SaaS 产品前端，独立完成管理后台与数据看板</li>
            </ul>
          </div>
        </div>

        <p className="mt-7 border-b border-[#2563eb]/25 pb-1.5 text-[14px] font-bold tracking-wider text-[#2563eb]">
          项目经历
        </p>
        <div className="mt-4">
          <div className="flex items-baseline justify-between">
            <p className="text-[13px] font-semibold">
              开源可视化组件库 <span className="font-normal text-neutral-500">· 作者 / 维护者</span>
            </p>
            <p className="text-[10px] tabular-nums text-neutral-400">2021.01 – 至今</p>
          </div>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-neutral-600">
            <li>GitHub 2.3k stars，被 30+ 企业项目采用</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function HeroPreview() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.6);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const width = el.clientWidth;
      if (width > 0) setScale(Math.min(1, width / SHEET_W));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    // 兜底：个别环境下 ResizeObserver 回调不稳定，窗口 resize 再算一次
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <div ref={containerRef} className="relative mx-auto w-full max-w-2xl">
      {/* 背景点阵（纯 CSS，原创） */}
      <div
        aria-hidden
        className="absolute -inset-x-8 -top-10 bottom-10 -z-10 opacity-60 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_40%,black,transparent)]"
        style={{
          backgroundImage: "radial-gradient(var(--border) 1px, transparent 1px)",
          backgroundSize: "18px 18px",
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.25, ease: "easeOut" }}
        className="relative"
        style={{ height: SHEET_H * scale }}
      >
        {/* 简历纸张（装饰性示意图，对读屏隐藏；两个浮动徽章保留可读） */}
        <div
          aria-hidden
          className="absolute left-0 top-0 origin-top-left overflow-hidden rounded-lg shadow-2xl ring-1 ring-border/60"
          style={{
            width: SHEET_W,
            height: SHEET_H,
            transform: `scale(${scale})`,
          }}
        >
          <MiniResumeMock />
        </div>

        {/* 5 位 HR 正在看 —— 浮在左上角 */}
        <div className="absolute -left-3 top-6 flex items-center gap-2 rounded-full border border-border bg-background/95 py-1.5 pl-2 pr-3 shadow-lg backdrop-blur sm:-left-8">
          <AgentAvatarGroup active size={24} />
          <span className="text-xs font-medium text-muted-foreground">
            正在六秒首筛…
          </span>
        </div>

        {/* 结果徽章 —— 浮在右下角 */}
        <div className="absolute -right-2 bottom-8 flex items-center gap-2 rounded-xl border border-border bg-background/95 px-3 py-2 shadow-lg backdrop-blur sm:-right-6">
          <CheckCircle2 className="size-4 text-emerald-500" />
          <div className="leading-tight">
            <p className="text-sm font-semibold tabular-nums">4/5 通过初筛</p>
            <p className="text-[11px] text-muted-foreground">第一印象均分 78</p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export function Hero({ children }: { children?: React.ReactNode }) {
  return (
    <>
      {/* 顶栏 */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <FileText className="size-4" />
            </span>
            <span className="font-semibold">Easy Resume · 简单简历</span>
          </Link>
          <nav className="flex items-center gap-1">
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
              <Link href="/dashboard">开始使用</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main>
      {/* Hero 文案 */}
      <section className="relative overflow-hidden">
        <div className="mx-auto max-w-5xl px-4 pb-6 pt-16 text-center sm:pt-24">
          <FadeIn>
            <p className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
              <Timer className="size-3.5" />
              Local First · AI 简历陪练
            </p>
          </FadeIn>
          <FadeIn delay={0.06}>
            <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
              写简历，本该这么简单
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base text-muted-foreground sm:text-lg">
              但过筛，需要真话。先给简历做个体检，再让 5 位「大厂
              HR」六秒首筛，帮你在投递前挨一顿打。
            </p>
          </FadeIn>
          <FadeIn delay={0.12}>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button size="lg" asChild className="h-11 px-6 text-base">
                <Link href="/dashboard">
                  免费开始使用 <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild className="h-11 px-6 text-base">
                <Link href="#features">看看它怎么帮你</Link>
              </Button>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              无需注册 · 简历数据只存浏览器本地，分享快照（脱敏）30 天自动过期
            </p>
          </FadeIn>
        </div>

        {/* 产品截图：自绘简历 + 5 位 HR 首筛 */}
        <div className="mx-auto max-w-5xl px-4 pb-20">
          <HeroPreview />
        </div>
      </section>
      {children}
      </main>
    </>
  );
}
