"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { ResumePreview } from "@/components/preview/ResumePreview";
import { A4_WIDTH_PX, A4_HEIGHT_PX } from "@/lib/layout";
import type { Resume, TemplateId } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * 共享模板画廊：
 * - React.memo 避免每次按键重渲染缩略图；
 * - 缩略图内强制关闭 githubContributionsVisible，防止展开 12 套画廊时并发发起 12+ 次外网请求；
 * - 模板一句话说明与真实渲染逻辑保持严格一致。
 */

export const TEMPLATES: { id: TemplateId; label: string; desc: string }[] = [
  { id: "classic", label: "经典单栏", desc: "最 ATS 友好" },
  { id: "modern", label: "现代双栏", desc: "左彩栏·右主栏" },
  { id: "minimal", label: "极简", desc: "纯黑白·细线" },
  { id: "elegant", label: "典雅", desc: "宋体·居中" },
  { id: "banner-curve", label: "弧形页眉", desc: "彩眉·弧底" },
  { id: "banner-flat", label: "平直页眉", desc: "彩眉·利落" },
  { id: "header-dark", label: "深色页眉", desc: "深底眉·沉稳" },
  { id: "sidebar-left", label: "左侧边栏", desc: "左彩栏·技能" },
  { id: "sidebar-right", label: "右侧边栏", desc: "左主栏·右彩栏" },
  { id: "timeline", label: "时间线", desc: "圆点脉络" },
  { id: "compact", label: "紧凑商务", desc: "高密度单栏" },
  { id: "card", label: "卡片分区", desc: "圆角分块" },
];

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
          <ResumePreview resume={sample} minSheetHeight={A4_HEIGHT_PX} />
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
    <div
      className={cn(
        "grid gap-3",
        columns === 4 ? "grid-cols-2 sm:grid-cols-4" : columns === 3 ? "grid-cols-3" : "grid-cols-2"
      )}
    >
      {TEMPLATES.map((t, i) => {
        const active = selected === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onSelect(t.id)}
            aria-pressed={active}
            className={cn(
              "flex flex-col items-center gap-1.5 rounded-lg border p-2 text-center transition-colors",
              active
                ? "border-primary ring-2 ring-primary/30"
                : "border-border hover:border-primary/50"
            )}
          >
            <TemplateThumb resume={resume} id={t.id} delay={i * 45} />
            <span className="text-sm font-medium">{t.label}</span>
            <span className="text-[11px] text-muted-foreground">{t.desc}</span>
          </button>
        );
      })}
    </div>
  );
});
