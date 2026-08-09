"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * 三栏分隔条（E①）：竖直拖拽手柄，左右拖动调整相邻栏宽。
 * - 鼠标/触摸拖拽；键盘 ←/→ 微调（10px，Shift=30px）；双击复位默认。
 * - 拖动期间给 <html> 加 col-resize 光标 + 禁选中，避免卡顿。
 * onDelta(dx)：相对拖动起始的横向位移（px），由父组件换算目标栏宽并 clamp。
 * onDragStart/onDragEnd：拖动会话边界，父组件借此锁定/释放宽度基准，
 * 保证一次会话内往复反向拖动都以同一起点换算（不会因落库时序跳动）。
 */
export function ColumnDivider({
  onDelta,
  onReset,
  onDragStart,
  onDragEnd,
  label,
  valueNow,
  min = 0,
  max = 100,
}: {
  onDelta: (dx: number) => void;
  onReset: () => void;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  label: string;
  /** 当前栏宽映射到 0-100（ARIA 滑杆语义） */
  valueNow: number;
  min?: number;
  max?: number;
}) {
  const dragging = useRef(false);
  const startX = useRef(0);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    startX.current = e.clientX;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    document.documentElement.style.cursor = "col-resize";
    document.documentElement.style.userSelect = "none";
    onDragStart?.();
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    onDelta(e.clientX - startX.current);
  };
  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    dragging.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* 已释放 */
    }
    document.documentElement.style.cursor = "";
    document.documentElement.style.userSelect = "";
    onDragEnd?.();
  };

  // 键盘可调：←/→ 以 valueNow 为语义换算回 px 由父组件处理；这里仅转发方向步进
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 30 : 10;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      onDelta(-step);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      onDelta(step);
    } else if (e.key === "Home") {
      e.preventDefault();
      onReset();
    }
  };

  // 卸载兜底：清掉拖动期全局样式
  useEffect(
    () => () => {
      document.documentElement.style.cursor = "";
      document.documentElement.style.userSelect = "";
    },
    []
  );

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={Math.round(valueNow)}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={onKeyDown}
      onDoubleClick={onReset}
      title={`${label}（拖动调整，双击复位）`}
      className={cn(
        "group relative hidden w-1.5 shrink-0 cursor-col-resize select-none self-stretch md:block",
        "bg-transparent transition-colors hover:bg-primary/15 focus-visible:bg-primary/20 focus-visible:outline-none"
      )}
    >
      {/* 中心指示线 */}
      <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-border transition-colors group-hover:bg-primary/40 group-focus-visible:bg-primary/50" />
    </div>
  );
}
