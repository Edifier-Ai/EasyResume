"use client";

import { useRef, useState } from "react";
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
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { DesignPanel } from "./DesignPanel";
import { useEditor } from "@/lib/store";
import { exportResumeJSON, exportResumeMarkdown, importResumeJSON } from "@/lib/export";
import type { Resume } from "@/lib/types";

/** S4-4：成功 toast 轻度人格调味，失败态中性 + 行动指引；集中常量维护避免漂移 */
const TOAST_COPY = {
  pdfOk: "PDF 已出炉，拿去投吧",
  pdfFail: "PDF 导出失败，请重试一次",
  importOk: "已导入，内容原样回来了",
  importFail: "导入没成功：文件不是 Easy Resume 的 JSON 备份",
  saveErrorHint: "保存失败，点「重试」再来一次；怕丢可先导出 JSON 备份",
};

function SaveStatus({ resume }: { resume: Resume }) {
  const saveStatus = useEditor((s) => s.saveStatus);
  const retrySave = useEditor((s) => s.retrySave);

  // F8-3：保存失败不再静默——重试入口 + 导出备份兜底
  if (saveStatus === "error") {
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
          保存失败，点我重试
        </button>
        <button
          type="button"
          onClick={() => exportResumeJSON(resume)}
          className="hidden text-muted-foreground underline underline-offset-2 hover:text-foreground sm:inline"
        >
          先导出 JSON 备份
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
          {/* I6-④：手写 emerald → 语义 success token（对比度过 AA） */}
          <Check className="size-3.5 text-success" aria-hidden />
          <span>已保存</span>
        </>
      ) : (
        <span>未保存</span>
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
  const setActive = useEditor((s) => s.setActive);
  const [exporting, setExporting] = useState(false);
  // I6-②：隐藏 file input 必须渲染在 DropdownMenuContent 之外——
  // Radix 关菜单即卸载内容，从将卸载节点弹文件选择框会被浏览器拒绝
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!resume) return null;

  const handleExportPDF = async () => {
    try {
      setExporting(true);
      const { exportResumePDF } = await import("@/lib/pdf");
      await exportResumePDF(resume);
      toast.success(TOAST_COPY.pdfOk);
    } catch (err) {
      console.error(err);
      toast.error(TOAST_COPY.pdfFail);
    } finally {
      setExporting(false);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const imported = await importResumeJSON(file);
      // 保留当前 id 以覆盖当前简历
      setActive({ ...imported, id: resume.id });
      toast.success(TOAST_COPY.importOk);
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : TOAST_COPY.importFail);
    }
  };

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-border bg-background/90 px-3 backdrop-blur">
      <Button variant="ghost" size="icon" asChild aria-label="返回我的简历">
        <Link href="/dashboard">
          <ArrowLeft className="size-4" />
        </Link>
      </Button>

      <div className="hidden min-w-0 sm:block">
        <p className="max-w-[160px] truncate text-sm font-medium">
          {resume.basics.name?.trim() || "未命名简历"}
        </p>
      </div>

      <SaveStatus resume={resume} />

      <div className="mx-1 hidden h-5 w-px bg-border sm:block" />

      {/* Q3-2：撤销/重做移动端常显（原 hidden sm:flex 移动端无撤销入口） */}
      <div className="flex items-center gap-0.5">
        <Button variant="ghost" size="icon" onClick={undo} disabled={!canUndo} aria-label="撤销">
          <Undo2 className="size-4" />
        </Button>
        <Button variant="ghost" size="icon" onClick={redo} disabled={!canRedo} aria-label="重做">
          <Redo2 className="size-4" />
        </Button>
      </div>

      <div className="flex-1" />

      <DesignPanel />

      {/* 导出 / 导入 */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm">
            {exporting ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
            <span className="hidden sm:inline">导出</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={handleExportPDF}>
            <Download className="size-4" /> 导出 PDF
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => exportResumeJSON(resume)}>
            <FileJson className="size-4" /> 导出 JSON
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => exportResumeMarkdown(resume)}>
            <FileCode2 className="size-4" /> 导出 Markdown
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={(e) => {
              // I6-②：菜单项可达可键盘操作；同步触发菜单外的隐藏 input
              e.preventDefault();
              fileInputRef.current?.click();
            }}
          >
            <FileUp className="size-4" /> 导入 JSON
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {/* 隐藏 file input：渲染在菜单之外，关菜单不影响文件选择框弹出 */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleImport}
        aria-hidden
        tabIndex={-1}
      />

      <ThemeToggle />
    </header>
  );
}
