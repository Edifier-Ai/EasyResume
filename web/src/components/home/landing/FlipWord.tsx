"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Hero 翻页词：默认显示「简单」；鼠标悬浮（或触屏点按）时循环翻页
 * 切换到备选词（免费 / 高效 / 轻松），移出后回到默认词。
 * 动画用 globals.css 的 flip-word-in/out（transform/opacity，compositor 驱动），
 * 尊重系统「减弱动态效果」。键盘聚焦同样触发，保证可达性。
 */
export function FlipWord({
  words,
  interval = 1400,
  className,
}: {
  /** 第一个为默认词（静止显示），其余为悬浮时循环切换的词 */
  words: string[];
  /** 悬浮时每个词的停留毫秒数 */
  interval?: number;
  className?: string;
}) {
  const [hovering, setHovering] = useState(false);
  const [index, setIndex] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const flipTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const start = () => {
    setHovering(true);
    setLeaving(false);
    setIndex(1); // 立即翻到第一个备选词
  };
  const stop = () => {
    setHovering(false);
    setLeaving(false);
    setIndex(0); // 回到默认词
  };

  useEffect(() => {
    if (!hovering) return;
    timerRef.current = setInterval(() => {
      // 触发一次 out，再切到下一个词
      setLeaving(true);
      flipTimeoutRef.current = setTimeout(() => {
        setIndex((i) => (i + 1 >= words.length ? 1 : i + 1));
        setLeaving(false);
      }, 180);
    }, interval);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (flipTimeoutRef.current) clearTimeout(flipTimeoutRef.current);
    };
  }, [hovering, interval, words.length]);

  return (
    <span
      className={cn("inline-block align-baseline", className)}
      style={{ perspective: "600px" }}
      onMouseOver={start}
      onMouseOut={stop}
      onFocus={start}
      onBlur={stop}
      onTouchStart={start}
      tabIndex={0}
      role="text"
      aria-label={words.join(" / ")}
    >
      <span
        key={index}
        className={cn(
          "inline-block origin-center will-change-transform",
          leaving ? "animate-flip-word-out" : "animate-flip-word-in",
          index !== 0 && "text-primary"
        )}
      >
        {words[index]}
      </span>
    </span>
  );
}
