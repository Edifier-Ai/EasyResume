"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useGlobalAiConfig } from "@/components/settings/GlobalAiConfigProvider";
import { useEditor } from "@/lib/store";
import { useSettings } from "@/lib/settings";
import { locateResumeTarget } from "@/lib/locate";
import { htmlToText } from "@/lib/richtext";
import { redactPiiText } from "@/lib/llm/pii";
import {
  buildRewritePrompt,
  rewriteItemText,
  rewriteStructuredHtmlForItem,
  type RewriteResult,
} from "@/lib/rewrite";
import type { CheckupIssue } from "@/lib/types";
import { ReviewRewriteCard } from "./ReviewRewriteCard";

interface RewriteButtonProps {
  issue: CheckupIssue;
  /** 应用成功后回调（用于刷新体检） */
  onApplied?: () => void;
  /** 可选兼容回调；未传时直接打开全局个人 API 密钥配置弹窗 */
  onOpenQuickConfig?: () => void;
}

/**
 * 「AI 改写」按钮 + 统一审阅改写 Popover。
 * 复用 ReviewRewriteCard 收敛差异对比、真实性确认勾选与无密钥一键复制提示词闭环。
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
  const { openAiConfig } = useGlobalAiConfig();

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RewriteResult | null>(null);
  const [failed, setFailed] = useState(false);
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

  const originalText = item ? htmlToText(item.text) : "";
  const hasList = Boolean(item && /<(ul|ol|li)\b/i.test(item.text));
  const promptToCopy = useMemo(() => {
    if (!originalText.trim()) return "";
    const { redactedText } = redactPiiText(originalText);
    return buildRewritePrompt(issue, redactedText, hasList);
  }, [hasList, issue, originalText]);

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
    if (!result || result.isDemo || !item) return;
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

  const handleOpenConfig = () => {
    setOpen(false);
    if (onOpenQuickConfig) {
      onOpenQuickConfig();
    } else {
      openAiConfig({
        reason: "配置个人 API 密钥后可对单条简历正文生成真实改写",
        returnLabel: "返回继续编辑",
      });
    }
  };

  const handleManualEdit = () => {
    setOpen(false);
    locateResumeTarget(sectionId, itemId);
  };

  return (
    <Popover open={open} onOpenChange={handleOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          title={
            targetHidden
              ? "该条目当前隐藏，仍可改写；查看前请在编辑器中开启显示"
              : "审阅或生成改写建议"
          }
          className="inline-flex min-h-7 shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-primary transition-colors hover:bg-primary/10"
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
        side="left"
        align="center"
        collisionPadding={16}
        className="w-[340px] max-w-[calc(100vw-2rem)] max-h-[min(78dvh,500px)] gap-2 overflow-y-auto p-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold">
            <Sparkles className="size-3.5 text-primary" />
            审阅改写
          </p>
          <button
            type="button"
            onClick={() => handleOpen(false)}
            aria-label="关闭改写窗口"
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        </div>

        {targetHidden && (
          <p className="mb-2 rounded-md bg-warning/10 px-2.5 py-1.5 text-[11px] text-warning">
            该条目当前隐藏，应用后会先写入数据，请在编辑器中开启显示后查看。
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
            <p className="rounded-md bg-destructive/10 px-2.5 py-2 text-xs text-destructive">
              真实改写失败，请检查网络连接、模型名称或个人 API 密钥；原文未作改动。
            </p>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                className="flex-1 text-xs"
                onClick={() => void runRewrite()}
              >
                重试
              </Button>
              <Button
                size="sm"
                variant="secondary"
                className="flex-1 text-xs"
                onClick={handleOpenConfig}
              >
                检查密钥
              </Button>
            </div>
          </div>
        )}

        {result && !loading && (
          <ReviewRewriteCard
            compact
            before={originalText || "（空）"}
            after={result.text}
            isPreview={result.isDemo}
            warnings={result.warnings}
            promptToCopy={promptToCopy}
            onManualEdit={handleManualEdit}
            onOpenAiConfig={handleOpenConfig}
            onRegenerate={result.isDemo ? undefined : () => void runRewrite()}
            regenerating={loading}
            onApply={result.isDemo ? undefined : handleApply}
          />
        )}
      </PopoverContent>
    </Popover>
  );
}
