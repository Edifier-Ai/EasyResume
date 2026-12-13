"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  Undo2,
  Redo2,
  Download,
  FileJson,
  FileCode2,
  FileSearch,
  FileText,
  FileUp,
  Loader2,
  RefreshCw,
  Pencil,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { AtsTextPreviewDialog } from "@/components/preview/AtsTextPreviewDialog";
import { DesignPanel } from "./DesignPanel";
import { ImportResumeDialog } from "./ImportResumeDialog";
import { useEditor } from "@/lib/store";
import { getStorageMode, subscribeStorageMode } from "@/lib/db";
import { resumeDisplayName } from "@/lib/schema";
import {
  exportResumeDocx,
  exportResumeJSON,
  exportResumeMarkdown,
} from "@/lib/export";
import { useIsApplePlatform } from "@/lib/use-media";
import type { Resume } from "@/lib/types";

const TOAST_COPY = {
  pdfOk: "PDF 已生成并开始下载",
  pdfFail: "PDF 导出失败，请重试一次",
  docxOk: "Word（.docx）已生成并开始下载",
  docxFail: "Word（.docx）导出失败，请重试一次",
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
  return new Date(lastSaved).toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
  });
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
      <div
        className="flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px] text-warning sm:text-xs"
        title="当前浏览器禁止持久存储，刷新会丢失，请及时导出备份"
      >
        <span className="size-1.5 shrink-0 rounded-full bg-warning" aria-hidden />
        <span>仅暂存</span>
      </div>
    );
  }

  if (saveStatus === "error") {
    const shortLabel =
      saveErrorReason === "quota"
        ? "空间已满"
        : saveErrorReason === "conflict"
          ? "版本冲突"
          : "保存失败";
    const fullLabel =
      saveErrorReason === "quota"
        ? "存储空间已满，点我重试"
        : saveErrorReason === "conflict"
          ? "存在跨标签页冲突"
          : "保存失败，点我重试";
    return (
      <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[11px] sm:text-xs">
        <span className="size-1.5 shrink-0 rounded-full bg-destructive" aria-hidden />
        <button
          type="button"
          onClick={() => void retrySave()}
          className="inline-flex items-center gap-1 font-medium text-destructive underline underline-offset-2 hover:opacity-80"
          title={TOAST_COPY.saveErrorHint}
        >
          <RefreshCw className="size-3 shrink-0" aria-hidden />
          <span className="sm:hidden">{shortLabel}</span>
          <span className="hidden sm:inline">{fullLabel}</span>
        </button>
        <button
          type="button"
          onClick={() => exportResumeJSON(resume)}
          className="hidden text-muted-foreground underline underline-offset-2 hover:text-foreground md:inline"
        >
          导出 JSON 备份
        </button>
      </div>
    );
  }

  return (
    <div
      className="flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px] text-muted-foreground sm:text-xs"
      title={
        saveStatus === "saved"
          ? `已保存到本地${rel ? ` · ${rel}` : ""}`
          : saveStatus === "saving"
            ? "正在保存到本机…"
            : "尚未保存"
      }
    >
      {saveStatus === "saving" ? (
        <>
          <Loader2 className="size-3 shrink-0 animate-spin text-primary" aria-hidden />
          <span>保存中</span>
        </>
      ) : saveStatus === "saved" ? (
        <>
          <span className="size-1.5 shrink-0 rounded-full bg-success" aria-hidden />
          <span>
            已保存到本地
            {rel ? <span className="hidden md:inline"> · {rel}</span> : null}
          </span>
        </>
      ) : (
        <>
          <span className="size-1.5 shrink-0 rounded-full bg-muted-foreground/50" aria-hidden />
          <span>未保存</span>
        </>
      )}
    </div>
  );
}

