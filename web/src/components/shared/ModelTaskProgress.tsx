"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

export function ModelTaskProgress({
  label,
  receivedChars,
  onCancel,
  timeoutSeconds = 120,
}: {
  label: string;
  receivedChars?: number;
  onCancel?: () => void;
  timeoutSeconds?: number;
}) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const startedAt = Date.now();
    const timer = window.setInterval(
      () => setElapsed(Math.floor((Date.now() - startedAt) / 1000)),
      1000
    );
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="space-y-2 rounded-lg border border-primary/20 bg-primary/[0.04] p-3">
      <div className="flex items-center justify-between gap-3 text-xs">
        {/* 仅对稳定状态文案开启 aria-live，避免每秒递增计时触发读屏重复朗读全文 */}
        <span className="font-medium text-foreground" role="status" aria-live="polite">
          {label}
        </span>
        <span
          className="shrink-0 tabular-nums text-muted-foreground"
          aria-live="off"
        >
          已等待 {elapsed} 秒
        </span>
      </div>
      <Progress indeterminate className="h-1.5" aria-label={label} />
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span>
          {typeof receivedChars === "number" && receivedChars > 0
            ? `已接收 ${receivedChars} 字，正在整理结构化结果…`
            : "生成完成后可对照原文逐条查看修改建议。"}
        </span>
        <span>最长等待 {timeoutSeconds} 秒</span>
      </div>
      {onCancel && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-7 px-2 text-xs"
          onClick={onCancel}
        >
          取消本次分析
        </Button>
      )}
    </div>
  );
}
