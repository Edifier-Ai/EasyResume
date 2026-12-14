"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, LayoutTemplate, MinusCircle } from "lucide-react";
import { TemplateThumb } from "@/components/shared/TemplateGallery";
import { Button } from "@/components/ui/button";
import { ATS_RISK_BADGE, TEMPLATE_DETAILS, type AtsRisk } from "@/lib/content/templates";
import type { TemplateId } from "@/lib/types";
import { cn } from "@/lib/utils";
import { SHOWCASE_CASES, withTemplateAndAccent } from "./showcaseData";

type FilterMode = "all" | "ats-low" | "visual";

interface CuratedCard {
  templateId: TemplateId;
  caseId: "frontend" | "pm" | "grad" | "ops";
  accent: string;
  sceneTag: string;
  category: "ats-low" | "visual";
}

const CURATED_CARDS: readonly CuratedCard[] = [
  {
    templateId: "classic",
    caseId: "pm",
    accent: "#1d4ed8",
    sceneTag: "应届校招 · 官网网申首选",
    category: "ats-low",
  },
  {
    templateId: "header-dark",
    caseId: "frontend",
    accent: "#1d4ed8",
    sceneTag: "中高级社招 · 沉稳干练",
    category: "ats-low",
  },
  {
    templateId: "modern",
    caseId: "ops",
    accent: "#0f766e",
    sceneTag: "直投 HR · 现场面试高辨识",
    category: "visual",
  },
  {
    templateId: "banner-flat",
    caseId: "grad",
    accent: "#4338ca",
    sceneTag: "互联网校招 · 利落清晰",
    category: "ats-low",
  },
  {
    templateId: "timeline",
    caseId: "frontend",
    accent: "#0f766e",
    sceneTag: "多段晋升 · 时间轴脉络",
    category: "visual",
  },
  {
    templateId: "elegant",
    caseId: "grad",
    accent: "#18181b",
    sceneTag: "国企高校 · 宋体居中端庄",
    category: "ats-low",
  },
];

const RISK_PILL_STYLE: Record<AtsRisk, string> = {
  低: "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  中: "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  高: "border-red-500/25 bg-red-500/10 text-red-700 dark:text-red-300",
};

export function TemplateShowcase() {
  const [filter, setFilter] = useState<FilterMode>("all");

  const items = useMemo(() => {
    return CURATED_CARDS.filter((c) => {
      if (filter === "all") return true;
      return c.category === filter;
    }).map((card) => {
      const detail = TEMPLATE_DETAILS.find((t) => t.id === card.templateId)!;
      const source = SHOWCASE_CASES.find((s) => s.id === card.caseId) ?? SHOWCASE_CASES[0];
      const resume = withTemplateAndAccent(source.resume, card.templateId, card.accent);
      return { card, detail, source, resume };
    });
  }, [filter]);

  return (
    <section id="templates" className="scroll-mt-16 border-t border-border/80 bg-muted/25">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-primary">
              <LayoutTemplate className="size-3.5" aria-hidden />
              12 套原创版式 · 逐套标注网申风险
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              按投递渠道选对模板，换版式不丢字
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex rounded-xl border border-border/80 bg-card/90 p-1"
              role="tablist"
              aria-label="筛选精选模板场景"
            >
              {(
                [
                  { id: "all", label: "全部精选" },
                  { id: "ats-low", label: "官网网申低风险" },
                  { id: "visual", label: "直投 / 现场面试" },
                ] as const
              ).map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(tab.id)}
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                      active
                        ? "bg-foreground text-background shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(({ card, detail, source, resume }, idx) => {
            const risk = detail.atsRisk;
            const applyHref = `/dashboard?template=${detail.id}&example=${source.exampleSlug}`;
            return (
              <div
                key={detail.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-card/95 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-primary/45 hover:shadow-[0_20px_48px_-20px_rgba(15,23,42,0.22)] dark:hover:shadow-[0_24px_56px_-20px_rgba(0,0,0,0.75)]"
              >
                {/* A4 实景缩略画布 */}
                <div className="preview-stage relative px-5 pb-4 pt-5">
                  <div className="mx-auto max-w-[260px] transition-transform duration-300 group-hover:scale-[1.015]">
                    <TemplateThumb
                      resume={resume}
                      id={detail.id}
                      delay={idx * 40}
                      className="rounded-md shadow-md ring-1 ring-black/[0.06]"
                    />
                  </div>
                  {/* 悬浮快速操作层 */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center opacity-0 transition-opacity duration-200 group-hover:pointer-events-auto group-hover:opacity-100">
                    <Button size="sm" asChild className="h-8 rounded-lg px-3.5 text-xs shadow-lg">
                      <Link href={applyHref}>
                        使用此模板 <ArrowRight className="size-3.5" />
                      </Link>
                    </Button>
                  </div>
                </div>

                {/* 模板元信息 */}
                <div className="flex flex-1 flex-col p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <h3 className="truncate text-base font-semibold text-foreground">
                        {detail.label}
                      </h3>
                      <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                        {detail.columns}
                      </span>
                    </div>
                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
                        RISK_PILL_STYLE[risk]
                      )}
                    >
                      {risk === "低" ? (
                        <CheckCircle2 className="size-3" aria-hidden />
                      ) : (
                        <MinusCircle className="size-3" aria-hidden />
                      )}
                      {ATS_RISK_BADGE[risk].shortLabel}
                    </span>
                  </div>

                  <p className="mt-1.5 text-xs text-muted-foreground">{card.sceneTag}</p>

                  <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3 text-xs font-medium">
                    <Link
                      href={applyHref}
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      直接套用编辑 <ArrowRight className="size-3" />
                    </Link>
                    <Link
                      href={`/resume-templates/${detail.id}`}
                      prefetch={false}
                      className="text-muted-foreground transition-colors hover:text-foreground"
                    >
                      实测详情
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <Button variant="outline" size="lg" asChild className="h-11 rounded-xl px-6">
            <Link href="/resume-templates" prefetch={false}>
              查看全部 12 套模板与实测对比 <ArrowRight className="size-4" />
            </Link>
          </Button>
          <Button variant="ghost" size="lg" asChild className="h-11 rounded-xl px-5 text-muted-foreground hover:text-foreground">
            <Link href="/resume-examples" prefetch={false}>
              浏览各岗位完整范文
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
