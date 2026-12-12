"use client";

import { UserRound } from "lucide-react";
import { BasicsEditor } from "./BasicsEditor";
import { SectionCard } from "./SectionCard";
import { useEditor } from "@/lib/store";

/**
 * 三栏式编辑器 · 中栏（E① 升级）：只渲染当前选中模块的编辑内容。
 * - 未选中：引导占位（从左侧模块列表选择）。
 * - 选中但已折叠：提示已收起（再点模块块重新展开）。
 * - 展开：基本信息卡 / 分区编辑卡。
 */
export function SelectedModulePane() {
  const selectedModule = useEditor((s) => s.selectedModule);
  const moduleCollapsed = useEditor((s) => s.moduleCollapsed);
  const section = useEditor((s) =>
    selectedModule && selectedModule !== "basics"
      ? s.resume?.sections.find((x) => x.id === selectedModule) ?? null
      : null
  );

  if (!selectedModule) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="max-w-xs text-center">
          <UserRound className="mx-auto size-8 text-muted-foreground/40" aria-hidden />
          <p className="mt-3 text-sm font-medium">从左侧选择一个模块开始编辑</p>
          <p className="mt-1 text-xs text-muted-foreground">
            基本信息 / 工作经历 / 项目经历…点模块块即可展开对应编辑表单，右侧实时预览。
          </p>
        </div>
      </div>
    );
  }

  if (moduleCollapsed) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <p className="text-sm text-muted-foreground">该模块已收起，再点一次模块块重新展开。</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4">
      {selectedModule === "basics" ? (
        <section data-section-id="basics" className="rounded-xl border border-border bg-card p-3">
          <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
            <UserRound className="size-4 text-muted-foreground" aria-hidden />
            基本信息
          </h2>
          <BasicsEditor bare />
        </section>
      ) : section ? (
        <SectionCard section={section} />
      ) : null}
    </div>
  );
}
