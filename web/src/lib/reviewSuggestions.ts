"use client";

import { create } from "zustand";
import type { CheckupIssue } from "./types";

export type ReviewSuggestionSource =
  | "checkup"
  | "deep-checkup"
  | "coach"
  | "jd-semantic"
  | "screening";

export interface ReviewSuggestion {
  id: string;
  resumeId: string;
  source: ReviewSuggestionSource;
  sectionId: string;
  /** 为空时表示整段/模块级建议，由 SectionCard 展示。 */
  itemId?: string;
  /** 必须来自原文；RichTextEditor 仅把这段文字做瞬时 Decoration 高亮。 */
  evidence: string;
  message: string;
  /** 完整条目新正文；为空时只展示诊断，或交给 CheckupIssue 的改写入口。 */
  suggested?: string;
  warnings: string[];
  /** 演示/能力预览建议永远禁止写回。 */
  isPreview: boolean;
  /** 生成建议时的条目纯文本，用于采纳前的乐观并发校验。 */
  baseItemText: string;
  issue?: CheckupIssue;
}

export type ReviewSuggestionInput = Omit<
  ReviewSuggestion,
  "id" | "resumeId" | "source"
> & { id?: string };

interface ReviewSuggestionState {
  suggestions: ReviewSuggestion[];
  /** 会话内按简历记忆用户手动忽略的建议 ID，避免定时体检重算后已忽略条目复活 */
  dismissedByResume: Record<string, string[]>;
  focusedSuggestionId: string | null;
  focusSeq: number;
  /** 同一简历、同一来源的新结果原子替换旧结果，避免过期标识叠加。 */
  replaceSource: (
    resumeId: string,
    source: ReviewSuggestionSource,
    suggestions: readonly ReviewSuggestionInput[]
  ) => void;
  /** replaceSource 的语义化别名，便于非生成链路调用。 */
  replaceSuggestions: (
    resumeId: string,
    source: ReviewSuggestionSource,
    suggestions: readonly ReviewSuggestionInput[]
  ) => void;
  focusSuggestion: (id: string | null) => void;
  dismiss: (id: string) => void;
  clearItem: (resumeId: string, sectionId: string, itemId: string) => void;
  clearSection: (resumeId: string, sectionId: string) => void;
  clearSource: (resumeId: string, source: ReviewSuggestionSource) => void;
  clearResume: (resumeId: string) => void;
}

export const REVIEW_SOURCE_LABELS: Record<ReviewSuggestionSource, string> = {
  checkup: "本地体检",
  "deep-checkup": "AI 深度体检",
  coach: "AI 简历陪练",
  "jd-semantic": "JD 语义分析",
  screening: "招聘视角首筛",
};

/** 比较写回基线时忽略编辑器结构产生的空白差异，但不忽略正文标点或字词。 */
export function normalizeReviewText(value: string): string {
  return value.replace(/[\s\u00a0]+/g, "").trim();
}

