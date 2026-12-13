import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { ReviewSuggestion } from "@/lib/reviewSuggestions";

export const REVIEW_DECORATION_META = "easy-resume-review-decoration";

const IGNORED_ANCHOR_CHAR = /[\s\u00a0「」『』“”"']/u;

interface TextIndex {
  text: string;
  /** normalized text 的每个 UTF-16 code unit 对应 ProseMirror 文档位置。 */
  positions: number[];
}

function appendNormalized(
  source: string,
  sourcePosition: number,
  chars: string[],
  positions: number[]
) {
  for (let offset = 0; offset < source.length; offset += 1) {
    const char = source[offset];
    if (IGNORED_ANCHOR_CHAR.test(char)) continue;
    const normalized = char.toLowerCase();
    for (let i = 0; i < normalized.length; i += 1) {
      chars.push(normalized[i]);
      positions.push(sourcePosition + offset);
    }
  }
}

function normalizeAnchor(value: string): string {
  const chars: string[] = [];
  const positions: number[] = [];
  appendNormalized(value, 0, chars, positions);
  return chars.join("");
}

function indexDocument(doc: ProseMirrorNode): TextIndex {
  const chars: string[] = [];
  const positions: number[] = [];
  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;
    appendNormalized(node.text, pos, chars, positions);
  });
  return { text: chars.join(""), positions };
}

/**
 * 只生成 ProseMirror Decoration；它不属于文档 schema，不会进入 getHTML、历史或自动保存。
 * 证据重复出现时全部高亮，避免静默选择错误的一处；建议卡仍按 item 聚合展示。
 */
export function createReviewDecorations(
  doc: ProseMirrorNode,
  suggestions: readonly ReviewSuggestion[]
): DecorationSet {
  if (suggestions.length === 0) return DecorationSet.empty;
  const index = indexDocument(doc);
  if (!index.text) return DecorationSet.empty;

  const decorations: Decoration[] = [];
  const seen = new Set<string>();
  for (const suggestion of suggestions) {
    const needle = normalizeAnchor(suggestion.evidence);
    if (!needle) continue;

    let cursor = 0;
    while (cursor <= index.text.length - needle.length) {
      const found = index.text.indexOf(needle, cursor);
      if (found < 0) break;
      const from = index.positions[found];
      const last = index.positions[found + needle.length - 1];
      const to = last === undefined ? undefined : last + 1;
      if (from !== undefined && to !== undefined && from < to) {
        const key = `${suggestion.id}:${from}:${to}`;
        if (!seen.has(key)) {
          seen.add(key);
          decorations.push(
            Decoration.inline(
              from,
              to,
              {
                class: suggestion.isPreview
                  ? "rounded-sm bg-muted underline decoration-dashed underline-offset-2"
                  : "rounded-sm bg-warning/25 underline decoration-warning decoration-wavy underline-offset-2",
                "data-review-suggestion-id": suggestion.id,
                title: "点击查看修改建议",
              },
              {
                inclusiveStart: false,
                inclusiveEnd: false,
                reviewSuggestionId: suggestion.id,
              }
            )
          );
        }
      }
      cursor = found + Math.max(needle.length, 1);
    }
  }

  return DecorationSet.create(doc, decorations);
}
