"use client";

import { Layers } from "lucide-react";
import { useEditor } from "@/lib/store";

/**
 * 模块分块导航（E①）：悬浮胶囊，常驻编辑面板右下，
 * 显示「N 个模块（含基本信息）· M 在预览中显示」。
 * 点击平滑滚回模块列表顶部（锚点 data-module-nav）。
 */
export function ModuleNavOverlay() {
  const sectionCount = useEditor((s) => s.resume?.sections.length ?? 0);
  const visibleCount = useEditor((s) => s.resume?.sections.filter((x) => x.visible ?? true).length ?? 0);
  const selectedModule = useEditor((s) => s.selectedModule);

  const total = 1 + sectionCount; // 含基本信息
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
    <button
      type="button"
      onClick={scrollToNav}
      title="回到模块列表"
      aria-label={`${label}，回到模块列表`}
      className="absolute bottom-4 right-4 z-20 flex items-center gap-1.5 rounded-full border border-border bg-background/95 px-3 py-1.5 text-xs font-medium shadow-lg backdrop-blur transition-colors hover:border-primary/60 hover:text-primary"
    >
      <Layers className="size-3.5 text-muted-foreground" aria-hidden />
      {label}
      {selectedModule && <span className="size-1.5 rounded-full bg-primary" aria-hidden />}
    </button>
  );
}
