"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { publicPageViewKey } from "@/lib/publicPageViews";

/**
 * First-party, content-free page count. It never reads cookies, storage,
 * referrers, query parameters or resume state. Private product routes are not
 * part of the allowlist in publicPageViewKey().
 */
export function PublicPageViewBeacon() {
  const pathname = usePathname();

  useEffect(() => {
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
  }, [pathname]);

  return null;
}
