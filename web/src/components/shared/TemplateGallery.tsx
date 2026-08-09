"use client";

import { useEffect, useRef, useState } from "react";
import { ResumePreview } from "@/components/preview/ResumePreview";
import { A4_WIDTH_PX, A4_HEIGHT_PX } from "@/lib/layout";
import type { Resume, TemplateId } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * 共享模板画廊（I1：模板盲选 → 真实缩略）。
 * 缩略图用 ResumePreview 以固定 A4 宽度渲染后 CSS transform scale 缩小，
 * 所见即所得；懒渲染（骨架占位 + 逐卡 stagger 挂载）避免一次性多份完整渲染。
 *
 * 供 DesignPanel 与 dashboard 新建流程（F5）复用：
 * - TEMPLATES：模板元数据（id/名称/一句话说明）
 * - TemplateThumb：单张真实缩略
 * - TemplateGallery：可选中的模板卡网格
 */

export const TEMPLATES: { id: TemplateId; label: string; desc: string }[] = [
  { id: "classic", label: "经典单栏", desc: "最 ATS 友好" },
  { id: "modern", label: "现代双栏", desc: "侧栏强调" },
  { id: "minimal", label: "极简", desc: "无彩色·细线" },
  { id: "elegant", label: "典雅", desc: "宋体·居中" },
  { id: "banner-curve", label: "弧形页眉", desc: "彩眉·圆润" },
  { id: "banner-flat", label: "平直页眉", desc: "彩眉·利落" },
  { id: "header-dark", label: "深色页眉", desc: "主题色·沉稳" },
  { id: "sidebar-left", label: "左侧边栏", desc: "彩栏·技能" },
  { id: "sidebar-right", label: "右侧边栏", desc: "主栏在左" },
  { id: "timeline", label: "时间线", desc: "圆点脉络" },
  { id: "compact", label: "紧凑商务", desc: "高密度" },
  { id: "card", label: "卡片分区", desc: "圆角分块" },
];

/** 缩略容器：按自身实际宽度算 scale，A4 比例固定 */
export function TemplateThumb({
  resume,
  id,
  delay = 0,
  className,
}: {
  /** 内容样本简历；渲染时会把 templateId 覆盖为 id */
  resume: Resume;
  id: TemplateId;
  /** 懒渲染延迟（ms），用于多卡 stagger 挂载 */
  delay?: number;
  className?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [ready, setReady] = useState(false);

  // 懒渲染：先骨架占位，稍后再挂真实 ResumePreview，避免打开面板瞬间 4 份完整渲染
  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), 60 + delay);
    return () => window.clearTimeout(t);
  }, [delay]);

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

  const sample: Resume = { ...resume, meta: { ...resume.meta, templateId: id } };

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
          <ResumePreview resume={sample} />
        </div>
      )}
    </div>
  );
}

/**
 * 模板卡网格。
 * @param resume 内容样本（真实缩略用当前简历内容渲染，切模板不丢内容所见即所得）
 * @param selected 当前选中模板 id
 * @param onSelect 点击模板卡回调
 * @param columns 网格列数（2=设计面板，3=设计面板多模板，4=dashboard 新建弹窗等宽场景）
 */
export function TemplateGallery({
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
    >      {TEMPLATES.map((t, i) => {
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
            <TemplateThumb resume={resume} id={t.id} delay={i * 70} />
            <span className="text-sm font-medium">{t.label}</span>
            <span className="text-[11px] text-muted-foreground">{t.desc}</span>
          </button>
        );
      })}
    </div>
  );
}
