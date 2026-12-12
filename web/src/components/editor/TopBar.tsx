"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  Undo2,
  Redo2,
  Download,
  FileJson,
  FileCode2,
  FileUp,
  Loader2,
  Check,
  CircleAlert,
  RefreshCw,
  HardDrive,
  X,
  Pencil,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { DesignPanel } from "./DesignPanel";
import { ImportResumeDialog } from "./ImportResumeDialog";
import { isResumeBlank } from "./EditorOnboarding";
import { useEditor } from "@/lib/store";
import { getStorageMode, subscribeStorageMode } from "@/lib/db";
import { resumeDisplayName } from "@/lib/schema";
import { exportResumeJSON, exportResumeMarkdown, importResumeJSON } from "@/lib/export";
import { useIsApplePlatform } from "@/lib/use-media";
import type { Resume } from "@/lib/types";

const TOAST_COPY = {
  pdfOk: "PDF 已生成并开始下载",
  pdfFail: "PDF 导出失败，请重试一次",
  importOk: "已导入 JSON 内容并覆盖当前简历",
  importFail: "导入失败：文件不是有效的 Easy Resume JSON 备份",
  saveErrorHint: "保存失败，点「重试」再来一次；建议先导出 JSON 备份",
};

function useRelativeSaved(): string | null {
  const lastSaved = useEditor((s) => s.lastSaved);
  const [now, setNow] = useState<number | null>(lastSaved);
  useEffect(() => {
    if (lastSaved == null) return;
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, [lastSaved]);
  if (lastSaved == null || now == null) return null;
  const sec = Math.max(0, Math.floor((now - lastSaved) / 1000));
  if (sec < 10) return "刚刚";
  if (sec < 60) return `${sec} 秒前`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} 分钟前`;
  return new Date(lastSaved).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
}

function SaveStatus({ resume }: { resume: Resume }) {
  const saveStatus = useEditor((s) => s.saveStatus);
  const saveErrorReason = useEditor((s) => s.saveErrorReason);
  const retrySave = useEditor((s) => s.retrySave);
  const rel = useRelativeSaved();
  const storageMode = useSyncExternalStore(
    subscribeStorageMode,
    getStorageMode,
    () => "persistent"
  );

  if (storageMode === "ephemeral") {
    return (
      <div className="flex items-center gap-1.5 text-xs text-warning">
        <CircleAlert className="size-3.5 shrink-0" aria-hidden />
        <span className="truncate">仅暂存于本页（刷新会丢）</span>
      </div>
    );
  }

  if (saveStatus === "error") {
    const label =
      saveErrorReason === "quota"
        ? "存储空间已满，点我重试"
        : saveErrorReason === "conflict"
          ? "存在跨标签页冲突"
          : "保存失败，点我重试";
    return (
      <div className="flex items-center gap-1.5 text-xs">
        <CircleAlert className="size-3.5 shrink-0 text-destructive" aria-hidden />
        <button
          type="button"
          onClick={() => void retrySave()}
          className="inline-flex items-center gap-1 font-medium text-destructive underline underline-offset-2 hover:opacity-80"
          title={TOAST_COPY.saveErrorHint}
        >
          <RefreshCw className="size-3" aria-hidden />
          {label}
        </button>
        <button
          type="button"
          onClick={() => exportResumeJSON(resume)}
          className="hidden text-muted-foreground underline underline-offset-2 hover:text-foreground sm:inline"
        >
          导出 JSON 备份
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
      {saveStatus === "saving" ? (
        <>
          <Loader2 className="size-3.5 animate-spin" aria-hidden />
          <span>保存中…</span>
        </>
      ) : saveStatus === "saved" ? (
        <>
          <Check className="size-3.5 text-success" aria-hidden />
          <span>已保存到本地{rel ? ` · ${rel}` : ""}</span>
        </>
      ) : (
        <span>未保存</span>
      )}
    </div>
  );
}

const LOCAL_NOTICE_KEY = "er:local-first-notice";

/** 首次进编辑器的一次性提示；空白冷启动遮罩开启时延后显示，避免双重提示叠加 */
function LocalFirstNotice({ suppress }: { suppress: boolean }) {
  const [show, setShow] = useState<boolean | null>(null);
  useEffect(() => {
    let seen = false;
    try {
      seen = !!window.localStorage.getItem(LOCAL_NOTICE_KEY);
    } catch {
      /* 忽略读取失败 */
    }
    if (!seen) {
      const id = requestAnimationFrame(() => setShow(true));
      return () => cancelAnimationFrame(id);
    }
  }, []);
  if (!show || suppress) return null;
  const dismiss = () => {
    setShow(false);
    try {
      window.localStorage.setItem(LOCAL_NOTICE_KEY, "1");
    } catch {
      /* 忽略写入失败 */
    }
  };
  return (
    <div
      role="status"
      className="flex items-center gap-2 border-b border-border bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground"
    >
      <HardDrive className="size-3.5 shrink-0 text-primary" aria-hidden />
      <span className="min-w-0 flex-1">
        简历仅保存在当前浏览器；主动使用 AI 功能时才会发送所需正文。换设备或清缓存前请导出 JSON 备份。
      </span>
      <button
        type="button"
        onClick={dismiss}
        aria-label="知道了，关闭提示"
        className="shrink-0 rounded p-0.5 hover:bg-muted hover:text-foreground"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}

export function TopBar() {
  const resume = useEditor((s) => s.resume);
  const undo = useEditor((s) => s.undo);
  const redo = useEditor((s) => s.redo);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const setActive = useEditor((s) => s.setActive);
  const updateMetaTitle = useEditor((s) => s.updateMetaTitle);
  const isApple = useIsApplePlatform();

  const [exporting, setExporting] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [pendingJson, setPendingJson] = useState<Resume | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!resume) return null;

  const displayTitle = resumeDisplayName(resume);
  const undoShortcut = isApple ? "⌘Z" : "Ctrl+Z";
  const redoShortcut = isApple ? "⌘⇧Z" : "Ctrl+Shift+Z / Ctrl+Y";

  const startTitleEdit = () => {
    setTitleDraft(resume.meta.title?.trim() || resume.basics.name?.trim() || "");
    setEditingTitle(true);
  };

  const commitTitleEdit = () => {
    updateMetaTitle(titleDraft);
    setEditingTitle(false);
  };

  const handleExportPDF = async () => {
    try {
      setExporting(true);
      const { exportResumePDF } = await import("@/lib/pdf");
      const result = await exportResumePDF(resume);
      if (!result.fittedToOnePage) {
        toast.warning(`PDF 已导出为 ${result.pageCount} 页`, {
          description: "内容在 60% 可读性下限仍无法压进一页，未截断任何内容。",
        });
      } else {
        toast.success(TOAST_COPY.pdfOk);
      }
    } catch (err) {
      console.error(err);
      toast.error(TOAST_COPY.pdfFail);
    } finally {
      setExporting(false);
    }
  };

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const imported = await importResumeJSON(file);
      if (isResumeBlank(resume)) {
        setActive({ ...imported, id: resume.id });
        toast.success(TOAST_COPY.importOk);
      } else {
        setPendingJson(imported);
      }
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : TOAST_COPY.importFail);
    }
  };

  return (
    <>
      <LocalFirstNotice suppress={isResumeBlank(resume)} />
      <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-border bg-background/90 px-3 backdrop-blur">
        <Button variant="ghost" size="icon" asChild aria-label="返回我的简历">
          <Link href="/dashboard">
            <ArrowLeft className="size-4" />
          </Link>
        </Button>

        {/* 独立文档名：修改不影响简历抬头 basics.name 与 PDF 姓名 */}
        <div className="hidden min-w-0 sm:block">
          {editingTitle ? (
            <Input
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={commitTitleEdit}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitTitleEdit();
                if (e.key === "Escape") setEditingTitle(false);
              }}
              placeholder="输入文档名称（不影响简历姓名）"
              className="h-7 w-44 text-xs"
              autoFocus
            />
          ) : (
            <button
              type="button"
              onClick={startTitleEdit}
              title="点击修改文档名称（仅用于列表区分，不影响简历中的姓名）"
              className="group inline-flex max-w-[180px] items-center gap-1 rounded px-1.5 py-1 text-left text-sm font-medium hover:bg-muted"
            >
              <span className="truncate">{displayTitle}</span>
              <Pencil className="size-3 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
            </button>
          )}
        </div>

        <SaveStatus resume={resume} />

        <div className="mx-1 hidden h-5 w-px bg-border sm:block" />

        <div className="flex items-center gap-0.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={undo}
                disabled={!canUndo}
                aria-label={`撤销（${undoShortcut}）`}
              >
                <Undo2 className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>撤销（{undoShortcut}）</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={redo}
                disabled={!canRedo}
                aria-label={`重做（${redoShortcut}）`}
              >
                <Redo2 className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>重做（{redoShortcut}）</TooltipContent>
          </Tooltip>
        </div>

        <div className="flex-1" />

        {/* 统一导入入口（支持粘贴文本 / PDF / OCR / JSON 备份） */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setImportOpen(true)}
          aria-label="导入简历"
          title="粘贴文本或上传 PDF 导入"
        >
          <FileUp className="size-4" />
          <span className="hidden lg:inline">导入</span>
        </Button>

        <DesignPanel />

        {/* 导出 */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" aria-label="导出" disabled={exporting}>
              {exporting ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
              <span className="hidden sm:inline">导出</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={handleExportPDF}>
              <Download className="size-4" /> 导出 PDF
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => exportResumeJSON(resume)}>
              <FileJson className="size-4" /> 导出 JSON 备份
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => exportResumeMarkdown(resume)}>
              <FileCode2 className="size-4" /> 导出 Markdown
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={(e) => {
                e.preventDefault();
                fileInputRef.current?.click();
              }}
            >
              <FileUp className="size-4" /> 从 JSON 覆盖恢复…
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={handleImportJsonFile}
          aria-hidden
          tabIndex={-1}
        />

        <ThemeToggle />
      </header>

      <ImportResumeDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        targetResume={resume}
      />

      {/* JSON 覆盖二次确认弹窗，避免误操作直接覆盖当前简历 */}
      <Dialog open={Boolean(pendingJson)} onOpenChange={(v) => !v && setPendingJson(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>确认用 JSON 覆盖当前简历？</DialogTitle>
            <DialogDescription>
              即将把「{pendingJson ? resumeDisplayName(pendingJson) : ""}」的内容覆盖到当前简历「{displayTitle}」。若想保留当前版本，请先取消或去「我的简历」以新建副本方式导入。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingJson(null)}>
              取消
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (!pendingJson) return;
                setActive({ ...pendingJson, id: resume.id });
                setPendingJson(null);
                toast.success(TOAST_COPY.importOk);
              }}
            >
              确认覆盖
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
