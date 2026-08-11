"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Maximize2, Minimize2, X, ZoomIn, ZoomOut } from "lucide-react";
import { ResumePreview } from "./ResumePreview";
import { Button } from "@/components/ui/button";
import { useEditor } from "@/lib/store";
import { locateSection } from "@/lib/locate";
import { A4_WIDTH_PX, A4_HEIGHT_PX } from "@/lib/layout";
import type { Resume } from "@/lib/types";

const A4_WIDTH = A4_WIDTH_PX; // A4 @ 96dpi
const A4_HEIGHT = A4_HEIGHT_PX;

// ---------------------------------------------------------------------------
// I4：页数估算对外订阅（DesignPanel 在 autoOnePage 开关旁显示，同包模块级即可，
// 不必进全局 store；单消费者，后订阅覆盖前订阅）
// ---------------------------------------------------------------------------

export interface PageEstimate {
  /** 按原始内容高度估算的页数（内容未超一页时为 1） */
  pages: number;
  autoOnePage: boolean;
  /** autoOnePage 已开但缩放触底（k≤0.6）仍有内容超出 */
  clamped: boolean;
}

let pageEstimateListener: ((info: PageEstimate) => void) | null = null;
let lastPageEstimate: PageEstimate | null = null;

/** DesignPanel 打开时订阅；订阅即刻回放最近一次估算。返回取消订阅函数。 */
export function subscribePageEstimate(listener: (info: PageEstimate) => void): () => void {
  pageEstimateListener = listener;
  if (lastPageEstimate) listener(lastPageEstimate);
  return () => {
    if (pageEstimateListener === listener) pageEstimateListener = null;
  };
}

/**
 * 多页预览仍使用一份连续 DOM，避免为每一页重复渲染整份简历。
 * 页界线只做视觉定位，不参与布局，因此不会遮断或重复正文。
 */
function PageGuides({ pages }: { pages: number }) {
  if (pages <= 1) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-20" aria-hidden>
      {Array.from({ length: pages - 1 }, (_, index) => {
        const nextPage = index + 2;
        return (
          <div
            key={nextPage}
            className="absolute inset-x-0 border-t border-dashed border-primary/35"
            style={{ top: (index + 1) * A4_HEIGHT }}
          >
            <span className="absolute right-2 top-1 rounded bg-background/90 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground shadow-sm">
              第 {nextPage} / {pages} 页
            </span>
          </div>
        );
      })}
    </div>
  );
}

/**
 * 预览面板：以 A4 比例渲染简历并缩放适配容器宽度。
 * 实时预览（E1.3）：store 更新即重渲染，< 100ms 反映。
 *
 * I3：点击预览区块定位回编辑器；编辑区聚焦时对应区块淡色描边。
 * I4：内容超一页时浮提示（含「开启自动一页纸」入口）。
 * I5：点击「放大」进全屏 overlay（ESC 关闭，按视口重算 scale，可 zoom 步进）。
 */
