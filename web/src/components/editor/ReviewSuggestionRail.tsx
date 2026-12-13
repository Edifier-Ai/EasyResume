"use client";

import { useEffect, useId, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { RewriteButton } from "@/components/checkup/RewriteButton";
import { TextDiffView } from "@/components/shared/TextDiffView";
import { AUTHENTICITY_CONFIRM_LABEL, PREVIEW_MODE_LABEL } from "@/lib/copy";
import { htmlToText } from "@/lib/richtext";
import { rewriteStructuredHtmlForItem } from "@/lib/rewrite";
import {
  REVIEW_SOURCE_LABELS,
  itemReviewSuggestions,
  normalizeReviewText,
  sectionReviewSuggestions,
  type ReviewSuggestion,
  useReviewSuggestions,
} from "@/lib/reviewSuggestions";
import { useEditor } from "@/lib/store";
import { cn } from "@/lib/utils";

interface ReviewSuggestionRailProps {
  resumeId?: string;
  sectionId: string;
  itemId?: string;
  currentItemHtml?: string;
  className?: string;
}

function SuggestionCard({
  suggestion,
  currentItemHtml,
  highlighted,
}: {
  suggestion: ReviewSuggestion;
  currentItemHtml?: string;
  highlighted?: boolean;
}) {
  const checkboxId = useId();
  const [verified, setVerified] = useState(false);
  const updateItem = useEditor((state) => state.updateItem);
  const dismiss = useReviewSuggestions((state) => state.dismiss);
  const clearItem = useReviewSuggestions((state) => state.clearItem);

  const hasSuggested = Boolean(suggestion.suggested?.trim());
  const currentText = currentItemHtml === undefined ? "" : htmlToText(currentItemHtml);
  const stale =
    hasSuggested &&
    suggestion.itemId !== undefined &&
    normalizeReviewText(currentText) !== normalizeReviewText(suggestion.baseItemText);
  const requiresVerification = suggestion.warnings.length > 0;

  const applySuggestion = () => {
    if (
      suggestion.isPreview ||
      !suggestion.itemId ||
      !suggestion.suggested ||
      (requiresVerification && !verified)
    ) {
      return;
    }

    const activeResume = useEditor.getState().resume;
    const currentItem = activeResume?.sections
      .find((section) => section.id === suggestion.sectionId)
      ?.items.find((item) => item.id === suggestion.itemId);
    if (
      !activeResume ||
      activeResume.id !== suggestion.resumeId ||
      !currentItem ||
      normalizeReviewText(htmlToText(currentItem.text)) !==
        normalizeReviewText(suggestion.baseItemText)
    ) {
      toast.error("原文已变化，这条建议已过期", {
        description: "为避免覆盖你的新编辑，请重新运行分析。",
      });
      return;
    }

    updateItem(suggestion.sectionId, suggestion.itemId, {
      text: rewriteStructuredHtmlForItem(suggestion.suggested),
    });
    clearItem(suggestion.resumeId, suggestion.sectionId, suggestion.itemId);
    toast.success("已采纳并写回原文", {
      action: {
        label: "撤销",
        onClick: () => useEditor.getState().undo(),
      },
    });
  };

  return (
    <article
      className={cn(
        "rounded-lg border bg-background/80 p-2.5 transition-colors",
        highlighted ? "border-primary ring-1 ring-primary/40" : "border-border/70"
      )}
      aria-label={`${REVIEW_SOURCE_LABELS[suggestion.source]}建议`}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary">
              {REVIEW_SOURCE_LABELS[suggestion.source]}
            </span>
            {suggestion.isPreview && (
              <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                <Eye className="size-3" /> {PREVIEW_MODE_LABEL} · 不可写回
              </span>
            )}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-foreground/90">
            {suggestion.message}
          </p>
        </div>
        <button
          type="button"
          onClick={() => dismiss(suggestion.id)}
          className="shrink-0 rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label="忽略这条建议"
          title="忽略"
        >
          <X className="size-3.5" />
        </button>
      </div>

      {suggestion.evidence && (
        <blockquote className="mt-2 border-l-2 border-warning/60 pl-2 text-[11px] leading-relaxed text-muted-foreground">
          原文：{suggestion.evidence}
        </blockquote>
      )}

      {suggestion.suggested && (
        <div className="mt-2 rounded-md bg-primary/[0.055] p-2 ring-1 ring-primary/15">
          <p className="mb-1 text-[11px] font-medium text-primary">改写对比</p>
          <TextDiffView
            before={currentText || suggestion.baseItemText}
            after={suggestion.suggested}
            mode={suggestion.isPreview ? "preview-template" : undefined}
          />
        </div>
      )}

      {suggestion.warnings.length > 0 && (
        <div className="mt-2 rounded-md border border-warning/35 bg-warning/10 p-2">
          <p className="flex items-center gap-1 text-[11px] font-semibold text-warning">
            <AlertTriangle className="size-3" /> 应用前核实事实边界
          </p>
          <ul className="mt-1 space-y-0.5 text-[11px] leading-relaxed text-warning">
            {suggestion.warnings.map((warning) => (
              <li key={warning}>• {warning}</li>
            ))}
          </ul>
          <label htmlFor={checkboxId} className="mt-2 flex cursor-pointer items-start gap-2 text-[11px] leading-relaxed text-foreground">
            <input
              id={checkboxId}
              type="checkbox"
              checked={verified}
              onChange={(event) => setVerified(event.target.checked)}
              className="mt-0.5 size-3.5 accent-primary"
            />
            <span>{AUTHENTICITY_CONFIRM_LABEL}</span>
          </label>
        </div>
      )}

      {stale && (
        <p className="mt-2 rounded bg-warning/10 px-2 py-1.5 text-[11px] text-warning" role="status">
          原文已变化，请重新生成建议后再采纳。
        </p>
      )}

      <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
        {!suggestion.suggested && suggestion.issue && !suggestion.isPreview && suggestion.itemId && (
          <RewriteButton
            issue={suggestion.issue}
            onApplied={() =>
              clearItem(
                suggestion.resumeId,
                suggestion.sectionId,
                suggestion.itemId as string
              )
            }
          />
        )}
        {suggestion.suggested && !suggestion.itemId && (
          <span className="text-[11px] text-muted-foreground">需要先定位到具体条目才能采纳</span>
        )}
        {suggestion.suggested && suggestion.itemId && (
          <Button
            size="sm"
            className="h-7 text-xs"
            onClick={applySuggestion}
            disabled={
              suggestion.isPreview ||
              stale ||
              (requiresVerification && !verified)
            }
          >
            <Check className="size-3.5" /> 一键采纳并写回
          </Button>
        )}
      </div>
    </article>
  );
}

/** 原文上方的建议入口；点击正文波浪线可自动展开对应建议卡。 */
export function ReviewSuggestionRail({
  resumeId,
  sectionId,
  itemId,
  currentItemHtml,
  className,
}: ReviewSuggestionRailProps) {
  const regionId = useId();
  const [expanded, setExpanded] = useState(false);
  const allSuggestions = useReviewSuggestions((state) => state.suggestions);
  const focusedSuggestionId = useReviewSuggestions((state) => state.focusedSuggestionId);
  const focusSeq = useReviewSuggestions((state) => state.focusSeq);
  const suggestions = useMemo(() => {
    if (!resumeId) return [];
    return itemId
      ? itemReviewSuggestions(allSuggestions, resumeId, sectionId, itemId)
      : sectionReviewSuggestions(allSuggestions, resumeId, sectionId);
  }, [allSuggestions, itemId, resumeId, sectionId]);

  useEffect(() => {
    if (!focusedSuggestionId) return;
    if (suggestions.some((s) => s.id === focusedSuggestionId)) {
      const id = requestAnimationFrame(() => setExpanded(true));
      return () => cancelAnimationFrame(id);
    }
  }, [focusedSuggestionId, focusSeq, suggestions]);

  if (suggestions.length === 0) return null;

  return (
    <div className={cn("mb-2 rounded-lg border border-warning/30 bg-warning/[0.055] p-1.5", className)}>
      <button
        type="button"
        className="flex w-full items-center gap-1.5 rounded px-1 py-0.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-warning/10"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
        aria-controls={regionId}
      >
        <ArrowRight className="size-3.5 shrink-0 text-warning" aria-hidden />
        <span>此处 {suggestions.length} 条建议</span>
        <span className="flex-1" />
        {expanded ? (
          <ChevronUp className="size-3.5 text-muted-foreground" aria-hidden />
        ) : (
          <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden />
        )}
      </button>

      {expanded && (
        <div id={regionId} className="mt-1.5 space-y-1.5" role="region" aria-label="原文优化建议">
          {suggestions.map((suggestion) => (
            <SuggestionCard
              key={`${suggestion.id}:${suggestion.baseItemText}:${suggestion.suggested ?? ""}:${suggestion.warnings.join("|")}`}
              suggestion={suggestion}
              currentItemHtml={currentItemHtml}
              highlighted={focusedSuggestionId === suggestion.id}
            />
          ))}
        </div>
      )}
    </div>
  );
}
