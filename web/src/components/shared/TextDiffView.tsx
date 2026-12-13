"use client";

import { Fragment, useMemo } from "react";

export type TextDiffMode = "diff" | "preview-template";

export interface DiffSegment {
  type: "equal" | "del" | "ins";
  text: string;
}

export interface TextDiffViewProps {
  before: string;
  after: string;
  mode?: TextDiffMode;
  className?: string;
}

const PREVIEW_MODE_BADGE = "效果预览（未调用模型）";

const PLACEHOLDER_BRACKET_RE = /【([^】]{1,40})】/g;
const TEMPLATE_PLACEHOLDER_HINT_RE =
  /本人|具体动作|作用对象|可核对|采取的方法|实际产出|负责的边界|执行动作|产出\/结果|具体事实|待补|待确认|数字|基线|结果|范围|口径|目标|指标|方法|示例|填写|补充/;
const TEMPLATE_PHRASE_RE =
  /(?:补充|明确|说明|改用)[^。；\n]{0,6}【|删除自评形容词|如有可靠口径[，,]再补|\[(?:待补|待确认|填写|补充)[^\]]*\]|\{\{[^}]+\}\}/;

const ATOMIC_TOKEN_RE =
  /【[^】]+】|[A-Za-z0-9]+(?:[._+#/%:-][A-Za-z0-9]+)*%?|[\u4e00-\u9fff]+|\r?\n+|[ \t]+|[^\sA-Za-z0-9\u4e00-\u9fff]/g;
const CJK_RUN_RE = /^[\u4e00-\u9fff]+$/;
const SINGLE_CJK_RE = /^[\u4e00-\u9fff]$/;
const MEANINGFUL_CHAR_RE = /[A-Za-z0-9\u4e00-\u9fff]/g;

/** 单字功能词/介词/量词，避免被强行并入相邻词块导致切词错位 */
const SINGLE_CHAR_FUNCTION_WORDS = new Set([
  "的", "了", "与", "和", "及", "在", "中", "从", "至", "到",
  "将", "把", "对", "为", "以", "并", "且", "按", "由", "被",
  "使", "让", "等", "个", "次", "项", "条", "万", "亿", "倍",
  "年", "月", "日", "后", "前", "内", "外", "上", "下", "可",
  "已", "未", "不", "无", "约", "达", "超", "近", "共", "均",
  "更", "最",
]);

const ZH_WORD_SEGMENTER: Intl.Segmenter | null =
  typeof Intl !== "undefined" && typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter("zh-CN", { granularity: "word" })
    : null;

function flushSingleCharRun(buffer: string[], out: string[]) {
  if (buffer.length === 0) return;
  if (buffer.length <= 3) {
    out.push(buffer.join(""));
    buffer.length = 0;
    return;
  }
  let idx = 0;
  while (idx < buffer.length) {
    const remaining = buffer.length - idx;
    const step = remaining === 3 ? 3 : 2;
    out.push(buffer.slice(idx, idx + step).join(""));
    idx += step;
  }
  buffer.length = 0;
}

/** 将连续中文短语切分为词块，合并 ICU 拆散的连续单字（如「优」「化」→「优化」），避免单字穿插对比 */
function segmentChineseRun(run: string): string[] {
  if (!ZH_WORD_SEGMENTER) {
    const fallback: string[] = [];
    flushSingleCharRun([...run], fallback);
    return fallback;
  }

  const out: string[] = [];
  const singles: string[] = [];
  for (const part of ZH_WORD_SEGMENTER.segment(run)) {
    const token = part.segment;
    if (token.length === 1 && !SINGLE_CHAR_FUNCTION_WORDS.has(token)) {
      singles.push(token);
      continue;
    }
    flushSingleCharRun(singles, out);
    out.push(token);
  }
  flushSingleCharRun(singles, out);
  return out;
}

/** 按占位标记 / 英文与数值词块 / 中文词块 / 标点 / 空白切词 */
function tokenizeForDiff(text: string): string[] {
  const matches = text.match(ATOMIC_TOKEN_RE);
  if (!matches) return [];
  const tokens: string[] = [];
  for (const chunk of matches) {
    if (CJK_RUN_RE.test(chunk)) {
      tokens.push(...segmentChineseRun(chunk));
    } else {
      tokens.push(chunk);
    }
  }
  return tokens;
}

function meaningfulLength(text: string): number {
  return text.match(MEANINGFUL_CHAR_RE)?.length ?? 0;
}

function mergeAndOrderSegments(raw: DiffSegment[]): DiffSegment[] {
  const merged: DiffSegment[] = [];
  for (const seg of raw) {
    if (!seg.text) continue;
    const last = merged[merged.length - 1];
    if (last && last.type === seg.type) {
      last.text += seg.text;
    } else {
      merged.push({ ...seg });
    }
  }

  // 相邻增删统一规范为「先删后增」，并合并同类片段
  const ordered: DiffSegment[] = [];
  let idx = 0;
  while (idx < merged.length) {
    if (merged[idx].type === "equal") {
      ordered.push(merged[idx]);
      idx += 1;
      continue;
    }
    let delText = "";
    let insText = "";
    while (idx < merged.length && merged[idx].type !== "equal") {
      if (merged[idx].type === "del") delText += merged[idx].text;
      else insText += merged[idx].text;
      idx += 1;
    }
    if (delText) ordered.push({ type: "del", text: delText });
    if (insText) ordered.push({ type: "ins", text: insText });
  }
  return ordered;
}

/** 吸收夹在较大改动之间的孤立单字偶发匹配，防止整句改写被拆成碎片 */
function cleanupDiffSegments(raw: DiffSegment[], before: string, after: string): DiffSegment[] {
  let segments = mergeAndOrderSegments(raw);

  const cleaned: DiffSegment[] = [];
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    const prev = segments[i - 1];
    const next = segments[i + 1];
    const trimmed = seg.text.trim();
    const isTinyCjkBridge =
      seg.type === "equal" &&
      Boolean(prev && prev.type !== "equal") &&
      Boolean(next && next.type !== "equal") &&
      SINGLE_CJK_RE.test(trimmed) &&
      (prev.text.length + next.text.length >= 6);

    if (isTinyCjkBridge) {
      cleaned.push({ type: "del", text: seg.text }, { type: "ins", text: seg.text });
    } else {
      cleaned.push(seg);
    }
  }
  segments = mergeAndOrderSegments(cleaned);

  const beforeMeaningful = meaningfulLength(before);
  const afterMeaningful = meaningfulLength(after);
  const minMeaningful = Math.min(beforeMeaningful, afterMeaningful);
  if (minMeaningful >= 4) {
    const equalMeaningful = segments
      .filter((seg) => seg.type === "equal")
      .reduce((sum, seg) => sum + meaningfulLength(seg.text), 0);
    if (equalMeaningful < 2 || equalMeaningful / minMeaningful < 0.2) {
      return [
        ...(before ? [{ type: "del" as const, text: before }] : []),
        ...(after ? [{ type: "ins" as const, text: after }] : []),
      ];
    }
  }

  return segments;
}

/** 检测改写文本是否属于无密钥/占位模板预览，避免对模板做逐字对比 */
export function isPreviewTemplateText(after: string, before = ""): boolean {
  if (!after) return false;
  if (TEMPLATE_PHRASE_RE.test(after)) return true;

  for (const match of after.matchAll(PLACEHOLDER_BRACKET_RE)) {
    const full = match[0];
    const inner = match[1];
    if (!before.includes(full) || TEMPLATE_PLACEHOLDER_HINT_RE.test(inner)) {
      return true;
    }
  }
  return false;
}

export function resolveTextDiffMode(
  after: string,
  before = "",
  mode?: TextDiffMode
): TextDiffMode {
  if (mode === "preview-template") return "preview-template";
  if (mode === "diff") return "diff";
  return isPreviewTemplateText(after, before) ? "preview-template" : "diff";
}

/** 词/短语级 LCS Diff（中文按词块与标点对比，避免单字穿插乱码） */
export function computeTextDiff(before: string, after: string): DiffSegment[] {
  if (before === after) {
    return before ? [{ type: "equal", text: before }] : [];
  }
  const a = tokenizeForDiff(before);
  const b = tokenizeForDiff(after);
  if (a.length === 0 && b.length === 0) return [];
  if (a.length * b.length > 120_000) {
    return [
      ...(before ? [{ type: "del" as const, text: before }] : []),
      ...(after ? [{ type: "ins" as const, text: after }] : []),
    ];
  }

  const m = a.length;
  const n = b.length;
  const dp = new Uint16Array((m + 1) * (n + 1));
  const stride = n + 1;

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (a[i] === b[j]) {
        dp[i * stride + j] = dp[(i + 1) * stride + (j + 1)] + 1;
      } else {
        const down = dp[(i + 1) * stride + j];
        const right = dp[i * stride + (j + 1)];
        dp[i * stride + j] = down >= right ? down : right;
      }
    }
  }

  const raw: DiffSegment[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      raw.push({ type: "equal", text: a[i] });
      i += 1;
      j += 1;
    } else if (dp[(i + 1) * stride + j] >= dp[i * stride + (j + 1)]) {
      raw.push({ type: "del", text: a[i] });
      i += 1;
    } else {
      raw.push({ type: "ins", text: b[j] });
      j += 1;
    }
  }
  while (i < m) raw.push({ type: "del", text: a[i++] });
  while (j < n) raw.push({ type: "ins", text: b[j++] });

  return cleanupDiffSegments(raw, before, after);
}

