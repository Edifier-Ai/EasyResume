"use client";

import { useState } from "react";
import { PencilLine, ShieldCheck, Eye } from "lucide-react";
import { TopBar } from "./TopBar";
import { BasicsEditor } from "./BasicsEditor";
import { SectionList } from "./SectionList";
import { CheckupPanel } from "@/components/checkup/CheckupPanel";
import { PreviewPane } from "@/components/preview/PreviewPane";
import { FadeIn } from "@/components/shared/Animated";
import { useEditor } from "@/lib/store";
import { cn } from "@/lib/utils";

type MobileView = "edit" | "checkup" | "preview";

const MOBILE_TABS: { id: MobileView; label: string; icon: React.ReactNode }[] = [
  { id: "edit", label: "编辑", icon: <PencilLine className="size-4" /> },
  { id: "checkup", label: "体检", icon: <ShieldCheck className="size-4" /> },
  { id: "preview", label: "预览", icon: <Eye className="size-4" /> },
];

/**
 * 编辑器主界面。
 * 桌面：左编辑 + 右（体检 + 预览）。
 * 移动端（E1.11 升级）：底部"编辑/体检/预览"三页签，可编辑而非仅预览。
 */
export function EditorShell() {
  const resume = useEditor((s) => s.resume);
  const [mobileView, setMobileView] = useState<MobileView>("edit");
  if (!resume) return null;

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <TopBar />

      {/* 移动端页签 */}
      <div className="flex border-b border-border md:hidden">
        {MOBILE_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setMobileView(t.id)}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 py-2.5 text-sm transition-colors",
              mobileView === t.id
                ? "border-b-2 border-primary font-medium text-primary"
                : "text-muted-foreground"
            )}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      <main className="flex flex-1 overflow-hidden">
        {/* 编辑区 */}
        <div
          className={cn(
            "w-full flex-col overflow-y-auto border-r border-border bg-muted/20 p-4 md:flex md:w-[46%] md:min-w-[380px]",
            mobileView === "edit" ? "flex" : "hidden"
          )}
        >
          <FadeIn className="space-y-4 pb-16">
            <BasicsEditor />
            <SectionList />
          </FadeIn>
        </div>

        {/* 右侧：体检 + 预览 */}
        <div
          className={cn(
            "flex-1 flex-col overflow-y-auto bg-muted/10 p-4",
            mobileView === "edit" ? "hidden md:flex" : "flex md:flex"
          )}
        >
          <FadeIn delay={0.08} className="mx-auto w-full max-w-3xl space-y-4 pb-16">
            <div className={cn("md:block", mobileView === "checkup" ? "block" : "hidden")}>
              <CheckupPanel />
            </div>
            <div className={cn("md:block", mobileView === "preview" ? "block" : "hidden")}>
              <PreviewPane resume={resume} />
            </div>
          </FadeIn>
        </div>
      </main>
    </div>
  );
}
