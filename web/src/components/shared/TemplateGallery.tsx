"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { ResumePreview } from "@/components/preview/ResumePreview";
import { ATS_RISK_BADGE, TEMPLATE_DETAILS, type AtsRisk } from "@/lib/content/templates";
import { A4_WIDTH_PX, A4_HEIGHT_PX } from "@/lib/layout";
import type { Resume, TemplateId } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * 共享模板画廊：
 * - React.memo 避免每次按键重渲染缩略图；
 * - 缩略图内强制关闭 githubContributionsVisible，防止展开 12 套画廊时并发发起 12+ 次外网请求；
 * - 模板元信息与 ATS 风险分级与 lib/content/templates.ts 单一事实来源保持严格一致。
 */

export const TEMPLATES: {
  id: TemplateId;
  label: string;
  desc: string;
  atsRisk: AtsRisk;
  recommendedBadge?: string;
}[] = TEMPLATE_DETAILS.map((t) => ({
  id: t.id,
  label: t.label,
  desc: t.shortDesc,
  atsRisk: t.atsRisk,
  recommendedBadge: t.recommendedBadge,
}));

const RISK_BADGE_CLASS: Record<AtsRisk, string> = {
  低: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300",
  中: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300",
  高: "border-red-200 bg-red-50 text-red-700 dark:border-red-800/60 dark:bg-red-950/60 dark:text-red-300",
};

/** 缩略容器：按自身实际宽度算 scale，A4 比例固定，React.memo 节流防抖动 */
export const TemplateThumb = memo(function TemplateThumb({
  resume,
  id,
  delay = 0,
  className,
}: {
  /** 内容样本简历；渲染时会把 templateId 覆盖为 id 并关闭外部 GitHub 拉取 */
  resume: Resume;
  id: TemplateId;
  /** 懒渲染延迟（ms），用于多卡 stagger 挂载 */
  delay?: number;
  className?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [ready, setReady] = useState(delay === 0);

  useEffect(() => {
    if (ready) return;
    const t = window.setTimeout(() => setReady(true), 40 + delay);
    return () => window.clearTimeout(t);
  }, [delay, ready]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(w / A4_WIDTH_PX);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 缩略图内关闭 GitHub 贡献图外网请求，且固定关闭 autoOnePage 避免重复 ResizeObserver 开销
  const sample: Resume = useMemo(
    () => ({
      ...resume,
      basics: {
        ...resume.basics,
        githubContributionsVisible: false,
      },
      meta: {
        ...resume.meta,
        templateId: id,
        layout: {
          ...resume.meta.layout,
          autoOnePage: false,
        },
      },
    }),
    [resume, id]
  );

  return (
    <div
      ref={boxRef}
      aria-hidden
      className={cn(
        "pointer-events-none relative w-full overflow-hidden rounded-sm border border-border bg-white",
        className
      )}
      style={{ aspectRatio: `${A4_WIDTH_PX} / ${A4_HEIGHT_PX}` }}
    >
      {!ready || scale === 0 ? (
        <div className="absolute inset-0 space-y-1.5 p-2">
          <div className="h-2 w-2/3 animate-pulse rounded-sm bg-muted-foreground/25" />
          <div className="h-1 w-full animate-pulse rounded-sm bg-muted-foreground/15" />
          <div className="h-1 w-full animate-pulse rounded-sm bg-muted-foreground/15" />
          <div className="h-1 w-3/4 animate-pulse rounded-sm bg-muted-foreground/15" />
        </div>
      ) : (
        <div
          className="resume-page absolute left-0 top-0 origin-top-left"
          style={{
            width: A4_WIDTH_PX,
            height: A4_HEIGHT_PX,
            transform: `scale(${scale})`,
          }}
        >
          <ResumePreview resume={sample} minSheetHeight={A4_HEIGHT_PX} disableLinks useSystemFonts />
        </div>
      )}
    </div>
  );
});

export const TemplateGallery = memo(function TemplateGallery({
  resume,
  selected,
  onSelect,
  columns = 2,
}: {
  resume: Resume;
  selected?: TemplateId;
  onSelect: (id: TemplateId) => void;
  columns?: 2 | 3 | 4;
}) {
  return (
    <div className="space-y-3">
      <p className="rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-800/50 dark:bg-emerald-950/40 dark:text-emerald-200">
        应届生与官网网申优先选「经典单栏」（简历自动筛选系统（ATS）解析低风险）；双栏与侧边栏模板更适合直接发给 HR 或现场面试。
      </p>
      <div
        className={cn(
          "grid gap-3",
          columns === 4 ? "grid-cols-2 sm:grid-cols-4" : columns === 3 ? "grid-cols-3" : "grid-cols-2"
        )}
      >
        {TEMPLATES.map((t, i) => {
          const active = selected === t.id;
          const badge = ATS_RISK_BADGE[t.atsRisk];
          const isRecommendedPrimary = Boolean(t.recommendedBadge);
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelect(t.id)}
              aria-pressed={active}
              className={cn(
                "relative flex flex-col items-center gap-1.5 rounded-lg border p-2 text-center transition-colors",
                active
                  ? "border-primary ring-2 ring-primary/30"
                  : isRecommendedPrimary
                    ? "border-emerald-300/80 bg-emerald-50/30 hover:border-primary/50 dark:border-emerald-800/60 dark:bg-emerald-950/20"
                    : "border-border hover:border-primary/50"
              )}
            >
              {t.recommendedBadge && (
                <span className="w-full truncate rounded bg-primary px-1.5 py-0.5 text-[11px] font-medium text-primary-foreground">
                  {t.recommendedBadge}
                </span>
              )}
              <TemplateThumb resume={resume} id={t.id} delay={i * 45} />
              <span className="text-sm font-medium text-foreground">{t.label}</span>
              <span
                className={cn(
                  "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium leading-tight",
                  RISK_BADGE_CLASS[t.atsRisk]
                )}
              >
                {badge.shortLabel}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
});
