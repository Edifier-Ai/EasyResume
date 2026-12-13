"use client";

import { useEffect, useState } from "react";
import { ArrowUp, Layers } from "lucide-react";
import { useEditor } from "@/lib/store";

/**
 * 停靠在左侧栏底部的模块摘要栏（非悬浮覆盖层），
 * 位于 [data-side-scroll] 滚动区之外，避免遮挡设计区控件或窄屏操作按钮。
 */
export function ModuleNavOverlay() {
  const sectionCount = useEditor((s) => s.resume?.sections.length ?? 0);
  const visibleCount = useEditor(
    (s) => s.resume?.sections.filter((x) => x.visible ?? true).length ?? 0
  );
  const selectedModule = useEditor((s) => s.selectedModule);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const sideScroll = document.querySelector<HTMLElement>("[data-side-scroll]");
    if (!sideScroll) return;
    const onScroll = () => setScrolled(sideScroll.scrollTop > 24);
    const rafId = window.requestAnimationFrame(onScroll);
    sideScroll.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      sideScroll.removeEventListener("scroll", onScroll);
    };
  }, []);

  const total = 1 + sectionCount;
  const shown = 1 + visibleCount;
  const label =
    shown === total ? `${total} 个模块` : `${total} 个模块 · ${shown} 显示`;

  const scrollToNav = () => {
    const sideScroll = document.querySelector<HTMLElement>("[data-side-scroll]");
    const nav = document.querySelector<HTMLElement>("[data-module-nav]");
    if (sideScroll) {
      sideScroll.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    nav?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="shrink-0 border-t border-border/70 bg-background/95 px-2.5 py-1.5 backdrop-blur">
      <button
        type="button"
        onClick={scrollToNav}
        title="回到模块列表"
        aria-label={`${label}，回到模块列表`}
        className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <Layers className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{label}</span>
          {selectedModule && (
            <span className="size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
          )}
        </span>
        {scrolled && (
          <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] text-primary">
            <ArrowUp className="size-3" aria-hidden />
            回顶部
          </span>
        )}
      </button>
    </div>
  );
}
