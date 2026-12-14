"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Eye,
  MinusCircle,
  Palette,
  Sparkles,
  Wand2,
} from "lucide-react";
import { ResumePreview } from "@/components/preview/ResumePreview";
import { HrAvatar } from "@/components/screening/HrAvatar";
import { AnimatedBar, ScoreRing, scoreTextColor } from "@/components/shared/Animated";
import { Button } from "@/components/ui/button";
import { AGENTS } from "@/lib/agents";
import { DIMENSION_LABELS, runCheckup } from "@/lib/checkup/engine";
import { ATS_RISK_BADGE, getTemplateDetail, type AtsRisk } from "@/lib/content/templates";
import { PREVIEW_MODE_LABEL } from "@/lib/copy";
import { A4_HEIGHT_PX, A4_WIDTH_PX } from "@/lib/layout";
import type { CheckupDimensionId, TemplateId } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  SHOWCASE_ACCENTS,
  SHOWCASE_CASES,
  SHOWCASE_TEMPLATES,
  withTemplateAndAccent,
  type ShowcaseCase,
} from "./showcaseData";

const COMPACT_DIMENSIONS: readonly CheckupDimensionId[] = [
  "aiTaste",
  "quantification",
  "completeness",
  "ats",
];

const SHORT_HR_LABELS: Record<string, string> = {
  "universe-factory": "宇宙厂",
  "penguin-factory": "企鹅厂",
  "orange-factory": "福报厂",
  "foreign-capital": "外企",
  "system-factory": "体制内",
};

const ATS_BADGE_TONE: Record<AtsRisk, string> = {
  低: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  中: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  高: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300",
};

/**
 * 首页交互式简历工作台预览（客户端岛）。
 *
 * 复用编辑器真实 ResumePreview 引擎与本地七维 runCheckup 引擎，
 * 支持切换 4 套高完整度标杆岗位案例、5 套代表性版式与 5 种主题配色，
 * 并同步展示实时体检分、5 种招聘视角首筛（明确标注效果预览）与改写前后对比。
 */
