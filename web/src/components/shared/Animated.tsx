"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { AGENTS } from "@/lib/agents";
import { cn } from "@/lib/utils";
import { HrAvatar } from "@/components/screening/HrAvatar";

/** 得分 → 语义色（hex，供圆环/进度条等「图形填充」共用） */
export function scoreHex(score: number): string {
  if (score >= 80) return "#10b981";
  if (score >= 60) return "#2563eb";
  if (score >= 40) return "#f59e0b";
  return "#ef4444";
}

/**
 * 得分 → 文字色主题变量名（I6-4：分数作「文字色」时必须过 AA 对比度，
 * 白卡上直接用 scoreHex 约 2.4:1 不达标；globals.css 提供 --score-text-*
 * light/dark 两套取值）。用法：style={{ color: `var(${scoreTextColor(s)})` }}
 */
export function scoreTextColor(score: number): string {
  if (score >= 80) return "--score-text-high";
  if (score >= 60) return "--score-text-good";
  if (score >= 40) return "--score-text-mid";
  return "--score-text-bad";
}

/**
 * 分数圆环（I7-1：自首页 Features 提取共享，供体检面板总分复用）。
 * size 控制渲染尺寸（viewBox 固定 80），label 传 null 隐藏中心文案。
 */
export function ScoreRing({
  score,
  size = 80,
  label = "总分",
  numberClassName = "text-xl",
  className,
}: {
  score: number;
  size?: number;
  /** 圆环中心的说明文案；传 null 只留数字 */
  label?: string | null;
  numberClassName?: string;
  className?: string;
}) {
  const r = 34;
  const circ = 2 * Math.PI * r;
  return (
    <div
      className={cn("relative shrink-0", className)}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90">
        <circle cx="40" cy="40" r={r} fill="none" strokeWidth="7" className="stroke-muted" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          stroke={scoreHex(score)}
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - Math.max(0, Math.min(100, score)) / 100)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <AnimatedNumber value={score} className={cn("font-mono font-bold", numberClassName)} />
        {label && <span className="text-[10px] text-muted-foreground">{label}</span>}
      </div>
    </div>
  );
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
            "relative flex select-none items-center justify-center overflow-hidden rounded-full ring-2 ring-background",
            active && "animate-pulse"
          )}
          style={{
            width: size,
            height: size,
          }}
        >
          <HrAvatar agentId={a.id} size={size} />
        </motion.span>
      ))}
    </div>
  );
}

/** 通用渐入容器（opacity + 轻微上移）。纯 CSS @keyframes（compositor 驱动），无焦点/后台也能播 */
export function FadeIn({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  /** @deprecated 位移量固定 8px（enter-fade-up）；保留仅为兼容旧调用签名 */
  y?: number;
}) {
  return (
    <div
      style={delay ? { animationDelay: `${Math.round(delay * 1000)}ms` } : undefined}
      className={cn("animate-enter-fade-up", className)}
    >
      {children}
    </div>
  );
}
