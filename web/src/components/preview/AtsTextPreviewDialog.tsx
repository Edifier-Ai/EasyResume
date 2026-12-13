"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  FileSearch,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { AtsTextPreviewResult } from "@/lib/pdf";
import type { Resume } from "@/lib/types";
import { cn } from "@/lib/utils";

interface AtsTextPreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resume: Resume;
}

export function AtsTextPreviewDialog({
  open,
  onOpenChange,
  resume,
}: AtsTextPreviewDialogProps) {
  const [retryNonce, setRetryNonce] = useState(0);
  const [activePage, setActivePage] = useState<number | "all">("all");
  const requestKey = `${resume.id}:${resume.meta.version}:${retryNonce}`;
  const [state, setState] = useState<{
    key: string;
    result: AtsTextPreviewResult | null;
    error: string | null;
  } | null>(null);

  const loading = open && state?.key !== requestKey;
  const result = state?.key === requestKey ? state.result : null;
  const error = state?.key === requestKey ? state.error : null;

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    void import("@/lib/pdf")
      .then(({ extractResumeAtsTextPreview }) =>
        extractResumeAtsTextPreview(resume, { signal: controller.signal })
      )
      .then((next) => {
        if (!controller.signal.aborted) {
          setState({ key: requestKey, result: next, error: null });
          setActivePage("all");
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setState({
          key: requestKey,
          result: null,
          error: err instanceof Error ? err.message : "文字层提取失败，请重试",
        });
      });
    return () => controller.abort();
  }, [open, requestKey, resume]);

  const displayedText = !result
    ? ""
    : activePage === "all"
      ? result.text
      : (result.pages[activePage - 1] ?? "");

  const handleCopy = () => {
    if (!displayedText) return;
    void navigator.clipboard
      .writeText(displayedText)
      .then(() => toast.success("已复制 ATS 提取纯文本"))
      .catch(() => toast.error("复制失败，请手动选中复制"));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSearch className="size-4 text-primary" aria-hidden />
            HR / ATS 看到的内容
          </DialogTitle>
          <DialogDescription>
            还原导出 PDF 后的实际文字层阅读顺序，便于核对双栏乱序或漏字风险。
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 space-y-3 overflow-y-auto pr-1">
          {loading && (
            <div className="flex flex-col items-center justify-center gap-2.5 py-12 text-xs text-muted-foreground">
              <Loader2 className="size-6 animate-spin text-primary" aria-hidden />
              <span>正在生成 PDF 并读取实际文字层…</span>
            </div>
          )}

          {error && !loading && (
            <div className="space-y-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              <p>{error}</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setRetryNonce((n) => n + 1)}
              >
                <RefreshCw className="size-3.5" /> 重新提取
              </Button>
            </div>
          )}

          {result && !loading && (
            <>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge variant={result.source === "pdf-text-layer" ? "default" : "secondary"}>
                  {result.source === "pdf-text-layer" ? "PDF 真实文字层" : "结构化纯文本预览"}
                </Badge>
                <span className="tabular-nums text-muted-foreground">
                  共 {result.pageCount} 页 · {result.charCount} 字 · {result.lineCount} 行
                </span>
              </div>

              {result.warnings.length > 0 ? (
                <div className="space-y-1.5 rounded-lg border border-warning/40 bg-warning/10 p-2.5 text-xs text-warning">
                  {result.warnings.map((warning) => (
                    <p key={warning} className="flex items-start gap-1.5 leading-relaxed">
                      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                      <span>{warning}</span>
                    </p>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-1.5 rounded-lg bg-success/10 px-2.5 py-2 text-xs text-success">
                  <CheckCircle2 className="size-3.5 shrink-0" aria-hidden />
                  <span>文字层完整可读，未发现姓名缺失或双栏串行风险。</span>
                </div>
              )}

              {result.pages.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="按页查看提取结果">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activePage === "all"}
                    onClick={() => setActivePage("all")}
                    className={cn(
                      "rounded-md border px-2.5 py-1 text-xs transition-colors",
                      activePage === "all"
                        ? "border-primary bg-primary/10 font-medium text-primary"
                        : "border-border text-muted-foreground hover:text-foreground"
                    )}
                  >
                    全部（{result.pages.length} 页）
                  </button>
                  {result.pages.map((_, idx) => {
                    const pageNum = idx + 1;
                    return (
                      <button
                        key={pageNum}
                        type="button"
                        role="tab"
                        aria-selected={activePage === pageNum}
                        onClick={() => setActivePage(pageNum)}
                        className={cn(
                          "rounded-md border px-2.5 py-1 text-xs transition-colors",
                          activePage === pageNum
                            ? "border-primary bg-primary/10 font-medium text-primary"
                            : "border-border text-muted-foreground hover:text-foreground"
                        )}
                      >
                        第 {pageNum} 页
                      </button>
                    );
                  })}
                </div>
              )}

              <pre className="max-h-[45vh] overflow-auto whitespace-pre-wrap break-words rounded-lg border border-border bg-muted/40 p-3 font-mono text-xs leading-relaxed text-foreground">
                {displayedText || "（未提取到可见文字内容）"}
              </pre>
            </>
          )}
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setRetryNonce((n) => n + 1)}
              disabled={loading}
            >
              <RefreshCw className="size-3.5" /> 重新提取
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleCopy}
              disabled={loading || !displayedText}
            >
              <Copy className="size-3.5" /> 复制纯文本
            </Button>
          </div>
          <Button type="button" size="sm" onClick={() => onOpenChange(false)}>
            关闭
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
