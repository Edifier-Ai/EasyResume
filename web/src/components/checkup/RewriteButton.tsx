"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useEditor } from "@/lib/store";
import { useSettings } from "@/lib/settings";
import { htmlToText } from "@/lib/richtext";
import {
  rewriteItemText,
  rewriteHtmlForItem,
  type RewriteResult,
} from "@/lib/rewrite";
import type { CheckupIssue } from "@/lib/types";

interface RewriteButtonProps {
  issue: CheckupIssue;
  /** 应用成功后回调（用于刷新体检） */
  onApplied?: () => void;
}

/**
 * 「AI 改写」按钮 + 改写前后对比 Popover。
 * 仅在问题带 rewriteKind（可改写的正文文本问题）且能定位到条目时渲染。
 * 应用后写回对应条目的 text（富文本），并触发 onApplied 让体检重新计分。
 */
export function RewriteButton({ issue, onApplied }: RewriteButtonProps) {
  const resume = useEditor((s) => s.resume);
  const updateItemText = useEditor((s) => s.updateItemText);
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

  const sectionId = issue.targetSectionId;
  const itemId = issue.targetItemId;
  const section = resume?.sections.find((s) => s.id === sectionId);
  const item = section?.items.find((i) => i.id === itemId);

  if (!resume || !sectionId || !itemId || !issue.rewriteKind) return null;

  const targetHidden =
    (section && (section.visible ?? true) === false) ||
    (item && (item.visible ?? true) === false);

  const runRewrite = async () => {
    if (!item) return;
    setLoading(true);
    setFailed(false);
    setResult(null);
    setRiskConfirmed(false);
    try {
      const r = await rewriteItemText({
        issue,
        itemHtml: item.text,
        byok: { enabled: byokEnabled, provider, apiKey, baseUrl, model },
      });
      setResult(r);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const handleOpen = (next: boolean) => {
    if (!next && loading) return;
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
    ) return;
    updateItemText(sectionId, itemId, rewriteHtmlForItem(result.text));
    setOpen(false);
    setResult(null);
    toast.success("已应用改写，正在重新体检…");
    onApplied?.();
  };

  const originalText = item ? htmlToText(item.text) : "";

  return (
    <Popover open={open} onOpenChange={handleOpen} modal={loading}>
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
        busy={loading}
        onClick={(e) => e.stopPropagation()}
      >
        <p className="mb-2 flex items-center gap-1 text-xs font-semibold">
          <Sparkles className="size-3.5 text-primary" />
          AI 改写
          {result?.isDemo && (
            <span className="ml-1 rounded bg-muted px-1 py-0.5 text-[9px] text-muted-foreground">
              效果预览
            </span>
          )}
        </p>

        {targetHidden && (
          <p className="mb-2 rounded bg-warning/10 px-2 py-1 text-[11px] text-warning">
            该条目当前处于隐藏状态，改写会先写回数据，请在编辑器中显示它查看。
          </p>
        )}

        {loading && (
          <div className="flex items-center gap-2 py-6 text-xs text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            正在改写…
          </div>
        )}

        {failed && !loading && (
          <div className="space-y-2">
            <p className="rounded bg-destructive/10 px-2 py-1.5 text-[11px] text-destructive">
              真实改写失败，请检查网络、Base URL、模型名或 API Key；原文未改变。
            </p>
            <Button size="sm" variant="outline" className="w-full" onClick={() => void runRewrite()}>
              重试
            </Button>
          </div>
        )}

        {result && !loading && (
          <div className="space-y-2">
            <div>
              <p className="mb-1 text-[10px] font-medium text-muted-foreground">改写前</p>
              <p className="max-h-20 overflow-y-auto rounded bg-muted/60 px-2 py-1.5 text-[11px] leading-relaxed text-foreground/80">
                {originalText || "（空）"}
              </p>
            </div>
            {result.warnings.length > 0 && (
              <div className="space-y-2 rounded-md border border-warning/40 bg-warning/10 p-2">
                <p className="flex items-center gap-1 text-[10px] font-semibold text-warning">
                  <AlertTriangle className="size-3" /> 事实边界需确认
                </p>
                <ul className="space-y-1 text-[10px] leading-relaxed text-warning">
                  {result.warnings.map((warning) => <li key={warning}>• {warning}</li>)}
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
            <div>
              <p className="mb-1 text-[10px] font-medium text-primary">改写后</p>
              <p className="max-h-28 overflow-y-auto rounded bg-primary/[0.06] px-2 py-1.5 text-[11px] leading-relaxed text-foreground ring-1 ring-primary/20">
                {result.text}
              </p>
            </div>
            {result.isDemo && (
              <div className="space-y-2 rounded-md border border-warning/30 bg-warning/10 p-2">
                <p className="text-[10px] leading-relaxed text-warning">
                  这是通用效果预览，不是模型对你这段经历的真实改写，也不会允许直接写回。
                </p>
                <Button size="sm" className="w-full" asChild>
                  <Link href="/settings#ai-config">配置 API，生成可应用的真实改写</Link>
                </Button>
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
