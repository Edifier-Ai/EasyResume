"use client";

import { useEffect, useState } from "react";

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
