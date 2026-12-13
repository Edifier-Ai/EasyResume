"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  FileSearch,
  Maximize2,
  Minimize2,
  Scan,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { ResumePreview } from "./ResumePreview";
import { AtsTextPreviewDialog } from "./AtsTextPreviewDialog";
import { Button } from "@/components/ui/button";
import { useEditor } from "@/lib/store";
import { locateResumeTarget } from "@/lib/locate";
import {
  clearPreviewFocus,
  pinPreviewTarget,
  setDomPreviewTarget,
  usePreviewFocus,
  type PreviewFocusTarget,
} from "@/lib/previewFocus";
import { A4_WIDTH_PX, A4_HEIGHT_PX } from "@/lib/layout";
import type { Resume } from "@/lib/types";

const A4_WIDTH = A4_WIDTH_PX;
const A4_HEIGHT = A4_HEIGHT_PX;

export interface PageEstimate {
  /** 按原始内容高度估算的页数（内容未超一页时为 1） */
  pages: number;
  autoOnePage: boolean;
  /** autoOnePage 已开但缩放触底（k≤0.6）仍有内容超出 */
  clamped: boolean;
}

const pageEstimateListeners = new Set<(info: PageEstimate) => void>();
let lastPageEstimate: PageEstimate | null = null;

/** DesignPanel 与左侧栏设计区共享订阅；订阅即刻回放最近一次估算。 */
export function subscribePageEstimate(listener: (info: PageEstimate) => void): () => void {
  pageEstimateListeners.add(listener);
  if (lastPageEstimate) listener(lastPageEstimate);
  return () => {
    pageEstimateListeners.delete(listener);
  };
}

function PageGuides({ pages, pageMargin }: { pages: number; pageMargin: number }) {
  if (pages <= 1) return null;
  const effectivePageStep = Math.max(600, A4_HEIGHT - Math.round(pageMargin * 0.5));
  return (
    <div className="pointer-events-none absolute inset-0 z-20" aria-hidden>
      {Array.from({ length: pages - 1 }, (_, index) => {
        const nextPage = index + 2;
        const top = Math.min((index + 1) * A4_HEIGHT, (index + 1) * effectivePageStep);
        return (
          <div
            key={nextPage}
            className="absolute inset-x-0 border-t border-dashed border-primary/40"
            style={{ top }}
          >
            <span className="absolute right-2 top-1 rounded bg-background/95 px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground shadow-sm">
              第 {nextPage} / {pages} 页（PDF 参考分页线）
            </span>
          </div>
        );
      })}
    </div>
  );
}

interface PreviewPaneProps {
  resume: Resume;
  /** 整页适配首屏（桌面默认开启，确保 1280×712 首屏无滚动完整预览单页 A4） */
  fitToViewport?: boolean;
  /** 点击预览段落定位到编辑器后的额外回调（如关闭手机预览浮层） */
  onLocated?: () => void;
}

const OVERLAY_PORTAL_SELECTOR = [
  "[data-radix-popper-content-wrapper]",
  '[data-slot="select-content"]',
  '[data-slot="popover-content"]',
  '[data-slot="dialog-content"]',
  '[data-slot="alert-dialog-content"]',
  '[data-slot="dropdown-menu-content"]',
  '[role="listbox"]',
  '[role="dialog"]',
  '[role="alertdialog"]',
].join(", ");

const TEXT_FOCUS_CONTROL_SELECTOR =
  'input:not([type="file"]):not([type="hidden"]), textarea, select, [contenteditable="true"]';

function isOverlayPortalElement(el: Element | null): boolean {
  return Boolean(el?.closest(OVERLAY_PORTAL_SELECTOR));
}

function readEditorTargetFromElement(el: Element | null): PreviewFocusTarget | null {
  if (!el || el.closest(".resume-page")) return null;
  const basicField =
    el.closest("[data-basic-field]")?.getAttribute("data-basic-field") ?? undefined;
  const itemId = el.closest("[data-item-id]")?.getAttribute("data-item-id") ?? undefined;
  const sectionId =
    el.closest("[data-section-id]")?.getAttribute("data-section-id") ??
    (basicField ? "basics" : undefined);
  if (!basicField && !itemId && !sectionId) return null;
  return { sectionId, itemId, basicField };
}

