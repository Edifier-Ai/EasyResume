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
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // 忽略无痕/受限环境下的 Service Worker 注册失败
    });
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
