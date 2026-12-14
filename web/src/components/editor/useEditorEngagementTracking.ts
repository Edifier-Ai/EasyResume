"use client";

import { useEffect, useRef } from "react";
import {
  trackEditorEngagementSeconds,
  trackEditorOpenedOnce,
  trackEditorStayMilestoneOnce,
} from "@/lib/workspaceEvents";

const MAX_TICK_DELTA_MS = 5_000;
const MIN_REPORT_DELTA_SECONDS = 5;

/**
 * 追踪简历编辑器进入与前台可见有效停留时长：
 * - 仅在 document.visibilityState === "visible" 时累计，避免切后台或设备休眠虚增时长；
 * - 跨过 1m / 5m / 15m 时触发单会话去重里程碑事件；
 * - 页面切后台、关闭或组件卸载时向 PostHog 上报可见停留秒数。
 */
export function useEditorEngagementTracking(activeKey: string | null): void {
  const visibleMsRef = useRef(0);
  const reportedSecondsRef = useRef(0);
  const lastTickAtRef = useRef(0);

  useEffect(() => {
    if (!activeKey || typeof window === "undefined") return;

    void trackEditorOpenedOnce();

    visibleMsRef.current = 0;
    reportedSecondsRef.current = 0;
    lastTickAtRef.current = Date.now();

    const flushVisibleTime = () => {
      const now = Date.now();
      const delta = now - lastTickAtRef.current;
      lastTickAtRef.current = now;
      if (document.visibilityState === "visible" && delta > 0 && delta <= MAX_TICK_DELTA_MS) {
        visibleMsRef.current += delta;
      }

      const totalSeconds = Math.floor(visibleMsRef.current / 1000);
      if (totalSeconds >= 60) void trackEditorStayMilestoneOnce("1m");
      if (totalSeconds >= 300) void trackEditorStayMilestoneOnce("5m");
      if (totalSeconds >= 900) void trackEditorStayMilestoneOnce("15m");
    };

    const reportEngagement = () => {
      flushVisibleTime();
      const totalSeconds = Math.floor(visibleMsRef.current / 1000);
      const segmentSeconds = totalSeconds - reportedSecondsRef.current;
      if (totalSeconds < MIN_REPORT_DELTA_SECONDS || segmentSeconds < MIN_REPORT_DELTA_SECONDS) {
        return;
      }
      reportedSecondsRef.current = totalSeconds;
      void trackEditorEngagementSeconds(totalSeconds, segmentSeconds);
    };

    const timer = window.setInterval(flushVisibleTime, 1000);

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        reportEngagement();
      } else {
        lastTickAtRef.current = Date.now();
      }
    };

    const onPageHide = () => {
      reportEngagement();
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
      reportEngagement();
    };
  }, [activeKey]);
}
