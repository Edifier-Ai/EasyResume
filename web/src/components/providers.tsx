"use client";

import * as React from "react";
import { MotionConfig } from "motion/react";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";

export function Providers({ children }: { children: React.ReactNode }) {
  React.useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      typeof window === "undefined" ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }

    // 延后至页面 load 且主线程空闲后注册，避免首屏加载期与关键静态资源争抢连接带宽。
    let idleId: number | null = null;
    let timerId: number | null = null;
    const registerSw = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
        // 忽略无痕/受限环境下的 Service Worker 注册失败
      });
    };
    const scheduleRegister = () => {
      if (typeof window.requestIdleCallback === "function") {
        idleId = window.requestIdleCallback(registerSw, { timeout: 2500 });
        return;
      }
      timerId = window.setTimeout(registerSw, 1500);
    };

    if (document.readyState === "complete") {
      scheduleRegister();
    } else {
      window.addEventListener("load", scheduleRegister, { once: true });
    }

    return () => {
      window.removeEventListener("load", scheduleRegister);
      if (idleId !== null && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      }
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
    };
  }, []);

  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      {/* 尊重系统「减弱动态效果」偏好：位移/缩放动画直接呈现，保留透明度变化 */}
      <MotionConfig reducedMotion="user">
        <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
      </MotionConfig>
      {/* Q1：全站 toast 挂载点。Toaster 依赖 useTheme，必须在 NextThemesProvider 内层 */}
      <Toaster richColors position="top-center" />
    </NextThemesProvider>
  );
}
