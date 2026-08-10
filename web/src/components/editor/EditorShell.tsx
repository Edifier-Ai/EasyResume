"use client";

import { useEffect, useRef } from "react";
import { PencilLine, ShieldCheck, Eye } from "lucide-react";
import { TopBar } from "./TopBar";
import { EditorOnboarding } from "./EditorOnboarding";
import { EditorSidePanel } from "./EditorSidePanel";
import { SelectedModulePane } from "./SelectedModulePane";
import { SectionList } from "./SectionList";
import { ColumnDivider } from "./ColumnDivider";
import { CheckupPanel } from "@/components/checkup/CheckupPanel";
import { PreviewPane } from "@/components/preview/PreviewPane";
import { FadeIn } from "@/components/shared/Animated";
import { findTiptapEditor } from "./tiptapRegistry";
import { useEditor, type MobileView } from "@/lib/store";
import { cn } from "@/lib/utils";

const MOBILE_TABS: { id: MobileView; label: string; icon: React.ReactNode }[] = [
  { id: "edit", label: "编辑", icon: <PencilLine className="size-4" /> },
  { id: "checkup", label: "体检", icon: <ShieldCheck className="size-4" /> },
  { id: "preview", label: "预览", icon: <Eye className="size-4" /> },
];

/**
 * 编辑器主界面。
 * 桌面：左编辑 + 右（体检 + 预览）。
 * 移动端（E1.11 升级）：底部"编辑/体检/预览"三页签，可编辑而非仅预览。
 *
 * Q3：全局撤销/重做快捷键（Ctrl/Cmd+Z、Ctrl/Cmd+Shift+Z、Ctrl+Y）。
 * 焦点在 Tiptap 富文本（contenteditable）内且其实例有可撤销历史时，
 * 让行其内置 History；实例历史为空（如本次会话尚未输入过该字段）或
 * 焦点在其余位置（普通输入框/滑杆/页面空白）时，由 store.undo/redo 接管。
 */