function renderTemplateText(text: string) {
  const parts = text.split(/(【[^】]{1,40}】)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("【") && part.endsWith("】")) {
      return (
        <span
          key={idx}
          className="rounded-xs bg-primary/10 px-0.5 font-medium text-primary"
        >
          {part}
        </span>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export function TextDiffView({ before, after, mode, className }: TextDiffViewProps) {
  const resolvedMode = resolveTextDiffMode(after, before, mode);
  const segments = useMemo(
    () => (resolvedMode === "diff" ? computeTextDiff(before, after) : []),
    [resolvedMode, before, after]
  );

  if (resolvedMode === "preview-template") {
    return (
      <div
        data-diff-mode="preview-template"
        className={`space-y-2 leading-relaxed ${className ?? "text-xs"}`}
      >
        <div className="space-y-1">
          <p className="text-[11px] font-medium text-muted-foreground">原文</p>
          <p className="whitespace-pre-wrap break-words rounded-md bg-background/75 px-2 py-1.5 text-muted-foreground ring-1 ring-border/60">
            {before}
          </p>
        </div>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <p className="text-[11px] font-medium text-foreground">结构化改写模板</p>
            <span className="rounded bg-warning/15 px-1.5 py-0.5 text-[11px] font-medium text-warning">
              {PREVIEW_MODE_BADGE}
            </span>
          </div>
          <p className="whitespace-pre-wrap break-words rounded-md bg-primary/[0.06] px-2 py-1.5 text-foreground ring-1 ring-primary/20">
            {renderTemplateText(after)}
          </p>
        </div>
      </div>
    );
  }

  return (
    <p
      data-diff-mode="diff"
      className={`whitespace-pre-wrap break-words leading-relaxed ${className ?? "text-xs"}`}
    >
      {segments.map((seg, idx) => {
        if (seg.type === "del") {
          return (
            <del
              key={idx}
              className="rounded-xs bg-destructive/15 px-0.5 text-destructive line-through decoration-destructive/70"
            >
              {seg.text}
            </del>
          );
        }
        if (seg.type === "ins") {
          return (
            <ins
              key={idx}
              className="rounded-xs bg-success/15 px-0.5 text-foreground no-underline ring-1 ring-success/30"
            >
              {seg.text}
            </ins>
          );
        }
        return <span key={idx}>{seg.text}</span>;
      })}
    </p>
  );
}
