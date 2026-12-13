"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Eye,
  GitCompareArrows,
  HardDrive,
  Lock,
  PencilLine,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { TopBar } from "./TopBar";
import { EditorOnboarding, isResumeBlank } from "./EditorOnboarding";
import { EditorSidePanel } from "./EditorSidePanel";
import { SelectedModulePane } from "./SelectedModulePane";
import { SectionList } from "./SectionList";
import { ColumnDivider } from "./ColumnDivider";
import { CheckupPanel } from "@/components/checkup/CheckupPanel";
import { PreviewPane } from "@/components/preview/PreviewPane";
import { FadeIn, scoreTextColor } from "@/components/shared/Animated";
import { Button } from "@/components/ui/button";
import { findTiptapEditor } from "./tiptapRegistry";
import { getStorageMode, subscribeStorageMode } from "@/lib/db";
import { exportResumeJSON } from "@/lib/export";
import { isPositiveNote, runCheckup } from "@/lib/checkup/engine";
import { useSettings } from "@/lib/settings";
import { useEditor, type MobileView } from "@/lib/store";
import { useIsDesktop } from "@/lib/use-media";
import { cn } from "@/lib/utils";

const MOBILE_TABS: { id: MobileView; label: string; icon: React.ReactNode }[] = [
  { id: "edit", label: "编辑", icon: <PencilLine className="size-4" /> },
  { id: "checkup", label: "体检", icon: <ShieldCheck className="size-4" /> },
  { id: "preview", label: "预览", icon: <Eye className="size-4" /> },
];

type DesktopRightTab = "preview" | "checkup";

interface EditorNotice {
  id: string;
  persistentDismiss: boolean;
  tone: "warning" | "destructive" | "info";
  icon: React.ReactNode;
  content: React.ReactNode;
  actions?: React.ReactNode;
}

const NOTICE_TONE_CLASS: Record<EditorNotice["tone"], string> = {
  warning: "border-warning/40 bg-warning/15 text-foreground",
  destructive: "border-destructive/40 bg-destructive/10 text-destructive",
  info: "border-primary/20 bg-primary/[0.06] text-foreground",
};