export function TopBar() {
  const resume = useEditor((s) => s.resume);
  const undo = useEditor((s) => s.undo);
  const redo = useEditor((s) => s.redo);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const updateMetaTitle = useEditor((s) => s.updateMetaTitle);
  const isApple = useIsApplePlatform();

  const [exporting, setExporting] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [atsOpen, setAtsOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");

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

  const handleExportDocx = async () => {
    try {
      setExporting(true);
      await exportResumeDocx(resume);
      toast.success(TOAST_COPY.docxOk);
    } catch (err) {
      console.error(err);
      toast.error(TOAST_COPY.docxFail);
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-20 flex h-14 items-center gap-1 border-b border-border bg-background/90 px-2 backdrop-blur sm:gap-2 sm:px-3">
        <Button
          variant="ghost"
          size="icon"
          asChild
          aria-label="返回我的简历"
          className="size-7 shrink-0 sm:size-8"
        >
          <Link href="/dashboard">
            <ArrowLeft className="size-4" />
          </Link>
        </Button>

        {/* 独立文档名：375px 手机下保留截断显示；修改不影响简历抬头姓名 */}
        <div className="min-w-0 flex-1 sm:flex-none">
          {editingTitle ? (
            <Input
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={commitTitleEdit}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitTitleEdit();
                if (e.key === "Escape") setEditingTitle(false);
              }}
              placeholder="输入文档名（不影响简历姓名）"
              aria-label="文档名"
              className="h-7 w-full text-xs sm:w-44"
              autoFocus
            />
          ) : (
            <button
              type="button"
              onClick={startTitleEdit}
              aria-label={`编辑文档名：${displayTitle}`}
              title="点击修改文档名（仅用于列表区分，不影响简历中的姓名）"
              className="group inline-flex w-full max-w-full items-center gap-1 rounded px-1 py-1 text-left text-xs font-medium hover:bg-muted sm:w-auto sm:max-w-[180px] sm:px-1.5 sm:text-sm"
            >
              <span className="min-w-0 truncate">{displayTitle}</span>
              <Pencil
                className="hidden size-3 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 sm:inline"
                aria-hidden
              />
            </button>
          )}
        </div>

        <SaveStatus resume={resume} />

        <div className="mx-0.5 hidden h-5 w-px bg-border sm:block" />

        <div className="flex shrink-0 items-center gap-0.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={undo}
                disabled={!canUndo}
                aria-label={`撤销（${undoShortcut}）`}
                className="size-7 sm:size-8"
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
                className="size-7 sm:size-8"
              >
                <Redo2 className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>重做（{redoShortcut}）</TooltipContent>
          </Tooltip>
        </div>

        <div className="hidden flex-1 sm:block" />

        <Button
          variant="ghost"
          size="sm"
          onClick={() => setImportOpen(true)}
          aria-label="导入简历"
          title="粘贴文本、上传 PDF 或导入 JSON / LinkedIn"
          className="size-7 shrink-0 px-0 sm:h-8 sm:w-auto sm:px-2.5"
        >
          <FileUp className="size-4" />
          <span className="hidden lg:inline">导入</span>
        </Button>

        <DesignPanel />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              aria-label="导出"
              disabled={exporting}
              className="size-7 shrink-0 px-0 sm:h-8 sm:w-auto sm:px-2.5"
            >
              {exporting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Download className="size-4" />
              )}
              <span className="hidden sm:inline">导出</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-52">
            <DropdownMenuItem
              className="whitespace-nowrap"
              onClick={() => void handleExportPDF()}
            >
              <Download className="size-4 shrink-0" /> 导出 PDF
            </DropdownMenuItem>
            <DropdownMenuItem
              className="whitespace-nowrap"
              onClick={() => void handleExportDocx()}
            >
              <FileText className="size-4 shrink-0" /> 导出 Word（.docx）
            </DropdownMenuItem>
            <DropdownMenuItem
              className="whitespace-nowrap"
              onClick={() => exportResumeJSON(resume)}
            >
              <FileJson className="size-4 shrink-0" /> 导出 JSON 备份
            </DropdownMenuItem>
            <DropdownMenuItem
              className="whitespace-nowrap"
              onClick={() => exportResumeMarkdown(resume)}
            >
              <FileCode2 className="size-4 shrink-0" /> 导出 Markdown
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="whitespace-nowrap"
              onClick={() => setAtsOpen(true)}
            >
              <FileSearch className="size-4 shrink-0" /> HR / ATS 看到的内容
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="shrink-0">
          <ThemeToggle />
        </div>
      </header>

      <ImportResumeDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        targetResume={resume}
      />

      <AtsTextPreviewDialog open={atsOpen} onOpenChange={setAtsOpen} resume={resume} />
    </>
  );
}
