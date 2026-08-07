"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { AGENTS } from "@/lib/agents";
import { cn } from "@/lib/utils";

/** 得分 → 语义色（hex，供进度条/文字共用） */
export function scoreHex(score: number): string {
  if (score >= 80) return "#10b981";
  if (score >= 60) return "#2563eb";
  if (score >= 40) return "#f59e0b";
  return "#ef4444";
}

/** 数字滚动（count-up），挂载时从 0 滚到目标，变化时从旧值滚到新值 */
export function AnimatedNumber({
  value,
  className,
  duration = 700,
}: {
  value: number;
  className?: string;
  duration?: number;
}) {
  const [display, setDisplay] = useState(0);
  const fromRef = useRef(0);

  useEffect(() => {
    const from = fromRef.current;
    const to = value;
    if (from === to) {
      setDisplay(to);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(from + (to - from) * eased));
      if (t < 1) raf = requestAnimationFrame(step);
      else fromRef.current = to;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return <span className={cn("tabular-nums", className)}>{display}</span>;
}

/** 弹性进度条：宽度 spring 过渡，颜色随得分变化 */
export function AnimatedBar({
  value,
  className,
  color,
}: {
  value: number;
  className?: string;
  color?: string;
}) {
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}>
      <motion.div
        className="h-full rounded-full"
        style={{ backgroundColor: color ?? scoreHex(value) }}
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(0, Math.min(100, value))}%` }}
        transition={{ type: "spring", stiffness: 120, damping: 22 }}
      />
    </div>
  );
}

/** HR 头像群：stagger 弹入；active 时轻微脉冲，体现"多位 HR 正在参与" */
export function AgentAvatarGroup({
  active = false,
  size = 26,
  className,
}: {
  active?: boolean;
  size?: number;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center -space-x-1.5", className)}>
      {AGENTS.map((a, i) => (
        <motion.span
          key={a.id}
          initial={{ opacity: 0, scale: 0.4 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: i * 0.06, type: "spring", stiffness: 320, damping: 20 }}
          title={a.displayName}
          className={cn(
            "relative flex select-none items-center justify-center rounded-full ring-2 ring-background",
            active && "animate-pulse"
          )}
          style={{
            width: size,
            height: size,
            backgroundColor: `${a.accentColor}33`,
            fontSize: size * 0.55,
          }}
        >
          {a.avatar}
        </motion.span>
      ))}
    </div>
  );
}

/** 通用渐入容器（opacity + 轻微上移） */
export function FadeIn({
  children,
  delay = 0,
  className,
  y = 8,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  y?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
