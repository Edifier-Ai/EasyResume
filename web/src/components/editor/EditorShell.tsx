"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import {
  AlertTriangle,
  Eraser,
  Eye,
  GitCompareArrows,
  HardDrive,
  PencilLine,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { TopBar } from "./TopBar";
import { EditorOnboarding } from "./EditorOnboarding";
import { EditorSidePanel } from "./EditorSidePanel";
import { SelectedModulePane } from "./SelectedModulePane";
import { SectionList } from "./SectionList";
import { ColumnDivider } from "./ColumnDivider";
import { CheckupPanel } from "@/components/checkup/CheckupPanel";
import { PreviewPane } from "@/components/preview/PreviewPane";
import { FadeIn } from "@/components/shared/Animated";
import { Button } from "@/components/ui/button";
import { findTiptapEditor } from "./tiptapRegistry";
import { getStorageMode, subscribeStorageMode } from "@/lib/db";
import { exportResumeJSON } from "@/lib/export";
import { useEditor, type MobileView } from "@/lib/store";
import { useIsDesktop } from "@/lib/use-media";
import { cn } from "@/lib/utils";

const MOBILE_TABS: { id: MobileView; label: string; icon: React.ReactNode }[] = [
  { id: "edit", label: "编辑", icon: <PencilLine className="size-4" /> },
  { id: "checkup", label: "体检", icon: <ShieldCheck className="size-4" /> },
  { id: "preview", label: "预览", icon: <Eye className="size-4" /> },
];

/**
 * 编辑器主界面。
 * 桌面与移动端改为单树条件挂载，避免隐藏 DOM 造成定位命中失效与事件重复。
 */
