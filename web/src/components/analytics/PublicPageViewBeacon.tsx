"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { publicPageViewKey } from "@/lib/publicPageViews";
import { canCountPublicVisit } from "@/lib/analyticsPolicy";
import { trackAcquisitionSourceOnce } from "@/lib/workspaceEvents";

/**
 * First-party, content-free page count. It never reads cookies, storage,
 * raw referrers, raw query parameters or resume state. Private product routes
 * are not part of the allowlist in publicPageViewKey().
 */
export function PublicPageViewBeacon() {
  const pathname = usePathname();

  useEffect(() => {
    if (!canCountPublicVisit({
      production: process.env.NODE_ENV === "production",
      origin: window.location.origin,
      pathname,
      search: window.location.search,
      hash: window.location.hash,
      automated: navigator.webdriver,
      doNotTrack: navigator.doNotTrack,
    })) return;
    const key = publicPageViewKey(pathname);
    if (!key) return;

    void fetch(`/api/page-view/${key}`, {
      method: "POST",
      cache: "no-store",
      credentials: "omit",
      keepalive: true,
      mode: "same-origin",
      referrerPolicy: "no-referrer",
    }).catch(() => {
      // Metrics are best-effort and must never interfere with product flows.
    });
    void trackAcquisitionSourceOnce();
  }, [pathname]);

  return null;
}