export function PreviewPane({ resume }: { resume: Resume }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.6);
  const setLayout = useEditor((s) => s.setLayout);

  // I3：编辑区聚焦的分区/条目（focusin 冒泡捕获，映射到预览描边）
  const [focusTarget, setFocusTarget] = useState<{ sectionId?: string; itemId?: string } | null>(null);
  // I4：AutoOnePage 上抛的原始内容高度与缩放 k
  const [measure, setMeasure] = useState<{ h: number; k: number } | null>(null);
  // I5：全屏放大
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [viewport, setViewport] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const width = el.clientWidth;
      if (width > 0) setScale(Math.min(1, (width - 8) / A4_WIDTH));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // I3：编辑区 focusin → 找到所在 data-item-id / data-section-id → 预览描边
  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      if (!t) return;
      if (containerRef.current?.contains(t)) return; // 预览自身（按钮等）不联动
      const itemEl = t.closest("[data-item-id]");
      const sectionEl = t.closest("[data-section-id]");
      const itemId = itemEl?.getAttribute("data-item-id") ?? undefined;
      const sectionId = sectionEl?.getAttribute("data-section-id") ?? undefined;
      setFocusTarget(itemId || sectionId ? { sectionId, itemId } : null);
    };
    const onFocusOut = (e: FocusEvent) => {
      const next = e.relatedTarget instanceof Element ? e.relatedTarget : null;
      // 焦点离开编辑区块（或落到预览容器内）时清除描边；区块间移动由 focusin 立即重置
      if (!next || !next.closest("[data-item-id], [data-section-id]") || containerRef.current?.contains(next)) {
        setFocusTarget(null);
      }
    };
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  // I3：预览点击 → 定位编辑器。移动端可能停在预览页签，先切回编辑页签再定位。
  const handleLocate = useCallback((sectionId?: string, itemId?: string) => {
    setZoomOpen(false);
    const { mobileView, setMobileView } = useEditor.getState();
    if (mobileView !== "edit") setMobileView("edit");
    // 双 rAF 等页签切换落 DOM；locate.ts 内另有隐藏节点轮询兜底
    requestAnimationFrame(() => {
      requestAnimationFrame(() => locateSection(sectionId, itemId));
    });
  }, []);

  // I4：测量回调用稳定引用，避免 AutoOnePage 的 effect 反复重建
  const handleMeasure = useCallback((h: number, k: number) => {
    setMeasure((prev) =>
      prev && Math.abs(prev.h - h) < 2 && Math.abs(prev.k - k) < 0.005 ? prev : { h, k }
    );
  }, []);

  const autoOnePage = resume.meta.layout.autoOnePage;
  const pages = measure ? Math.max(1, Math.ceil(measure.h / A4_HEIGHT)) : 1;
  // 关闭自动一页纸：内容实际高度超一页
  const multiPage = !autoOnePage && measure != null && measure.h > A4_HEIGHT + 1;
  // 开启自动一页纸：缩放触底（k≤0.6）仍超页
  const clamped =
    autoOnePage && measure != null && measure.k <= 0.6 + 1e-6 && measure.h * measure.k > A4_HEIGHT + 1;
  // 原始内容超过一页时，即使最终能缩进单页，也给出缩放比例与直接关闭入口。
  // 这样内容很长、字号被压得过小时，不必再去设计面板里寻找开关。
  const compressed = autoOnePage && measure != null && pages > 1;
  // 关闭一页纸时把画布扩展到完整页数；开启时仍保持单页缩放语义。
  const visiblePages = multiPage ? pages : 1;
  const previewHeight = visiblePages * A4_HEIGHT;

  // 页数估算上抛给 DesignPanel（开关旁展示）
  useEffect(() => {
    if (!measure) return;
    const info: PageEstimate = { pages, autoOnePage, clamped };
    lastPageEstimate = info;
    pageEstimateListener?.(info);
  }, [measure, pages, autoOnePage, clamped]);

  // I5：全屏 overlay 的视口监听 / ESC / +/- 快捷键 / 滚动锁定
  useEffect(() => {
    if (!zoomOpen) return;
    const update = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    update();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomOpen(false);
      else if (e.key === "+" || e.key === "=") setZoom((z) => Math.min(3, +(z + 0.15).toFixed(2)));
      else if (e.key === "-") setZoom((z) => Math.max(0.4, +(z - 0.15).toFixed(2)));
    };
    window.addEventListener("resize", update);
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [zoomOpen]);

  const fitScale =
    viewport.w > 0 ? Math.min(1, (viewport.w - 32) / A4_WIDTH, (viewport.h - 120) / A4_HEIGHT) : 0.6;
  const overlayScale = fitScale * zoom;

  return (
    <div ref={containerRef} className="w-full">
      {/* 多页提示放在纸张外，不再覆盖第一页底部正文。 */}
      {(multiPage || compressed) && (
        <div className="mx-auto mb-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-background/95 px-3 py-2 text-xs shadow-sm">
          {multiPage ? (
            <>
              <span>内容共 {pages} 页，已展开完整预览；导出 PDF 也会分为多页</span>
              <Button
                size="sm"
                variant="outline"
                className="h-6 shrink-0 px-2 text-xs"
                onClick={() => setLayout({ autoOnePage: true })}
              >
                开启自动一页纸
              </Button>
            </>
          ) : (
            <>
              <span>
                {clamped
                  ? `已缩放至 ${Math.round((measure?.k ?? 1) * 100)}%，仍有内容超出；原始内容约 ${pages} 页`
                  : `自动一页纸已缩放至 ${Math.round((measure?.k ?? 1) * 100)}%，原始内容约 ${pages} 页`}
              </span>
              <Button
                size="sm"
                variant={clamped ? "default" : "outline"}
                className="h-6 shrink-0 px-2 text-xs"
                onClick={() => setLayout({ autoOnePage: false })}
              >
                关闭一页纸，按 {pages} 页展示
              </Button>
            </>
          )}
        </div>
      )}
      <div
        key={resume.meta.templateId}
        className="animate-enter-fade-up relative mx-auto"
        style={{ width: A4_WIDTH * scale, height: previewHeight * scale }}
      >
        <div
          className="resume-page absolute left-0 top-0 origin-top-left overflow-hidden"
          style={{
            width: A4_WIDTH,
            height: previewHeight,
            transform: `scale(${scale})`,
          }}
        >
          {/* 测量层始终以单张 A4 为基准，避免展示层扩高后 h-full 反向锁死页数。 */}
          <div style={{ height: A4_HEIGHT }}>
            <ResumePreview
              resume={resume}
              interactive
              activeSectionId={focusTarget?.sectionId}
              activeItemId={focusTarget?.itemId}
              onLocate={handleLocate}
              onMeasure={handleMeasure}
            />
          </div>
          <PageGuides pages={visiblePages} />
        </div>

        {/* I5：放大入口（中宽预览被挤压时的逃生门） */}
        <Button
          variant="outline"
          size="icon"
          className="absolute right-2 top-2 z-10 size-8 bg-background/90 shadow-sm backdrop-blur"
          onClick={() => {
            setZoom(1);
            setZoomOpen(true);
          }}
          aria-label="放大预览"
          title="放大预览"
        >
          <Maximize2 className="size-4" />
        </Button>

      </div>

      {/* I5：全屏放大 overlay（ESC 关闭，按视口重算 scale，支持 zoom 步进） */}
      {zoomOpen && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="预览放大"
          className="preview-stage fixed inset-0 z-50 flex flex-col"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2">
            <p className="text-sm font-medium">预览放大</p>
            <div className="flex items-center gap-0.5">
              <Button
                variant="ghost"
                size="icon"
                aria-label="缩小"
                onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.15).toFixed(2)))}
              >
                <ZoomOut className="size-4" />
              </Button>
              <span className="w-12 text-center text-xs tabular-nums text-muted-foreground">
                {Math.round(overlayScale * 100)}%
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label="放大"
                onClick={() => setZoom((z) => Math.min(3, +(z + 0.15).toFixed(2)))}
              >
                <ZoomIn className="size-4" />
              </Button>
              <Button variant="ghost" size="sm" className="ml-1 h-8 text-xs" onClick={() => setZoom(1)}>
                重置
              </Button>
              <Button variant="ghost" size="icon" aria-label="关闭放大预览" onClick={() => setZoomOpen(false)}>
                <X className="size-4" />
              </Button>
            </div>
          </div>
          <div className="flex-1 overflow-auto p-4">
            <div
              className="relative mx-auto"
              style={{ width: A4_WIDTH * overlayScale, height: previewHeight * overlayScale }}
            >
              <div
                className="resume-page absolute left-0 top-0 origin-top-left overflow-hidden"
                style={{
                  width: A4_WIDTH,
                  height: previewHeight,
                  transform: `scale(${overlayScale})`,
                }}
              >
                <div style={{ height: A4_HEIGHT }}>
                  <ResumePreview
                    resume={resume}
                    interactive
                    activeSectionId={focusTarget?.sectionId}
                    activeItemId={focusTarget?.itemId}
                    onLocate={handleLocate}
                  />
                </div>
                <PageGuides pages={visiblePages} />
              </div>
            </div>
          </div>
          <p className="flex items-center justify-center gap-1 border-t border-border py-1.5 text-[11px] text-muted-foreground">
            <Minimize2 className="size-3" aria-hidden /> 按 Esc 或点右上「×」退出
          </p>
        </div>,
        document.body
      )}
    </div>
  );
}
