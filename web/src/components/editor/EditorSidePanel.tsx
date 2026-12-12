"use client";

import { DesignSidebarControls } from "./DesignPanel";
import { SectionList } from "./SectionList";
import { ModuleNavOverlay } from "./ModuleNavOverlay";

/**
 * 三栏式编辑器 · 左侧栏（E① 升级）：
 * 上 = 模块列表（SectionList 不含选中卡），下 = 设计控件（主题色/排版/模板）。
 * 选中模块的编辑内容由中栏（SelectedModulePane）渲染；
 * 右下角悬浮模块数胶囊（点击滚回模块列表）。
 */
export function EditorSidePanel() {
  return (
    <div className="relative flex h-full flex-col">
      <div data-side-scroll className="flex-1 space-y-6 overflow-y-auto p-3">
        {/* 模块列表（选中卡由中栏渲染） */}
        <section aria-label="模块">
          <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">模块</h2>
          <SectionList showSelectedCard={false} />
        </section>

        {/* 设计控件（主题色 / 排版 / 模板） */}
        <section aria-label="设计">
          <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">设计</h2>
          <DesignSidebarControls />
        </section>
      </div>

      <ModuleNavOverlay />
    </div>
  );
}
