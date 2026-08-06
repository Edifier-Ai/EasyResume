"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  Undo2,
  Redo2,
  Download,
  FileJson,
  FileUp,
  Loader2,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "./ThemeToggle";
import { useEditor } from "@/lib/store";
import { exportResumeJSON, importResumeJSON } from "@/lib/export";
import type { TemplateId } from "@/lib/types";

function SaveStatus() {
  const saveStatus = useEditor((s) => s.saveStatus);
  return (
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
      {saveStatus === "saving" ? (
        <>
          <Loader2 className="size-3.5 animate-spin" />
          <span>保存中…</span>
        </>
      ) : saveStatus === "saved" ? (
        <>
          <Check className="size-3.5 text-emerald-500" />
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
  const setTemplate = useEditor((s) => s.setTemplate);
  const setActive = useEditor((s) => s.setActive);
  const [exporting, setExporting] = useState(false);

  if (!resume) return null;

  const handleExportPDF = async () => {
    try {
      setExporting(true);
      const { exportResumePDF } = await import("@/lib/pdf");
      await exportResumePDF(resume);
      toast.success("PDF 已开始下载");
    } catch (err) {
      console.error(err);
      toast.error("PDF 导出失败，请重试");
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
      toast.success("已导入，内容已还原");
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "导入失败");
    }
  };

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-border bg-background/90 px-3 backdrop-blur">
      <Button variant="ghost" size="icon" asChild aria-label="返回">
        <Link href="/">
          <ArrowLeft className="size-4" />
        </Link>
      </Button>

      <div className="hidden min-w-0 sm:block">
        <p className="max-w-[160px] truncate text-sm font-medium">
          {resume.basics.name?.trim() || "未命名简历"}
        </p>
      </div>

      <SaveStatus />

      <div className="mx-1 hidden h-5 w-px bg-border sm:block" />

      <div className="hidden items-center gap-0.5 sm:flex">
        <Button variant="ghost" size="icon" onClick={undo} disabled={!canUndo} aria-label="撤销">
          <Undo2 className="size-4" />
        </Button>
        <Button variant="ghost" size="icon" onClick={redo} disabled={!canRedo} aria-label="重做">
          <Redo2 className="size-4" />
        </Button>
      </div>

      <div className="flex-1" />

      {/* 模板切换 */}
      <Select
        value={resume.meta.templateId}
        onValueChange={(v) => setTemplate(v as TemplateId)}
      >
        <SelectTrigger className="h-8 w-[124px]" aria-label="选择模板">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="classic">经典单栏</SelectItem>
          <SelectItem value="modern">现代双栏</SelectItem>
        </SelectContent>
      </Select>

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
          <label className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-muted">
            <FileUp className="size-4" /> 导入 JSON
            <input type="file" accept=".json,application/json" className="hidden" onChange={handleImport} />
          </label>
        </DropdownMenuContent>
      </DropdownMenu>

      <ThemeToggle />
    </header>
  );
}
