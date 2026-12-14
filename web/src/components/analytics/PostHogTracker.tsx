"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { capturePostHogPageview, syncPostHogOptOut } from "@/lib/posthogClient";
import { useSettings } from "@/lib/settings";

/**
 * 全站 PostHog 页面追踪器（中文公开页、英文站、工作台共用）。
 * 仅上报脱敏路径与归类来源，受用户统计开关和 DNT 控制。
 */
export function PostHogTracker() {
  const pathname = usePathname();
  const analyticsEnabled = useSettings((s) => s.analyticsEnabled);
  const lastTrackedKey = useRef<string | null>(null);

  useEffect(() => {
    syncPostHogOptOut(analyticsEnabled);
  }, [analyticsEnabled]);

  useEffect(() => {
    if (!analyticsEnabled || !pathname) {
      lastTrackedKey.current = null;
      return;
    }
    if (lastTrackedKey.current === pathname) return;
    lastTrackedKey.current = pathname;
    void capturePostHogPageview(pathname);
  }, [pathname, analyticsEnabled]);

  return null;
}
