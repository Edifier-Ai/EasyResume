"use client";

import { useState } from "react";
import { Layers, Palette } from "lucide-react";
import { DesignSidebarControls } from "./DesignPanel";
import { SectionList } from "./SectionList";
import { ModuleNavOverlay } from "./ModuleNavOverlay";
import { cn } from "@/lib/utils";

type SideTab = "modules" | "design";

/**
 * 桌面端左侧栏：「模块 / 设计」双标签页切换，
 * 模块列表与设计控件互不挤占，底部模块摘要栏仅停靠在模块视图且不悬浮遮挡任何控件。
 */
export function EditorSidePanel() {
  const [tab, setTab] = useState<SideTab>("modules");

  return (
    <div className="relative flex h-full flex-col">
      <div
        role="tablist"
        aria-label="左侧栏切换"
        className="flex shrink-0 border-b border-border bg-background/80 p-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "modules"}
          onClick={() => setTab("modules")}
          className={cn(
            "flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors",
            tab === "modules"
              ? "bg-muted text-foreground shadow-2xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Layers className="size-3.5" aria-hidden />
          模块
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "design"}
          onClick={() => setTab("design")}
          className={cn(
            "flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors",
            tab === "design"
              ? "bg-muted text-foreground shadow-2xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Palette className="size-3.5" aria-hidden />
          设计
        </button>
      </div>

      <div data-side-scroll className="min-h-0 flex-1 overflow-y-auto p-3">
        {tab === "modules" ? (
          <section aria-label="模块">
            <SectionList showSelectedCard={false} />
          </section>
        ) : (
          <section aria-label="设计">
            <DesignSidebarControls />
          </section>
        )}
      </div>

      {tab === "modules" && <ModuleNavOverlay />}
    </div>
  );
}
