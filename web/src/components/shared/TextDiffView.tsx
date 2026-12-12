"use client";

import { useMemo } from "react";

interface DiffSegment {
  type: "equal" | "del" | "ins";
  text: string;
}

/** 将文本切为中文单字 / 英文词 / 标点 / 空白 token，兼顾中英文粒度且计算轻量 */
function tokenize(text: string): string[] {
  return text.match(/[A-Za-z0-9_.+#%-]+|[\u4e00-\u9fff]|\s+|[^\sA-Za-z0-9\u4e00-\u9fff]/g) ?? [];
}

/** 轻量 LCS 词/字级 Diff（带上限兜底，避免超长文本卡顿） */
export function computeTextDiff(before: string, after: string): DiffSegment[] {
  const a = tokenize(before);
  const b = tokenize(after);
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

  const merged: DiffSegment[] = [];
  for (const seg of raw) {
    const last = merged[merged.length - 1];
    if (last && last.type === seg.type) last.text += seg.text;
    else merged.push({ ...seg });
  }
  return merged;
}

export function TextDiffView({
  before,
  after,
  className,
}: {
  before: string;
  after: string;
  className?: string;
}) {
  const segments = useMemo(() => computeTextDiff(before, after), [before, after]);
  return (
    <p className={`whitespace-pre-wrap break-words leading-relaxed ${className ?? "text-xs"}`}>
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
