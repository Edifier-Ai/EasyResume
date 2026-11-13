"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { BAIDU_SCRIPT_URL, canLoadBaidu } from "@/lib/analyticsPolicy";

declare global {
  interface Window {
    _hmt?: { push: (command: [string, ...unknown[]]) => unknown };
  }
}

/** Mounted only in the public root. Crossing into the app unloads this document. */
export function PublicAnalytics() {
  const pathname = usePathname();
  const previousPath = useRef<string | null>(null);

  useEffect(() => {
    if (!canLoadBaidu({
      production: process.env.NODE_ENV === "production",
      origin: window.location.origin,
      pathname,
      search: window.location.search,
      hash: window.location.hash,
      automated: navigator.webdriver,
      doNotTrack: navigator.doNotTrack,
    }) || previousPath.current === pathname) return;

    previousPath.current = pathname;
    if (!window._hmt) {
      window._hmt = [] as Array<[string, ...unknown[]]>;
      window._hmt.push(["_setAutoPageview", false]);
      window._hmt.push(["_setAutoEventTracking", false]);
      const script = document.createElement("script");
      script.id = "baidu-analytics";
      script.src = BAIDU_SCRIPT_URL;
      script.async = true;
      script.referrerPolicy = "strict-origin-when-cross-origin";
      document.head.appendChild(script);
    }
    // Never send query strings, fragments, resume ids or share capabilities.
    window._hmt.push(["_trackPageview", pathname]);
  }, [pathname]);

  return <span hidden data-analytics-policy="public-production-only" />;
}
