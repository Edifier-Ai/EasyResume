"use client";

import { useEffect, useRef, useState } from "react";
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
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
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

/** 相对时间：<10s 显示「刚刚」，<60s 显示「X 秒前」，再往上按分钟；每 30s 重算一次 */
function useRelativeSaved(): string | null {
  const lastSaved = useEditor((s) => s.lastSaved);
  // 初始 now 取 lastSaved（sec=0 → 「刚刚」），后续由 interval 用真实 Date.now() 推进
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
  const retrySave = useEditor((s) => s.retrySave);
  const rel = useRelativeSaved();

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
          <span>
            已保存到本地{rel ? ` · ${rel}` : ""}
          </span>
        </>
      ) : (
        <span>未保存</span>
      )}
    </div>
  );
}

const LOCAL_NOTICE_KEY = "er:local-first-notice";

/** 首次进编辑器的一次性提示：Local First 心智，关闭后 localStorage 标记不再弹 */
function LocalFirstNotice() {
  // null=尚未判定（避免 SSR/首帧 hydration 不一致），挂载后读 localStorage 决定显隐
  const [show, setShow] = useState<boolean | null>(null);
  useEffect(() => {
    let seen = false;
    try {
      seen = !!window.localStorage.getItem(LOCAL_NOTICE_KEY);
    } catch {
      /* 忽略读取失败，按未见过处理 */
    }
    if (!seen) {
      const id = requestAnimationFrame(() => setShow(true));
      return () => cancelAnimationFrame(id);
    }
  }, []);
  if (!show) return null;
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
        编辑内容保存在这个浏览器；主动运行真实 AI 时会发送所需内容。换设备或清缓存前记得导出 JSON 备份。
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
  const [exporting, setExporting] = useState(false);
  // I6-②：隐藏 file input 必须渲染在 DropdownMenuContent 之外——
  // Radix 关菜单即卸载内容，从将卸载节点弹文件选择框会被浏览器拒绝
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!resume) return null;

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
    <>
      <LocalFirstNotice />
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

      {/* Q3-2：撤销/重做移动端常显（原 hidden sm:flex 移动端无撤销入口）；tooltip 提示快捷键 */}
      <div className="flex items-center gap-0.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" onClick={undo} disabled={!canUndo} aria-label="撤销（Ctrl+Z）">
              <Undo2 className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>撤销（Ctrl+Z）</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" onClick={redo} disabled={!canRedo} aria-label="重做（Ctrl+Shift+Z / Ctrl+Y）">
              <Redo2 className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>重做（Ctrl+Shift+Z / Ctrl+Y）</TooltipContent>
        </Tooltip>
      </div>

      <div className="flex-1" />

      <DesignPanel />

      {/* 导出 / 导入 */}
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
    </>
  );
}