export function EditorShell() {
  const resume = useEditor((s) => s.resume);
  const mobileView = useEditor((s) => s.mobileView);
  const setMobileView = useEditor((s) => s.setMobileView);
  const sideW = useEditor((s) => s.sidePanelW);
  const centerW = useEditor((s) => s.centerPanelW);
  const setSidePanelW = useEditor((s) => s.setSidePanelW);
  const setCenterPanelW = useEditor((s) => s.setCenterPanelW);
  const saveErrorReason = useEditor((s) => s.saveErrorReason);
  const remoteConflictVersion = useEditor((s) => s.remoteConflictVersion);
  const reloadFromRemote = useEditor((s) => s.reloadFromRemote);
  const overwriteRemote = useEditor((s) => s.overwriteRemote);
  const clearSampleContent = useEditor((s) => s.clearSampleContent);
  const flushSave = useEditor((s) => s.flushSave);

  const isDesktop = useIsDesktop();
  const storageMode = useSyncExternalStore(
    subscribeStorageMode,
    getStorageMode,
    () => "persistent"
  );

  const dragBase = useRef({ side: sideW, center: centerW });
  const dragging = useRef(false);
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const sideRange = { lo: 200, hi: 460 };
  const centerRange = { lo: 300, hi: 720 };
  const baseSide = () => (dragging.current ? dragBase.current.side : sideW);
  const baseCenter = () => (dragging.current ? dragBase.current.center : centerW);

  // 切后台/隐藏页面/关闭前立即落盘；防抖窗口内有未保存更改或失败时提示拦截离开
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        void useEditor.getState().flushSave();
      }
    };
    const onPageHide = () => {
      void useEditor.getState().flushSave();
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      const state = useEditor.getState();
      if (state.hasUnsavedChanges()) {
        void state.flushSave();
        e.preventDefault();
        e.returnValue = "";
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [flushSave]);

  // 全局撤销/重做快捷键：
  // 1) 普通 <input>/<textarea>、弹窗（JD 框/设置抽屉/AI 对话等）一律放行原生撤销，绝不劫持误改简历；
  // 2) Tiptap 富文本内优先让行其内置 History（且其撤销回调不反向污染 store 历史）；
  //    Tiptap 历史耗尽或焦点在画布/按钮等非输入区域时，由 store.undo/redo 接管。
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod || e.altKey) return;
      const key = e.key.toLowerCase();
      const isUndo = key === "z" && !e.shiftKey;
      const isRedo = (key === "z" && e.shiftKey) || key === "y";
      if (!isUndo && !isRedo) return;

      const target = e.target instanceof Element ? e.target : null;
      if (target) {
        const tag = target.tagName.toLowerCase();
        if (tag === "input" || tag === "textarea" || tag === "select") {
          return;
        }
        if (
          target.closest(
            '[role="dialog"], [role="alertdialog"], [data-native-undo], [data-jd-panel]'
          )
        ) {
          return;
        }
        const editable = target.closest('[contenteditable="true"]');
        if (editable) {
          const editor = findTiptapEditor(editable);
          if (editor && !editor.isDestroyed) {
            const hasHistory = isUndo ? editor.can().undo() : editor.can().redo();
            if (hasHistory) return;
          }
        }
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

      {/* 存储模式 / 配额满 / 跨标签页冲突 / 示例简历提示条 */}
      {storageMode === "ephemeral" && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 border-b border-warning/40 bg-warning/15 px-3 py-1.5 text-xs text-warning"
        >
          <HardDrive className="size-3.5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">
            当前浏览器禁止持久存储，编辑内容仅暂存在本标签页内存，刷新或关闭页面后会丢失。请及时导出 JSON 备份。
          </span>
          <Button
            size="sm"
            variant="outline"
            className="h-6 px-2 text-xs"
            onClick={() => exportResumeJSON(resume)}
          >
            立即导出 JSON
          </Button>
        </div>
      )}

      {saveErrorReason === "quota" && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 border-b border-destructive/40 bg-destructive/10 px-3 py-1.5 text-xs text-destructive"
        >
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">
            浏览器本地存储空间已满，最新修改尚未写入磁盘。请先导出 JSON 备份，并删除不需要的大图或旧简历后重试保存。
          </span>
          <Button
            size="sm"
            variant="outline"
            className="h-6 px-2 text-xs"
            onClick={() => exportResumeJSON(resume)}
          >
            导出 JSON 备份
          </Button>
        </div>
      )}

      {remoteConflictVersion !== null && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 border-b border-warning/40 bg-warning/15 px-3 py-1.5 text-xs text-foreground"
        >
          <GitCompareArrows className="size-3.5 shrink-0 text-warning" aria-hidden />
          <span className="min-w-0 flex-1">
            检测到这份简历已在另一个标签页保存了更新版本（v{remoteConflictVersion}）。为避免互相覆盖，已暂停自动写入。
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="outline"
              className="h-6 px-2 text-xs"
              onClick={() => {
                void reloadFromRemote().then(() => toast.success("已加载最新版本"));
              }}
            >
              <RefreshCw className="size-3" /> 加载最新版本
            </Button>
            <Button
              size="sm"
              variant="default"
              className="h-6 px-2 text-xs"
              onClick={() => {
                void overwriteRemote().then(() => toast.success("已用当前版本覆盖保存"));
              }}
            >
              保留当前并覆盖
            </Button>
          </div>
        </div>
      )}

      {resume.meta.isSample && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-2 border-b border-primary/20 bg-primary/[0.06] px-3 py-1.5 text-xs text-foreground"
        >
          <span className="min-w-0 flex-1 text-muted-foreground">
            当前为<strong className="mx-0.5 font-medium text-foreground">官方示例简历</strong>
            （含演示邮箱与电话），你可以直接修改，或一键清空示例内容并保留当前模板。
          </span>
          <Button
            size="sm"
            variant="outline"
            className="h-6 px-2 text-xs"
            onClick={() => {
              clearSampleContent();
              toast.success("已清空示例内容，保留当前模板（可用撤销恢复）");
            }}
          >
            <Eraser className="size-3" /> 清空示例内容
          </Button>
        </div>
      )}

      {/* 仅对直接 URL 进入或无上下文的空白简历显示轻引导 */}
      <EditorOnboarding />

      {/* 移动端页签 */}
      {!isDesktop && (
        <div role="tablist" aria-label="编辑器视图切换" className="flex border-b border-border">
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
      )}

      <main className="flex flex-1 overflow-hidden">
        {/* 桌面三栏左栏 + 分隔条 */}
        {isDesktop && (
          <>
            <aside
              aria-label="模块与设计"
              style={{ width: sideW }}
              className="shrink-0 bg-muted/20"
            >
              <EditorSidePanel />
            </aside>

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
          </>
        )}

        {/* 中栏（单树渲染：桌面仅挂 SelectedModulePane，移动仅挂 SectionList） */}
        {(isDesktop || mobileView === "edit") && (
          <div
            role={isDesktop ? undefined : "tabpanel"}
            id="panel-edit"
            aria-labelledby={isDesktop ? undefined : "tab-edit"}
            data-edit-panel
            style={isDesktop ? { width: centerW } : undefined}
            className={cn(
              "flex w-full flex-col overflow-y-auto bg-background",
              isDesktop && "shrink-0"
            )}
          >
            {isDesktop ? (
              <FadeIn className="pb-16">
                <SelectedModulePane />
              </FadeIn>
            ) : (
              <div className="p-4">
                <FadeIn className="space-y-4 pb-16">
                  <SectionList showSelectedCard />
                </FadeIn>
              </div>
            )}
          </div>
        )}

        {isDesktop && (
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
        )}

        {/* 右栏：体检折叠条 + 整列预览 */}
        {(isDesktop || mobileView !== "edit") && (
          <div className="preview-stage flex min-w-0 flex-1 flex-col overflow-y-auto border-l border-border p-4">
            <FadeIn delay={0.08} className="mx-auto w-full max-w-3xl space-y-4 pb-16">
              {(isDesktop || mobileView === "checkup") && (
                <div
                  role={isDesktop ? undefined : "tabpanel"}
                  id="panel-checkup"
                  aria-labelledby={isDesktop ? undefined : "tab-checkup"}
                >
                  <CheckupPanel />
                </div>
              )}
              {(isDesktop || mobileView === "preview") && (
                <div
                  role={isDesktop ? undefined : "tabpanel"}
                  id="panel-preview"
                  aria-labelledby={isDesktop ? undefined : "tab-preview"}
                >
                  <PreviewPane resume={resume} />
                </div>
              )}
            </FadeIn>
          </div>
        )}
      </main>
    </div>
  );
}