function shortHash(value: string): string {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function suggestionId(
  resumeId: string,
  source: ReviewSuggestionSource,
  suggestion: ReviewSuggestionInput,
  index: number
): string {
  const localId =
    suggestion.id?.trim() ||
    `${suggestion.sectionId}:${suggestion.itemId ?? "section"}:${index}:${shortHash(
      `${suggestion.evidence}\n${suggestion.message}\n${suggestion.suggested ?? ""}`
    )}`;
  return `${resumeId}:${source}:${localId}`;
}

function normalizeSuggestion(
  resumeId: string,
  source: ReviewSuggestionSource,
  suggestion: ReviewSuggestionInput,
  index: number
): ReviewSuggestion | null {
  const sectionId = suggestion.sectionId.trim();
  if (!sectionId) return null;
  const itemId = suggestion.itemId?.trim() || undefined;
  const suggested = suggestion.suggested?.trim() || undefined;
  return {
    ...suggestion,
    id: suggestionId(resumeId, source, suggestion, index),
    resumeId,
    source,
    sectionId,
    itemId,
    evidence: suggestion.evidence.trim(),
    message: suggestion.message.trim() || "修改建议",
    suggested,
    warnings: [...suggestion.warnings],
    isPreview: Boolean(suggestion.isPreview),
    baseItemText: suggestion.baseItemText,
  };
}

export const useReviewSuggestions = create<ReviewSuggestionState>()((set) => {
  const replaceSource: ReviewSuggestionState["replaceSource"] = (
    resumeId,
    source,
    incoming
  ) => {
    const normalized = incoming.flatMap((suggestion, index) => {
      const next = normalizeSuggestion(resumeId, source, suggestion, index);
      return next ? [next] : [];
    });
    set((state) => {
      const dismissedList = state.dismissedByResume[resumeId] ?? [];
      const dismissedSet = new Set(dismissedList);
      const visibleIncoming = normalized.filter((item) => !dismissedSet.has(item.id));

      // 本次同步已消除的问题不再需要保留忽略记录
      const nextDismissedByResume = { ...state.dismissedByResume };
      if (dismissedList.length > 0) {
        const sourcePrefix = `${resumeId}:${source}:`;
        const activeIds = new Set(normalized.map((item) => item.id));
        const pruned = dismissedList.filter(
          (id) => !id.startsWith(sourcePrefix) || activeIds.has(id)
        );
        if (pruned.length === 0) delete nextDismissedByResume[resumeId];
        else nextDismissedByResume[resumeId] = pruned;
      }

      return {
        dismissedByResume: nextDismissedByResume,
        suggestions: [
          ...state.suggestions.filter(
            (suggestion) =>
              suggestion.resumeId !== resumeId || suggestion.source !== source
          ),
          ...visibleIncoming,
        ],
      };
    });
  };

  return {
    suggestions: [],
    dismissedByResume: {},
    focusedSuggestionId: null,
    focusSeq: 0,

    replaceSource,
    replaceSuggestions: replaceSource,

    focusSuggestion: (id) =>
      set((state) => ({
        focusedSuggestionId: id,
        focusSeq: state.focusSeq + 1,
      })),

    dismiss: (id) =>
      set((state) => {
        const target = state.suggestions.find((suggestion) => suggestion.id === id);
        const nextDismissed = { ...state.dismissedByResume };
        if (target) {
          const prev = nextDismissed[target.resumeId] ?? [];
          if (!prev.includes(id)) nextDismissed[target.resumeId] = [...prev, id];
        }
        return {
          dismissedByResume: nextDismissed,
          suggestions: state.suggestions.filter(
            (suggestion) => suggestion.id !== id
          ),
        };
      }),

    clearItem: (resumeId, sectionId, itemId) =>
      set((state) => ({
        suggestions: state.suggestions.filter(
          (suggestion) =>
            suggestion.resumeId !== resumeId ||
            suggestion.sectionId !== sectionId ||
            suggestion.itemId !== itemId
        ),
      })),

    clearSection: (resumeId, sectionId) =>
      set((state) => ({
        suggestions: state.suggestions.filter(
          (suggestion) =>
            suggestion.resumeId !== resumeId ||
            suggestion.sectionId !== sectionId
        ),
      })),

    clearSource: (resumeId, source) =>
      set((state) => ({
        suggestions: state.suggestions.filter(
          (suggestion) =>
            suggestion.resumeId !== resumeId || suggestion.source !== source
        ),
      })),

    clearResume: (resumeId) =>
      set((state) => {
        const nextDismissed = { ...state.dismissedByResume };
        delete nextDismissed[resumeId];
        return {
          dismissedByResume: nextDismissed,
          suggestions: state.suggestions.filter(
            (suggestion) => suggestion.resumeId !== resumeId
          ),
        };
      }),
  };
});

export function itemReviewSuggestions(
  suggestions: readonly ReviewSuggestion[],
  resumeId: string,
  sectionId: string,
  itemId: string
): ReviewSuggestion[] {
  return suggestions.filter(
    (suggestion) =>
      suggestion.resumeId === resumeId &&
      suggestion.sectionId === sectionId &&
      suggestion.itemId === itemId
  );
}

export function sectionReviewSuggestions(
  suggestions: readonly ReviewSuggestion[],
  resumeId: string,
  sectionId: string
): ReviewSuggestion[] {
  return suggestions.filter(
    (suggestion) =>
      suggestion.resumeId === resumeId &&
      suggestion.sectionId === sectionId &&
      !suggestion.itemId
  );
}
