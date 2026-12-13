"use client";

import { useCallback, useRef } from "react";
import { FileText, Palette } from "lucide-react";
import { FadeIn } from "@/components/shared/Animated";
import { DesignSidebarControls } from "./DesignPanel";
import { AccordionModuleList, AddModuleMenu } from "./SectionList";
import { useEditor } from "@/lib/store";
import { cn } from "@/lib/utils";

function useScrollToModule(scrollRef: React.RefObject<HTMLDivElement | null>) {
  return useCallback(
    (id: string) => {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          const container = scrollRef.current;
          if (!container) return;
          const card = container.querySelector<HTMLElement>(
            `[data-section-id="${CSS.escape(id)}"]`
          );
          if (!card) return;
          const containerRect = container.getBoundingClientRect();
          const cardRect = card.getBoundingClientRect();
          const relativeTop = cardRect.top - containerRect.top;
          if (relativeTop >= 8 && relativeTop <= containerRect.height * 0.45) return;
          const targetTop = relativeTop + container.scrollTop - 12;
          container.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
        });
      });
    },
    [scrollRef]
  );
}

export function EditorPanel() {
  const editorLeftTab = useEditor((s) => s.editorLeftTab);
  const setEditorLeftTab = useEditor((s) => s.setEditorLeftTab);
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollToModule = useScrollToModule(scrollRef);

  return (
    <div className="flex h-full flex-col overflow-hidden bg-background">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-background/95 px-3 py-1.5">
        <div
          role="tablist"
          aria-label="内容与设计切换"
          className="inline-flex shrink-0 items-center rounded-lg bg-muted/70 p-0.5"
        >
          <button
            type="button"
            role="tab"
            id="desktop-tab-content"
            aria-selected={editorLeftTab === "content"}
            aria-controls="desktop-panel-content"
            onClick={() => setEditorLeftTab("content")}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              editorLeftTab === "content"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <FileText className="size-3.5 shrink-0" aria-hidden />
            内容
          </button>
          <button
            type="button"
            role="tab"
            id="desktop-tab-design"
            aria-selected={editorLeftTab === "design"}
            aria-controls="desktop-panel-design"
            onClick={() => setEditorLeftTab("design")}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              editorLeftTab === "design"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Palette className="size-3.5 shrink-0" aria-hidden />
            设计
          </button>
        </div>

        {editorLeftTab === "content" && (
          <AddModuleMenu
            label="添加模块"
            variant="ghost"
            align="end"
            onAdded={scrollToModule}
            triggerClassName="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
          />
        )}
      </div>

      {editorLeftTab === "content" ? (
        <div
          ref={scrollRef}
          role="tabpanel"
          id="desktop-panel-content"
          aria-labelledby="desktop-tab-content"
          className="min-h-0 flex-1 overflow-y-auto p-3.5 pb-16"
        >
          <FadeIn>
            <AccordionModuleList onExpandModule={scrollToModule} showBottomAdd={false} />
          </FadeIn>
        </div>
      ) : (
        <div
          role="tabpanel"
          id="desktop-panel-design"
          aria-labelledby="desktop-tab-design"
          className="min-h-0 flex-1 overflow-y-auto p-4 pb-16"
        >
          <DesignSidebarControls />
        </div>
      )}
    </div>
  );
}

export function MobileEditorContent() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollToModule = useScrollToModule(scrollRef);

  return (
    <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto p-3 pb-20">
      <FadeIn>
        <AccordionModuleList onExpandModule={scrollToModule} />
      </FadeIn>
    </div>
  );
}