export function EditorShell() {
  const resume = useEditor((s) => s.resume);
  // I2-1：mobileView 已提升进 store（地基 F-A），体检定位等跨组件场景可先切回编辑页签
  const mobileView = useEditor((s) => s.mobileView);
  const setMobileView = useEditor((s) => s.setMobileView);
  const sideW = useEditor((s) => s.sidePanelW);
  const centerW = useEditor((s) => s.centerPanelW);
  const setSidePanelW = useEditor((s) => s.setSidePanelW);
  const setCenterPanelW = useEditor((s) => s.setCenterPanelW);

  // 拖动会话基准：onDragStart 时锁定当前宽度，会话内 onDelta 都以它为起点换算。
  // 键盘 ←/→ 微调不走 drag start（dragging=false），此时回退用实时 store 值。
  const dragBase = useRef({ side: sideW, center: centerW });
  const dragging = useRef(false);
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const sideRange = { lo: 200, hi: 460 };
  const centerRange = { lo: 300, hi: 720 };
  const baseSide = () => (dragging.current ? dragBase.current.side : sideW);
  const baseCenter = () => (dragging.current ? dragBase.current.center : centerW);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod || e.altKey) return;
      const key = e.key.toLowerCase();
      const isUndo = key === "z" && !e.shiftKey;
      const isRedo = (key === "z" && e.shiftKey) || key === "y";
      if (!isUndo && !isRedo) return;

      // 焦点在 Tiptap 富文本内：只有实例自己有可撤销历史时才让行其内置
      // History；历史为空（本次会话尚未输入过该字段）则回落 store 的结构化
      // 撤销/重做，避免「按了没反应」。实例经 tiptapRegistry 注册。
      // 注意监听必须用捕获阶段（第三参 true）：本回调要先于 ProseMirror
      // 挂在 view.dom 上的 keydown 执行，才能读到 Tiptap 消费前的真实历史；
      // 若判定回落 store，preventDefault 会让 ProseMirror 的
      // eventBelongsToView 判 false 而跳过处理，不会双重撤销。
      const target = e.target instanceof Element ? e.target : null;
      const editable = target?.closest('[contenteditable="true"]');
      if (editable) {
        const editor = findTiptapEditor(editable);
        if (editor && !editor.isDestroyed) {
          const hasHistory = isUndo ? editor.can().undo() : editor.can().redo();
          if (hasHistory) return; // 让行 Tiptap 内置 History
        }
        // 实例无历史（或找不到实例）：preventDefault 后交给 store，
        // 同时拦住 contenteditable 原生的浏览器级 undo
      }

      e.preventDefault();
      const { undo, redo } = useEditor.getState();
      if (isUndo) undo();
      else redo();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  if (!resume) return null;

  return (
    <div className="relative flex h-screen flex-col overflow-hidden">
      <TopBar />

      {/* 新建空白简历的冷启动三选一（示例/空白/导入），非空白简历不渲染 */}
      <EditorOnboarding />

      {/* 移动端页签（I6-③：补 tablist/tab ARIA） */}
      <div role="tablist" aria-label="编辑器视图切换" className="flex border-b border-border md:hidden">
        {MOBILE_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={mobileView === t.id}
            aria-controls={`panel-${t.id}`}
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
        {/* 桌面三栏：左模块列表+设计 · 中选中模块编辑 · 右预览（体检折叠条在上） */}

        {/* 左栏：模块 + 设计（宽度可拖，inline style 覆盖 Tailwind 默认） */}
        <aside
          aria-label="模块与设计"
          style={{ width: sideW }}
          className="hidden shrink-0 bg-muted/20 md:block"
        >
          <EditorSidePanel />
        </aside>

        {/* 分隔条：左|中 */}
        <ColumnDivider
          label="调整模块栏宽度"
          valueNow={((sideW - sideRange.lo) / (sideRange.hi - sideRange.lo)) * 100}
          onDragStart={() => {
            dragging.current = true;
            dragBase.current = { ...dragBase.current, side: sideW };
          }}
          onDragEnd={() => {
            dragging.current = false;
          }}
          onDelta={(dx) => setSidePanelW(clamp(baseSide() + dx, sideRange.lo, sideRange.hi))}
          onReset={() => setSidePanelW(256)}
        />

        {/* 中栏：选中模块编辑（桌面，宽度可拖）；移动端 = 编辑页签（自包含全览布局） */}
        <div
          role="tabpanel"
          id="panel-edit"
          aria-labelledby="tab-edit"
          data-edit-panel
          style={{ ["--center-w" as string]: `${centerW}px` }}
          className={cn(
            "w-full flex-col overflow-y-auto bg-background md:flex md:w-[var(--center-w)] md:shrink-0",
            mobileView === "edit" ? "flex" : "hidden"
          )}
        >
          {/* 移动端自包含全览（模块列表 + 选中卡内联）；桌面只放选中模块 */}
          <div className="p-4 md:hidden">
            <FadeIn className="space-y-4 pb-16">
              <SectionList showSelectedCard />
            </FadeIn>
          </div>
          <div className="hidden flex-1 overflow-y-auto md:block">
            <FadeIn className="pb-16">
              <SelectedModulePane />
            </FadeIn>
          </div>
        </div>

        {/* 分隔条：中|右 */}
        <ColumnDivider
          label="调整编辑栏宽度"
          valueNow={((centerW - centerRange.lo) / (centerRange.hi - centerRange.lo)) * 100}
          onDragStart={() => {
            dragging.current = true;
            dragBase.current = { ...dragBase.current, center: centerW };
          }}
          onDragEnd={() => {
            dragging.current = false;
          }}
          onDelta={(dx) => setCenterPanelW(clamp(baseCenter() + dx, centerRange.lo, centerRange.hi))}
          onReset={() => setCenterPanelW(384)}
        />

        {/* 右栏：体检折叠条 + 整列预览（弹性占满剩余宽度） */}
        <div
          className={cn(
            "preview-stage min-w-0 flex-1 flex-col overflow-y-auto border-l border-border p-4",
            mobileView === "edit" ? "hidden md:flex" : "flex md:flex"
          )}
        >
          <FadeIn delay={0.08} className="mx-auto w-full max-w-3xl space-y-4 pb-16">
            <div
              role="tabpanel"
              id="panel-checkup"
              aria-labelledby="tab-checkup"
              className={cn("md:block", mobileView === "checkup" ? "block" : "hidden")}
            >
              <CheckupPanel />
            </div>
            <div
              role="tabpanel"
              id="panel-preview"
              aria-labelledby="tab-preview"
              className={cn("md:block", mobileView === "preview" ? "block" : "hidden")}
            >
              <PreviewPane resume={resume} />
            </div>
          </FadeIn>
        </div>
      </main>
    </div>
  );
}