export function HeroPreview() {
  const [caseId, setCaseId] = useState<ShowcaseCase["id"]>("frontend");
  const [templateId, setTemplateId] = useState<TemplateId>("header-dark");
  const [accentColor, setAccentColor] = useState<string>("#1d4ed8");
  const [selectedAgentId, setSelectedAgentId] = useState<string>("universe-factory");

  const sheetHostRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  const activeCase = useMemo(
    () => SHOWCASE_CASES.find((c) => c.id === caseId) ?? SHOWCASE_CASES[0],
    [caseId]
  );

  const activeResume = useMemo(
    () => withTemplateAndAccent(activeCase.resume, templateId, accentColor),
    [activeCase, templateId, accentColor]
  );

  const checkup = useMemo(() => runCheckup(activeResume), [activeResume]);
  const templateDetail = useMemo(() => getTemplateDetail(templateId), [templateId]);

  const activeVerdict = useMemo(
    () =>
      activeCase.screeningPreview.find((v) => v.agentId === selectedAgentId) ??
      activeCase.screeningPreview[0],
    [activeCase, selectedAgentId]
  );

  const activeAgent = useMemo(
    () => AGENTS.find((a) => a.id === activeVerdict.agentId) ?? AGENTS[0],
    [activeVerdict]
  );

  const passCount = useMemo(
    () => activeCase.screeningPreview.filter((v) => v.passed).length,
    [activeCase]
  );

  const editorHref = `/dashboard?template=${templateId}&example=${activeCase.exampleSlug}`;
  const isMinimal = templateId === "minimal";
  const atsRisk: AtsRisk = templateDetail?.atsRisk ?? "低";

  const handleSelectCase = (item: ShowcaseCase) => {
    setCaseId(item.id);
    setTemplateId(item.defaultTemplate);
    setAccentColor(item.defaultAccent);
  };

  useEffect(() => {
    const el = sheetHostRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(w / A4_WIDTH_PX);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <div className="relative mx-auto w-full max-w-6xl">
      {/* 背景环境光晕：柔和聚光突出纸张与工作台层级 */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-x-6 -top-10 bottom-12 -z-10 rounded-[32px] opacity-85 blur-3xl dark:opacity-65"
        style={{
          background:
            "radial-gradient(62% 52% at 50% 18%, color-mix(in oklch, var(--primary) 18%, transparent), transparent 72%)",
        }}
      />

      <div className="animate-enter-fade-up-lg overflow-hidden rounded-2xl border border-border/80 bg-card/95 shadow-[0_24px_80px_-24px_rgba(15,23,42,0.20)] ring-1 ring-black/[0.03] backdrop-blur-md dark:border-white/[0.11] dark:bg-card/85 dark:shadow-[0_32px_96px_-20px_rgba(0,0,0,0.88)] dark:ring-white/[0.04]">
        {/* 顶栏控制条：角色案例切换 + 版式/配色速切 + 直达编辑器 */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 bg-muted/40 px-4 py-3 dark:bg-white/[0.025]">
          {/* 4 套标杆岗位案例 */}
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="切换标杆简历案例">
            {SHOWCASE_CASES.map((item) => {
              const active = item.id === activeCase.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectCase(item)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
                    active
                      ? "bg-foreground text-background shadow-xs"
                      : "text-muted-foreground hover:bg-background/80 hover:text-foreground"
                  )}
                >
                  <span>{item.tabLabel}</span>
                </button>
              );
            })}
          </div>

          {/* 模板切换 + 配色点 + 一键套用 */}
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
            <div
              className="flex max-w-full items-center gap-0.5 overflow-x-auto whitespace-nowrap rounded-lg border border-border/80 bg-background/80 p-1"
              role="group"
              aria-label="实时切换简历模板"
            >
              {SHOWCASE_TEMPLATES.map((tpl) => {
                const active = tpl.id === templateId;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTemplateId(tpl.id)}
                    className={cn(
                      "shrink-0 rounded-md px-2 py-1 text-[11px] font-medium transition-colors sm:px-2.5",
                      active
                        ? "bg-primary text-primary-foreground shadow-2xs"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    {tpl.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 rounded-lg border border-border/80 bg-background/80 px-2 py-1.5">
              <Palette className="size-3.5 text-muted-foreground" aria-hidden />
              {isMinimal ? (
                <span className="text-[11px] text-muted-foreground">纯黑白版式</span>
              ) : (
                <div className="flex items-center gap-1.5" role="group" aria-label="切换主题色">
                  {SHOWCASE_ACCENTS.map((c) => {
                    const active = accentColor.toLowerCase() === c.hex.toLowerCase();
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        title={c.name}
                        aria-label={`主题色：${c.name}`}
                        aria-pressed={active}
                        onClick={() => setAccentColor(c.hex)}
                        className={cn(
                          "size-4 rounded-full ring-1 ring-inset ring-black/15 transition-transform dark:ring-white/30",
                          active
                            ? "scale-110 ring-2 ring-foreground ring-offset-2 ring-offset-background dark:ring-foreground"
                            : "opacity-85 hover:scale-110 hover:opacity-100"
                        )}
                        style={{ backgroundColor: c.hex }}
                      />
                    );
                  })}
                </div>
              )}
            </div>

            <Button size="sm" asChild className="hidden h-8 px-3 text-xs sm:inline-flex">
              <Link href={editorHref}>
                套用此版式 <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </div>
        </div>

        {/* 主体双栏工作台：左侧真实 A4 纸张渲染，右侧实时体检 + 5 视角首筛 + 改写对比 */}
        <div className="grid lg:grid-cols-[minmax(0,1.22fr)_minmax(0,0.78fr)]">
          {/* 左侧：真实 A4 简历画布 */}
          <div className="preview-stage flex min-w-0 flex-col justify-between p-4 sm:p-6 lg:p-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <span className="inline-flex items-center rounded-md bg-background/85 px-2 py-0.5 font-medium text-foreground shadow-2xs ring-1 ring-border/70">
                  {activeCase.candidateName} · {activeCase.roleBadge}
                </span>
                <span className="hidden truncate text-muted-foreground sm:inline">
                  {activeCase.headline}
                </span>
              </div>
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
                  ATS_BADGE_TONE[atsRisk]
                )}
              >
                {atsRisk === "低" ? (
                  <CheckCircle2 className="size-3" aria-hidden />
                ) : (
                  <MinusCircle className="size-3" aria-hidden />
                )}
                {ATS_RISK_BADGE[atsRisk].label}
              </span>
            </div>

            {/* 等比缩放真实 A4 纸张（与编辑器/PDF 同源渲染） */}
            <div
              ref={sheetHostRef}
              aria-label={`${activeCase.tabLabel}简历示例实景预览`}
              className="resume-page relative mx-auto w-full max-w-[600px] overflow-hidden"
              style={{ aspectRatio: `${A4_WIDTH_PX} / ${A4_HEIGHT_PX}` }}
            >
              {scale === 0 ? (
                <div className="absolute inset-0 space-y-4 bg-white p-8">
                  <div className="h-14 w-full animate-pulse rounded bg-neutral-200" />
                  <div className="space-y-2.5 pt-2">
                    <div className="h-3 w-1/4 animate-pulse rounded bg-neutral-200" />
                    <div className="h-2.5 w-full animate-pulse rounded bg-neutral-100" />
                    <div className="h-2.5 w-11/12 animate-pulse rounded bg-neutral-100" />
                    <div className="h-2.5 w-5/6 animate-pulse rounded bg-neutral-100" />
                  </div>
                </div>
              ) : (
                <div
                  aria-hidden
                  className="pointer-events-none absolute left-0 top-0 origin-top-left"
                  style={{
                    width: A4_WIDTH_PX,
                    height: A4_HEIGHT_PX,
                    transform: `scale(${scale})`,
                  }}
                >
                  <ResumePreview
                    resume={activeResume}
                    minSheetHeight={A4_HEIGHT_PX}
                    disableLinks
                    useSystemFonts
                  />
                </div>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
              <span>当前模板：{templateDetail?.label ?? "深色页眉"} · 单页 A4 实时渲染</span>
              <span>导出 PDF 文字层可直接选中复制</span>
            </div>
          </div>

          {/* 右侧：实时体检分 + 5 种招聘视角首筛预览 + 改写对比 */}
          <div className="flex min-w-0 flex-col divide-y divide-border/80 border-t border-border/80 bg-card/60 lg:border-l lg:border-t-0">
            {/* 1. 本地七维体检（真实引擎实时计算） */}
            <div className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Activity className="size-4 text-primary" aria-hidden />
                  <span className="text-xs font-semibold tracking-tight text-foreground">
                    本地七维体检
                  </span>
                </div>
                <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                  实时算分 · 免费
                </span>
              </div>

              <div className="mt-3.5 flex items-center gap-4">
                <ScoreRing
                  score={checkup.total}
                  size={66}
                  label="体检分"
                  numberClassName="text-lg"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  {COMPACT_DIMENSIONS.map((dimId) => {
                    const dim = checkup.dimensions.find((d) => d.dimension === dimId);
                    const val = dim?.score ?? 0;
                    return (
                      <div
                        key={dimId}
                        className="grid grid-cols-[64px_1fr_24px] items-center gap-2 text-[11px]"
                      >
                        <span className="truncate text-muted-foreground">
                          {DIMENSION_LABELS[dimId]}
                        </span>
                        <AnimatedBar value={val} className="h-1.5" />
                        <span className="text-right font-mono tabular-nums text-foreground/90">
                          {val}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 2. 5 种招聘视角首筛（明确标注效果预览） */}
            <div className="flex-1 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Eye className="size-4 text-primary" aria-hidden />
                  <span className="text-xs font-semibold tracking-tight text-foreground">
                    5 种招聘视角首筛
                  </span>
                </div>
                <span className="rounded-md border border-border bg-muted/70 px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
                  {passCount}/5 通过 · {PREVIEW_MODE_LABEL}
                </span>
              </div>

              {/* 5 位模拟 HR 头像切换条 */}
              <div
                className="mt-3 grid grid-cols-5 gap-1.5"
                role="tablist"
                aria-label="切换招聘视角点评"
              >
                {activeCase.screeningPreview.map((verdict) => {
                  const selected = verdict.agentId === activeVerdict.agentId;
                  return (
                    <button
                      key={verdict.agentId}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setSelectedAgentId(verdict.agentId)}
                      className={cn(
                        "flex flex-col items-center gap-1 rounded-xl border px-1.5 py-2 transition-all",
                        selected
                          ? "border-primary/60 bg-primary/[0.08] shadow-2xs"
                          : "border-border/70 bg-background/60 hover:border-border hover:bg-muted/60"
                      )}
                    >
                      <HrAvatar agentId={verdict.agentId} size={28} />
                      <span className="max-w-full truncate text-[11px] font-medium text-foreground">
                        {SHORT_HR_LABELS[verdict.agentId]}
                      </span>
                      <span
                        className="font-mono text-[11px] font-semibold tabular-nums"
                        style={{ color: `var(${scoreTextColor(verdict.score)})` }}
                      >
                        {verdict.score}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* 当前选中 HR 的点评详情卡 */}
              <div className="mt-3 rounded-xl border border-border/80 bg-background/85 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <HrAvatar agentId={activeAgent.id} size={24} className="shrink-0" />
                    <span className="truncate text-xs font-semibold text-foreground">
                      {activeAgent.displayName}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium",
                      activeVerdict.passed
                        ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                        : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    )}
                  >
                    {activeVerdict.passed ? "通过首筛" : "待补充亮点"} · {activeVerdict.score} 分
                  </span>
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {activeVerdict.keywords.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground/85"
                    >
                      {kw}
                    </span>
                  ))}
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                  {activeVerdict.comment}
                </p>

                <div className="mt-3 rounded-lg border border-border/70 bg-muted/45 px-3 py-2.5">
                  <p className="text-[11px] font-semibold text-foreground/90">二轮面试追问预演</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    “{activeVerdict.followUpQuestion}”
                  </p>
                </div>
              </div>
              <p className="mt-2.5 text-[11px] text-muted-foreground">
                点击上方任意头像切换对应视角 · 模拟角色仅用于投递前文本自查
              </p>
            </div>

            {/* 3. 经历量化改写对比 */}
            <div className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Wand2 className="size-3.5 text-primary" aria-hidden />
                  <span className="text-xs font-semibold tracking-tight text-foreground">
                    空话改量化对照
                  </span>
                </div>
                <span className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  {activeCase.rewriteCompare.gainLabel}
                </span>
              </div>

              <div className="mt-2.5 space-y-2 text-xs leading-relaxed">
                <div className="rounded-lg border border-destructive/20 bg-destructive/[0.04] px-3 py-2 text-muted-foreground">
                  <span className="mr-1.5 font-semibold text-destructive">改前</span>
                  <span className="line-through decoration-destructive/45">
                    {activeCase.rewriteCompare.before}
                  </span>
                </div>
                <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] px-3 py-2 text-foreground">
                  <span className="mr-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                    改后
                  </span>
                  <span>{activeCase.rewriteCompare.after}</span>
                </div>
              </div>

              <Button asChild className="mt-4 w-full" size="default">
                <Link href={editorHref}>
                  <Sparkles className="size-4" />
                  套用「{activeCase.tabLabel}」案例开始编辑
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
