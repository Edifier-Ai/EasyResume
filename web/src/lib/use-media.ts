"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * 触摸/小屏判定：拖拽排序在小屏与触屏上体验差，降级为「上移/下移」按钮。
 * 命中任一即视为「粗指针/移动」：媒体查询 (pointer: coarse)，或视口 < md(768px)。
 * SSR 期间返回 false（桌面交互），客户端 hydration 后按真实环境更新。
 */
export function useCoarsePointer(): boolean {
  const [coarse, setCoarse] = useState(false);

  useEffect(() => {
    const coarseMq = window.matchMedia("(pointer: coarse)");
    const narrowMq = window.matchMedia("(max-width: 767px)");
    const update = () => setCoarse(coarseMq.matches || narrowMq.matches);
    update();
    coarseMq.addEventListener("change", update);
    narrowMq.addEventListener("change", update);
    return () => {
      coarseMq.removeEventListener("change", update);
      narrowMq.removeEventListener("change", update);
    };
  }, []);

  return coarse;
}

const DESKTOP_QUERY = "(min-width: 768px)";

function subscribeDesktop(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia(DESKTOP_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/** 视口 >= 768px（Tailwind md 断点），用于编辑器单树挂载，避免桌面与移动双 DOM 冲突。 */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(
    subscribeDesktop,
    () => (typeof window !== "undefined" ? window.matchMedia(DESKTOP_QUERY).matches : true),
    () => true
  );
}

/** 是否 Apple 平台（用于快捷键提示显示 ⌘ / Ctrl，SSR 默认 false）。 */
export function useIsApplePlatform(): boolean {
  const [apple, setApple] = useState(false);
  useEffect(() => {
    const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
    const platform = nav.userAgentData?.platform || navigator.platform || navigator.userAgent || "";
    if (/mac|iphone|ipad|ipod/i.test(platform)) {
      const id = requestAnimationFrame(() => setApple(true));
      return () => cancelAnimationFrame(id);
    }
  }, []);
  return apple;
}