export function PreviewPane({
  resume,
  fitToViewport = true,
  onLocated,
}: PreviewPaneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const paperSlotRef = useRef<HTMLDivElement>(null);
  const [fitMode, setFitMode] = useState<"page" | "width">(
    fitToViewport ? "page" : "width"
  );
  const [boxMetrics, setBoxMetrics] = useState({ width: 520, availHeight: 560 });
  const setLayout = useEditor((s) => s.setLayout);
  const selectedModule = useEditor((s) => s.selectedModule);
  const moduleCollapsed = useEditor((s) => s.moduleCollapsed);

  const focusTarget = usePreviewFocus();
  const basicsEditing =
    (!moduleCollapsed && selectedModule === "basics") ||
    focusTarget?.sectionId === "basics" ||
    Boolean(focusTarget?.basicField);
  const [measure, setMeasure] = useState<{ h: number; k: number } | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [atsOpen, setAtsOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [viewport, setViewport] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const width = el.clientWidth;
      const slotTop = paperSlotRef.current?.getBoundingClientRect().top ?? 150;
      const availHeight = Math.max(360, window.innerHeight - slotTop - 20);
      if (width > 0) {
        setBoxMetrics((prev) =>
          Math.abs(prev.width - width) < 2 && Math.abs(prev.availHeight - availHeight) < 4
            ? prev
            : { width, availHeight }
        );
      }
    };
    const raf = window.requestAnimationFrame(update);
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener("resize", update);
    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  useEffect(() => {
    let focusOutRaf = 0;

    const onPointerDown = (e: PointerEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      if (!t) return;
      if (containerRef.current?.contains(t) || isOverlayPortalElement(t)) return;
      const target = readEditorTargetFromElement(t);
      if (target) {
        if (t.closest(TEXT_FOCUS_CONTROL_SELECTOR)) {
          setDomPreviewTarget(target);
        } else {
          pinPreviewTarget(target);
        }
        return;
      }
      if (!t.closest("[data-edit-panel]")) {
        clearPreviewFocus();
      }
    };

    const onFocusIn = (e: FocusEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      if (!t || containerRef.current?.contains(t) || isOverlayPortalElement(t)) return;
      const target = readEditorTargetFromElement(t);
      if (target) setDomPreviewTarget(target);
    };

    const onFocusOut = () => {
      window.cancelAnimationFrame(focusOutRaf);
      focusOutRaf = window.requestAnimationFrame(() => {
        const active = document.activeElement;
        if (containerRef.current && active && containerRef.current.contains(active)) return;
        if (isOverlayPortalElement(active)) return;
        setDomPreviewTarget(readEditorTargetFromElement(active));
      });
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      window.cancelAnimationFrame(focusOutRaf);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  useEffect(() => {
    if (!focusTarget) return;
    const slot = paperSlotRef.current;
    if (!slot) return;
    const scroller = slot.closest<HTMLElement>(".overflow-y-auto");
    if (!scroller) return;

    const selector = focusTarget.basicField
      ? `[data-basic-field="${CSS.escape(focusTarget.basicField)}"]`
      : focusTarget.itemId
        ? `[data-item-id="${CSS.escape(focusTarget.itemId)}"]`
        : focusTarget.sectionId
          ? `[data-section-id="${CSS.escape(focusTarget.sectionId)}"]`
          : null;
    if (!selector) return;

    const targetEl = slot.querySelector<HTMLElement>(selector);
    if (!targetEl) return;

    const scrollerRect = scroller.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    const outAbove = targetRect.top < scrollerRect.top + 16;
    const outBelow = targetRect.bottom > scrollerRect.bottom - 16;
    if (!outAbove && !outBelow) return;

    const nextTop =
      targetRect.top - scrollerRect.top + scroller.scrollTop - scrollerRect.height * 0.25;
    scroller.scrollTo({ top: Math.max(0, nextTop), behavior: "smooth" });
  }, [focusTarget]);

  const handleLocate = useCallback(
    (sectionId?: string, itemId?: string, basicField?: string) => {
      setZoomOpen(false);
      onLocated?.();
      locateResumeTarget(sectionId, itemId, basicField);
    },
    [onLocated]
  );

  const handleMeasure = useCallback((h: number, k: number) => {
    setMeasure((prev) =>
      prev && Math.abs(prev.h - h) < 2 && Math.abs(prev.k - k) < 0.005 ? prev : { h, k }
    );
  }, []);

  const autoOnePage = resume.meta.layout.autoOnePage;
  const pages = measure ? Math.max(1, Math.ceil(measure.h / A4_HEIGHT)) : 1;
  const multiPage = !autoOnePage && measure != null && measure.h > A4_HEIGHT + 1;
  const clamped =
    autoOnePage &&
    measure != null &&
    measure.k <= 0.6 + 1e-6 &&
    measure.h * measure.k > A4_HEIGHT + 1;
  const compressed = autoOnePage && measure != null && pages > 1;
  const visiblePages = multiPage
    ? pages
    : clamped && measure
      ? Math.max(2, Math.ceil((measure.h * measure.k) / A4_HEIGHT))
      : 1;
  const previewHeight = visiblePages * A4_HEIGHT;

  const widthScale = Math.min(1, Math.max(0.32, (boxMetrics.width - 8) / A4_WIDTH));
  const pageFitScale = Math.min(
    widthScale,
    Math.max(0.4, (boxMetrics.availHeight - 4) / A4_HEIGHT)
  );
  const scale = fitMode === "page" && visiblePages === 1 ? pageFitScale : widthScale;

  useEffect(() => {
    if (!measure) return;
    const info: PageEstimate = { pages, autoOnePage, clamped };
    lastPageEstimate = info;
    for (const listener of pageEstimateListeners) listener(info);
  }, [measure, pages, autoOnePage, clamped]);

  useEffect(() => {
    if (!zoomOpen) return;
    const update = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    const raf = window.requestAnimationFrame(update);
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
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", update);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [zoomOpen]);

  const fitScale =
    viewport.w > 0
      ? Math.min(1, (viewport.w - 32) / A4_WIDTH, (viewport.h - 120) / A4_HEIGHT)
      : 0.6;
  const overlayScale = fitScale * zoom;

  return (
    <div ref={containerRef} className="w-full">
      <div className="mx-auto mb-2 flex flex-wrap items-center justify-between gap-1.5 rounded-md border border-border bg-background/95 px-2.5 py-1.5 text-xs shadow-sm">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-muted-foreground">
          {multiPage ? (
            <>
              <span className="text-foreground">共 {pages} 页，导出 PDF 同步分页</span>
              <Button
                size="sm"
                variant="outline"
                className="h-6 shrink-0 px-2 text-xs"
                onClick={() => setLayout({ autoOnePage: true })}
              >
                开启自动一页纸
              </Button>
            </>
          ) : compressed ? (
            <>
              <span className="text-foreground">
                {clamped
                  ? `已缩至最小可读比例，按 ${visiblePages} 页完整展示`
                  : `已自动缩放至 ${Math.round((measure?.k ?? 1) * 100)}%（原约 ${pages} 页）`}
              </span>
              <Button
                size="sm"
                variant={clamped ? "default" : "outline"}
                className="h-6 shrink-0 px-2 text-xs"
                onClick={() => setLayout({ autoOnePage: false })}
              >
                关闭一页纸
              </Button>
            </>
          ) : (
            <span className="truncate">第 1 / 1 页 · 点击简历段落可定位编辑</span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {fitToViewport && visiblePages === 1 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 shrink-0 gap-1 px-2 text-xs"
              onClick={() => setFitMode((m) => (m === "page" ? "width" : "page"))}
              aria-label={fitMode === "page" ? "切换为按宽铺满" : "切换为整页适配首屏"}
              title={fitMode === "page" ? "按宽度放大查看" : "整页适配首屏"}
            >
              <Scan className="size-3.5" aria-hidden />
              <span className="hidden sm:inline">
                {fitMode === "page" ? "按宽铺满" : "整页适配"}
              </span>
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 shrink-0 gap-1 px-2 text-xs"
            onClick={() => setAtsOpen(true)}
            aria-label="HR / ATS 看到的内容"
            title="查看网申系统（ATS）读到的纯文本顺序"
          >
            <FileSearch className="size-3.5" aria-hidden />
            <span>ATS 视角</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 shrink-0 gap-1 px-2 text-xs"
            onClick={() => {
              setZoom(1);
              setZoomOpen(true);
            }}
            aria-label="放大预览"
            title="全屏放大预览"
          >
            <Maximize2 className="size-3.5" aria-hidden />
            <span>放大</span>
          </Button>
        </div>
      </div>

      <div ref={paperSlotRef}>
        <div
          key={resume.meta.templateId}
          className="animate-enter-fade-up relative mx-auto"
          style={{ width: A4_WIDTH * scale, height: previewHeight * scale }}
        >
          <div
            className="resume-page absolute left-0 top-0 origin-top-left"
            style={{
              width: A4_WIDTH,
              minHeight: previewHeight,
              transform: `scale(${scale})`,
            }}
          >
            <ResumePreview
              resume={resume}
              interactive
              activeSectionId={focusTarget?.sectionId}
              activeItemId={focusTarget?.itemId}
              activeBasicField={focusTarget?.basicField}
              expandBasicsPlaceholders={basicsEditing}
              onLocate={handleLocate}
              onMeasure={handleMeasure}
              minSheetHeight={previewHeight}
            />
            <PageGuides pages={visiblePages} pageMargin={resume.meta.layout.pageMargin} />
          </div>
        </div>
      </div>

      <AtsTextPreviewDialog open={atsOpen} onOpenChange={setAtsOpen} resume={resume} />

      {zoomOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="预览放大"
            className="preview-stage fixed inset-0 z-50 flex flex-col"
          >
            <div className="flex items-center justify-between gap-2 border-b border-border bg-background/95 px-4 py-2">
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
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="重置缩放"
                  onClick={() => setZoom(1)}
                >
                  <Minimize2 className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="关闭预览放大"
                  onClick={() => setZoomOpen(false)}
                >
                  <X className="size-4" />
                </Button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-6">
              <div
                className="relative mx-auto"
                style={{ width: A4_WIDTH * overlayScale, height: previewHeight * overlayScale }}
              >
                <div
                  className="resume-page absolute left-0 top-0 origin-top-left"
                  style={{
                    width: A4_WIDTH,
                    minHeight: previewHeight,
                    transform: `scale(${overlayScale})`,
                  }}
                >
                  <ResumePreview
                    resume={resume}
                    interactive
                    activeSectionId={focusTarget?.sectionId}
                    activeItemId={focusTarget?.itemId}
                    activeBasicField={focusTarget?.basicField}
                    expandBasicsPlaceholders={basicsEditing}
                    onLocate={handleLocate}
                    minSheetHeight={previewHeight}
                  />
                  <PageGuides pages={visiblePages} pageMargin={resume.meta.layout.pageMargin} />
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