/**
 * 编辑器主界面：
 * - 桌面右栏采用「实时预览 / 体检与 AI」双标签（默认「实时预览」），顶栏放紧凑体检总分条；
 * - 顶部通知收敛为单条可轮换横幅，支持翻页与持久化关闭记忆；
 * - 手机端编辑视图右下角提供悬浮「实时预览」浮层按钮。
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

  const dismissedBanners = useSettings((s) => s.dismissedBanners);
  const dismissBanner = useSettings((s) => s.dismissBanner);
  const setCheckupCollapsed = useSettings((s) => s.setCheckupCollapsed);

  const isDesktop = useIsDesktop();
  const storageMode = useSyncExternalStore(
    subscribeStorageMode,
    getStorageMode,
    () => "persistent"
  );

  const [desktopRightTab, setDesktopRightTab] = useState<DesktopRightTab>("preview");
  const [noticeIndex, setNoticeIndex] = useState(0);
  const [sessionDismissed, setSessionDismissed] = useState<string[]>([]);
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);

  const dragBase = useRef({ side: sideW, center: centerW });
  const dragging = useRef(false);
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const sideRange = { lo: 200, hi: 460 };
  const centerRange = { lo: 300, hi: 720 };
  const baseSide = () => (dragging.current ? dragBase.current.side : sideW);
  const baseCenter = () => (dragging.current ? dragBase.current.center : centerW);

  // 轻量体检摘要供桌面预览顶栏紧凑总分条实时展示
  const quickCheckup = useMemo(() => {
    if (!resume) return null;
    const report = runCheckup(resume);
    const issueCount = report.dimensions
      .flatMap((d) => d.issues)
      .filter((issue) => !isPositiveNote(issue)).length;
    return { total: report.total, issueCount };
  }, [resume]);

  const openCheckupWorkspace = () => {
    setCheckupCollapsed(false);
    if (isDesktop) {
      setDesktopRightTab("checkup");
    } else {
      setMobilePreviewOpen(false);
      setMobileView("checkup");
    }
  };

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

  useEffect(() => {
    if (!mobilePreviewOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobilePreviewOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobilePreviewOpen]);

  if (!resume) return null;

  const notices: EditorNotice[] = [];

  if (storageMode === "ephemeral" && !sessionDismissed.includes("storage-ephemeral")) {
    notices.push({
      id: "storage-ephemeral",
      persistentDismiss: false,
      tone: "warning",
      icon: <HardDrive className="size-3.5 shrink-0 text-warning" aria-hidden />,
      content:
        "浏览器当前禁止持久存储，编辑内容仅暂存在本页内存。刷新或关闭会丢失，请及时导出备份。",
      actions: (
        <Button
          size="sm"
          variant="outline"
          className="h-6 px-2 text-xs"
          onClick={() => exportResumeJSON(resume)}
        >
          立即导出 JSON
        </Button>
      ),
    });
  }

  if (saveErrorReason === "quota" && !sessionDismissed.includes("save-quota")) {
    notices.push({
      id: "save-quota",
      persistentDismiss: false,
      tone: "destructive",
      icon: <AlertTriangle className="size-3.5 shrink-0" aria-hidden />,
      content:
        "浏览器本地存储空间已满，最新修改尚未保存。请先导出 JSON 备份，清理大图或旧简历后重试。",
      actions: (
        <Button
          size="sm"
          variant="outline"
          className="h-6 px-2 text-xs"
          onClick={() => exportResumeJSON(resume)}
        >
          导出 JSON 备份
        </Button>
      ),
    });
  }

  if (remoteConflictVersion !== null) {
    notices.push({
      id: `conflict:${remoteConflictVersion}`,
      persistentDismiss: false,
      tone: "warning",
      icon: <GitCompareArrows className="size-3.5 shrink-0 text-warning" aria-hidden />,
      content: `另一标签页已保存更新版本（v${remoteConflictVersion}），为避免覆盖已暂停自动保存。`,
      actions: (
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
      ),
    });
  }

  const sampleNoticeId = `sample:${resume.id}`;
  if (resume.meta.isSample && !dismissedBanners.includes(sampleNoticeId)) {
    notices.push({
      id: sampleNoticeId,
      persistentDismiss: true,
      tone: "info",
      icon: <Eraser className="size-3.5 shrink-0 text-primary" aria-hidden />,
      content: (
        <span className="text-muted-foreground">
          当前为<strong className="mx-0.5 font-medium text-foreground">官方示例简历</strong>
          ，可直接修改，或一键清空示例并保留当前模板。
        </span>
      ),
      actions: (
        <Button
          size="sm"
          variant="outline"
          className="h-6 px-2 text-xs"
          onClick={() => {
            clearSampleContent();
            toast.success("已清空示例，保留当前模板（可用撤销恢复）");
          }}
        >
          <Eraser className="size-3" /> 清空示例
        </Button>
      ),
    });
  }

  if (
    !isResumeBlank(resume) &&
    !dismissedBanners.includes("editor-local-first")
  ) {
    notices.push({
      id: "editor-local-first",
      persistentDismiss: true,
      tone: "info",
      icon: <Lock className="size-3.5 shrink-0 text-primary" aria-hidden />,
      content: (
        <span className="text-muted-foreground">
          简历默认保存在本机浏览器，换设备或清缓存前请导出 JSON 备份。
          <Link
            href="/privacy"
            className="ml-1.5 font-medium text-primary underline-offset-2 hover:underline"
          >
            隐私说明
          </Link>
        </span>
      ),
    });
  }

  const safeNoticeIdx = notices.length > 0 ? noticeIndex % notices.length : 0;
  const activeNotice = notices[safeNoticeIdx] ?? null;

  const dismissActiveNotice = () => {
    if (!activeNotice) return;
    if (activeNotice.persistentDismiss) {
      dismissBanner(activeNotice.id);
    } else {
      setSessionDismissed((prev) =>
        prev.includes(activeNotice.id) ? prev : [...prev, activeNotice.id]
      );
    }
    setNoticeIndex(0);
  };

  return (
    <div className="relative flex h-screen flex-col overflow-hidden">
      <TopBar />

      {/* 单条可轮换通知条：收敛存储/冲突/示例/本地备份提示，最多占一行 */}
      {activeNotice && (
        <div
          role={activeNotice.tone === "info" ? "status" : "alert"}
          className={cn(
            "flex items-center gap-2 border-b px-3 py-1.5 text-xs",
            NOTICE_TONE_CLASS[activeNotice.tone]
          )}
        >
          {activeNotice.icon}
          <span className="min-w-0 flex-1 truncate sm:whitespace-normal">
            {activeNotice.content}
          </span>
          {activeNotice.actions && <div className="shrink-0">{activeNotice.actions}</div>}
          {notices.length > 1 && (
            <div className="flex shrink-0 items-center gap-0.5 border-l border-border/60 pl-1.5">
              <button
                type="button"
                onClick={() =>
                  setNoticeIndex((i) => (i - 1 + notices.length) % notices.length)
                }
                aria-label="上一条通知"
                className="rounded p-0.5 hover:bg-muted"
              >
                <ChevronLeft className="size-3.5" />
              </button>
              <span className="px-0.5 text-[11px] tabular-nums text-muted-foreground">
                {safeNoticeIdx + 1}/{notices.length}
              </span>
              <button
                type="button"
                onClick={() => setNoticeIndex((i) => (i + 1) % notices.length)}
                aria-label="下一条通知"
                className="rounded p-0.5 hover:bg-muted"
              >
                <ChevronRight className="size-3.5" />
              </button>
            </div>
          )}
          {activeNotice.id !== `conflict:${remoteConflictVersion}` && (
            <button
              type="button"
              onClick={dismissActiveNotice}
              aria-label="关闭通知"
              className="shrink-0 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      )}

      {/* 3 步新手引导（仅空白简历未跳过时显示） */}
      <EditorOnboarding onOpenCheckup={openCheckupWorkspace} />

      {/* 移动端三页签 */}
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
        {/* 桌面左栏 + 分隔条 */}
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

        {/* 中栏：单树渲染 */}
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
                <FadeIn className="space-y-4 pb-20">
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
            onDelta={(dx) =>
              setCenterPanelW(clamp(baseCenter() + dx, centerRange.lo, centerRange.hi))
            }
            onReset={() => setCenterPanelW(384)}
          />
        )}

        {/* 右栏：桌面改为「实时预览 / 体检与 AI」双标签（默认首屏完整呈现实时预览） */}
        {isDesktop ? (
          <div className="preview-stage flex min-w-0 flex-1 flex-col overflow-hidden border-l border-border">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-background/95 px-3 py-1.5">
              <div
                role="tablist"
                aria-label="预览与体检切换"
                className="inline-flex items-center rounded-lg bg-muted/70 p-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  id="desktop-tab-preview"
                  aria-selected={desktopRightTab === "preview"}
                  aria-controls="desktop-panel-preview"
                  onClick={() => setDesktopRightTab("preview")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                    desktopRightTab === "preview"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Eye className="size-3.5" aria-hidden />
                  实时预览
                </button>
                <button
                  type="button"
                  role="tab"
                  id="desktop-tab-checkup"
                  aria-selected={desktopRightTab === "checkup"}
                  aria-controls="desktop-panel-checkup"
                  onClick={openCheckupWorkspace}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                    desktopRightTab === "checkup"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <ShieldCheck className="size-3.5" aria-hidden />
                  体检与 AI
                  {quickCheckup && (
                    <span
                      className="rounded-full bg-muted px-1.5 py-0.5 text-[11px] font-semibold tabular-nums"
                      style={{ color: `var(${scoreTextColor(quickCheckup.total)})` }}
                    >
                      {quickCheckup.total}
                    </span>
                  )}
                </button>
              </div>

              {desktopRightTab === "preview" && quickCheckup && (
                <button
                  type="button"
                  onClick={openCheckupWorkspace}
                  className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs transition-colors hover:border-primary/50 hover:bg-primary/5"
                  title="点击切换到「体检与 AI」查看详情"
                >
                  <ShieldCheck className="size-3.5 shrink-0 text-primary" aria-hidden />
                  <span className="shrink-0 font-medium text-foreground">简历体检</span>
                  <span
                    className="shrink-0 font-semibold tabular-nums"
                    style={{ color: `var(${scoreTextColor(quickCheckup.total)})` }}
                  >
                    {quickCheckup.total} 分
                  </span>
                  <span className="hidden truncate text-muted-foreground xl:inline">
                    {quickCheckup.issueCount > 0
                      ? `· ${quickCheckup.issueCount} 处待优化`
                      : "· 各项达标"}
                  </span>
                  <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                    本地实时
                  </span>
                </button>
              )}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
              {desktopRightTab === "preview" ? (
                <div
                  role="tabpanel"
                  id="desktop-panel-preview"
                  aria-labelledby="desktop-tab-preview"
                  className="mx-auto w-full max-w-3xl"
                >
                  <PreviewPane resume={resume} fitToViewport />
                </div>
              ) : (
                <div
                  role="tabpanel"
                  id="desktop-panel-checkup"
                  aria-labelledby="desktop-tab-checkup"
                  className="mx-auto w-full max-w-3xl pb-12"
                >
                  <CheckupPanel />
                </div>
              )}
            </div>
          </div>
        ) : (
          mobileView !== "edit" && (
            <div className="preview-stage flex min-w-0 flex-1 flex-col overflow-y-auto border-l border-border p-3">
              <FadeIn delay={0.08} className="mx-auto w-full max-w-3xl space-y-4 pb-16">
                {mobileView === "checkup" && (
                  <div role="tabpanel" id="panel-checkup" aria-labelledby="tab-checkup">
                    <CheckupPanel />
                  </div>
                )}
                {mobileView === "preview" && (
                  <div role="tabpanel" id="panel-preview" aria-labelledby="tab-preview">
                    <PreviewPane resume={resume} fitToViewport={false} />
                  </div>
                )}
              </FadeIn>
            </div>
          )
        )}
      </main>

      {/* 手机端编辑视图右下角悬浮「实时预览」按钮 */}
      {!isDesktop && mobileView === "edit" && (
        <Button
          type="button"
          size="sm"
          onClick={() => setMobilePreviewOpen(true)}
          aria-label="打开实时预览浮层"
          className="fixed bottom-4 right-4 z-20 h-9 rounded-full px-3.5 shadow-lg"
        >
          <Eye className="size-4" aria-hidden />
          实时预览
        </Button>
      )}

      {/* 手机端全屏实时预览浮层 */}
      {!isDesktop && mobilePreviewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="实时预览"
          className="fixed inset-0 z-40 flex flex-col bg-background"
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-background/95 px-3 py-2.5">
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              <Eye className="size-4 text-primary" aria-hidden />
              实时预览
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2.5 text-xs"
                onClick={() => {
                  setMobilePreviewOpen(false);
                  setMobileView("preview");
                }}
              >
                切到预览页
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-8"
                onClick={() => setMobilePreviewOpen(false)}
                aria-label="关闭实时预览"
              >
                <X className="size-4" />
              </Button>
            </div>
          </div>
          <div className="preview-stage min-h-0 flex-1 overflow-y-auto p-3">
            <PreviewPane
              resume={resume}
              fitToViewport={false}
              onLocated={() => setMobilePreviewOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
