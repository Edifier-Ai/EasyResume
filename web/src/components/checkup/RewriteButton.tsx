"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Loader2, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { TextDiffView } from "@/components/shared/TextDiffView";
import { useEditor } from "@/lib/store";
import { useSettings } from "@/lib/settings";
import { htmlToText } from "@/lib/richtext";
import {
  rewriteItemText,
  rewriteStructuredHtmlForItem,
  type RewriteResult,
} from "@/lib/rewrite";
import type { CheckupIssue } from "@/lib/types";

interface RewriteButtonProps {
  issue: CheckupIssue;
  /** 应用成功后回调（用于刷新体检） */
  onApplied?: () => void;
  /** 可选：打开编辑器内快速 API 配置抽屉 */
  onOpenQuickConfig?: () => void;
}

/**
 * 「AI 改写」按钮 + 改写前后字词级 Diff 对比 Popover。
 * 不再使用 modal/busy 锁死整页，支持随时关闭或点击取消并通过 AbortSignal 中止请求。
 */
export function RewriteButton({
  issue,
  onApplied,
  onOpenQuickConfig,
}: RewriteButtonProps) {
  const resume = useEditor((s) => s.resume);
  const updateItem = useEditor((s) => s.updateItem);
  const byokEnabled = useSettings((s) => s.byokEnabled);
  const provider = useSettings((s) => s.provider);
  const apiKey = useSettings((s) => s.apiKey);
  const baseUrl = useSettings((s) => s.baseUrl);
  const model = useSettings((s) => s.model);

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RewriteResult | null>(null);
  const [failed, setFailed] = useState(false);
  const [riskConfirmed, setRiskConfirmed] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const runIdRef = useRef(0);

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, []);

  const sectionId = issue.targetSectionId;
  const itemId = issue.targetItemId;
  const section = resume?.sections.find((s) => s.id === sectionId);
  const item = section?.items.find((i) => i.id === itemId);

  if (!resume || !sectionId || !itemId || !issue.rewriteKind) return null;

  const targetHidden =
    (section && (section.visible ?? true) === false) ||
    (item && (item.visible ?? true) === false);

  const cancelRewrite = (silent = false) => {
    runIdRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    if (!silent) toast.info("已取消本次改写");
  };

  const runRewrite = async () => {
    if (!item) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const runId = ++runIdRef.current;

    setLoading(true);
    setFailed(false);
    setResult(null);
    setRiskConfirmed(false);
    try {
      const r = await rewriteItemText({
        issue,
        itemHtml: item.text,
        signal: controller.signal,
        byok: { enabled: byokEnabled, provider, apiKey, baseUrl, model },
      });
      if (runId !== runIdRef.current || controller.signal.aborted) return;
      setResult(r);
    } catch {
      if (runId !== runIdRef.current || controller.signal.aborted) return;
      setFailed(true);
    } finally {
      if (runId === runIdRef.current) {
        abortRef.current = null;
        setLoading(false);
      }
    }
  };

  const handleOpen = (next: boolean) => {
    if (!next && loading) {
      cancelRewrite(true);
    }
    setOpen(next);
    if (next && !result && !loading) {
      void runRewrite();
    }
  };

  const handleApply = () => {
    if (
      !result ||
      result.isDemo ||
      !item ||
      (result.warnings.length > 0 && !riskConfirmed)
    )
      return;
    // 走 updateItem 离散 commit，保证一次改写对应一步独立撤销，并保留列表结构
    updateItem(sectionId, itemId, {
      text: rewriteStructuredHtmlForItem(result.text),
    });
    setOpen(false);
    setResult(null);
    toast.success("已应用改写，正在重新体检…", {
      action: {
        label: "撤销",
        onClick: () => useEditor.getState().undo(),
      },
    });
    onApplied?.();
  };

  const originalText = item ? htmlToText(item.text) : "";

  return (
    <Popover open={open} onOpenChange={handleOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          title={
            targetHidden
              ? "该条目当前隐藏，仍可改写；定位前请在编辑器中显示它"
              : "AI 改写这条正文"
          }
          className="inline-flex shrink-0 items-center gap-0.5 rounded px-1 py-0.5 text-[10px] font-medium text-primary transition-colors hover:bg-primary/10"
        >
          {loading ? (
            <Loader2 className="size-3 animate-spin" />
          ) : (
            <Sparkles className="size-3" />
          )}
          改写
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-80 p-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="flex items-center gap-1 text-xs font-semibold">
            <Sparkles className="size-3.5 text-primary" />
            AI 改写
            {result?.isDemo && (
              <span className="ml-1 rounded bg-muted px-1 py-0.5 text-[9px] text-muted-foreground">
                能力预览
              </span>
            )}
          </p>
          <button
            type="button"
            onClick={() => handleOpen(false)}
            aria-label="关闭改写窗口"
            className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        </div>

        {targetHidden && (
          <p className="mb-2 rounded bg-warning/10 px-2 py-1 text-[11px] text-warning">
            该条目当前处于隐藏状态，改写会先写回数据，请在编辑器中显示它查看。
          </p>
        )}

        {loading && (
          <div className="flex items-center justify-between gap-2 py-5 text-xs text-muted-foreground">
            <span className="flex items-center gap-2">
              <Loader2 className="size-4 animate-spin" />
              正在生成改写…
            </span>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs"
              onClick={() => cancelRewrite(false)}
            >
              取消
            </Button>
          </div>
        )}

        {failed && !loading && (
          <div className="space-y-2">
            <p className="rounded bg-destructive/10 px-2 py-1.5 text-[11px] text-destructive">
              真实改写失败，请检查网络、接口地址、模型名或 API Key；原文未改变。
            </p>
            <Button size="sm" variant="outline" className="w-full" onClick={() => void runRewrite()}>
              重试
            </Button>
          </div>
        )}

        {result && !loading && (
          <div className="space-y-2">
            <div>
              <p className="mb-1 text-[10px] font-medium text-muted-foreground">
                改写前后对比
              </p>
              <div className="max-h-36 overflow-y-auto rounded bg-muted/40 px-2 py-1.5 ring-1 ring-border/70">
                <TextDiffView
                  before={originalText || "（空）"}
                  after={result.text}
                  className="text-[11px]"
                />
              </div>
            </div>
            {result.warnings.length > 0 && (
              <div className="space-y-2 rounded-md border border-warning/40 bg-warning/10 p-2">
                <p className="flex items-center gap-1 text-[10px] font-semibold text-warning">
                  <AlertTriangle className="size-3" /> 事实边界需确认
                </p>
                <ul className="space-y-1 text-[10px] leading-relaxed text-warning">
                  {result.warnings.map((warning) => (
                    <li key={warning}>• {warning}</li>
                  ))}
                </ul>
                <label className="flex cursor-pointer items-start gap-2 text-[10px] leading-relaxed">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-3.5 accent-primary"
                    checked={riskConfirmed}
                    onChange={(event) => setRiskConfirmed(event.target.checked)}
                  />
                  <span>我已核对这些内容确实属实，允许写回简历</span>
                </label>
              </div>
            )}
            {result.isDemo && (
              <div className="space-y-2 rounded-md border border-warning/30 bg-warning/10 p-2">
                <p className="text-[10px] leading-relaxed text-warning">
                  当前未配置个人 API Key，仅展示改写结构预览，不支持直接写回。
                </p>
                {onOpenQuickConfig ? (
                  <Button
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      setOpen(false);
                      onOpenQuickConfig();
                    }}
                  >
                    快捷配置 API Key
                  </Button>
                ) : (
                  <Button size="sm" className="w-full" asChild>
                    <Link href={`/settings?returnTo=/editor/${resume.id}#ai-config`}>
                      配置 API Key，生成真实改写
                    </Link>
                  </Button>
                )}
              </div>
            )}
            <div className="flex gap-2 pt-1">
              {!result.isDemo && (
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  onClick={() => void runRewrite()}
                  disabled={loading}
                >
                  换一版
                </Button>
              )}
              {!result.isDemo && (
                <Button
                  size="sm"
                  className="flex-1"
                  onClick={handleApply}
                  disabled={result.warnings.length > 0 && !riskConfirmed}
                >
                  应用
                </Button>
              )}
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
