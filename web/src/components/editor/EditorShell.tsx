"use client";

import { MonitorSmartphone } from "lucide-react";
import { TopBar } from "./TopBar";
import { BasicsEditor } from "./BasicsEditor";
import { SectionList } from "./SectionList";
import { CheckupPanel } from "@/components/checkup/CheckupPanel";
import { PreviewPane } from "@/components/preview/PreviewPane";
import { useEditor } from "@/lib/store";

/**
 * 编辑器主界面：左侧编辑区 + 右侧（体检面板 + 实时预览）。
 * 移动端（E1.11）：仅预览与导出，编辑提示去桌面端。
 */
export function EditorShell() {
  const resume = useEditor((s) => s.resume);
  if (!resume) return null;

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <TopBar />

      {/* 移动端提示 */}
      <div className="flex items-center gap-2 border-b border-warning/30 bg-warning/10 px-4 py-2 text-sm text-warning md:hidden">
        <MonitorSmartphone className="size-4" />
        移动端仅支持预览与导出，请在桌面端编辑
      </div>

      <main className="flex flex-1 overflow-hidden">
        {/* 编辑区（桌面端） */}
        <div className="hidden w-[46%] min-w-[380px] flex-col overflow-y-auto border-r border-border bg-muted/20 p-4 md:flex">
          <div className="space-y-4 pb-16">
            <BasicsEditor />
            <SectionList />
          </div>
        </div>

        {/* 右侧：体检 + 预览 */}
        <div className="flex flex-1 flex-col overflow-y-auto bg-muted/10 p-4">
          <div className="mx-auto w-full max-w-3xl space-y-4 pb-16">
            <div className="hidden md:block">
              <CheckupPanel />
            </div>
            <PreviewPane resume={resume} />
          </div>
        </div>
      </main>
    </div>
  );
}
