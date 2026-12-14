import type { PostHog } from "posthog-js";
import { classifyAcquisitionSource } from "./acquisitionSource";
import {
  POSTHOG_API_HOST,
  POSTHOG_PROJECT_KEY,
  POSTHOG_UI_HOST,
  canLoadPostHog,
  resolveAnalyticsSite,
  sanitizePostHogPathname,
} from "./analyticsPolicy";

export type PostHogPropertyValue = string | number | boolean;
export type PostHogProperties = Record<string, PostHogPropertyValue>;

const SETTINGS_STORAGE_KEY = "easy-resume-settings";

let clientPromise: Promise<PostHog | null> | null = null;
let clientInstance: PostHog | null = null;
let initialized = false;

function readAnalyticsEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return true;
    const parsed = JSON.parse(raw) as {
      state?: { analyticsEnabled?: unknown };
      analyticsEnabled?: unknown;
    };
    const value =
      parsed && typeof parsed === "object" && parsed.state && typeof parsed.state === "object"
        ? parsed.state.analyticsEnabled
        : parsed?.analyticsEnabled;
    return value === false ? false : true;
  } catch {
    return true;
  }
}

function readBrowserDnt(): string | null {
  if (typeof window === "undefined") return null;
  const nav = window.navigator as Navigator & {
    msDoNotTrack?: string;
    globalPrivacyControl?: boolean;
  };
  if (nav.globalPrivacyControl === true) return "1";
  const winDnt = (window as Window & { doNotTrack?: string }).doNotTrack;
  return nav.doNotTrack ?? winDnt ?? nav.msDoNotTrack ?? null;
}

function isPostHogAllowed(analyticsEnabledOverride?: boolean): boolean {
  if (typeof window === "undefined" || !POSTHOG_PROJECT_KEY) return false;
  return canLoadPostHog({
    production: process.env.NODE_ENV === "production",
    origin: window.location?.origin ?? "",
    search: window.location?.search ?? "",
    automated: Boolean(window.navigator?.webdriver),
    doNotTrack: readBrowserDnt(),
    analyticsEnabled: analyticsEnabledOverride ?? readAnalyticsEnabled(),
  });
}

async function ensurePostHog(): Promise<PostHog | null> {
  if (!isPostHogAllowed()) return null;
  if (clientInstance && initialized) return clientInstance;
  if (!clientPromise) {
    clientPromise = import("posthog-js")
      .then((mod) => {
        const instance = mod.default;
        if (!initialized) {
          // 禁用自动捕获、录屏与外部依赖拉取，避免任何简历文本离开浏览器并兼容严格 CSP。
          instance.init(POSTHOG_PROJECT_KEY, {
            api_host: POSTHOG_API_HOST,
            ui_host: POSTHOG_UI_HOST,
            person_profiles: "identified_only",
            persistence: "localStorage",
            autocapture: false,
            capture_pageview: false,
            capture_pageleave: false,
            disable_session_recording: true,
            disable_surveys: true,
            disable_external_dependency_loading: true,
            respect_dnt: true,
            mask_all_text: true,
            mask_all_element_attributes: true,
          });
          initialized = true;
        }
        clientInstance = instance;
        return instance;
      })
      .catch(() => {
        clientPromise = null;
        return null;
      });
  }
  return clientPromise;
}

export function syncPostHogOptOut(analyticsEnabled: boolean): void {
  if (typeof window === "undefined") return;
  if (!analyticsEnabled) {
    if (clientInstance && initialized) {
      try {
        clientInstance.opt_out_capturing();
        clientInstance.reset();
      } catch {
        // 统计控制失败不阻断业务设置操作
      }
    }
    return;
  }
  if (!isPostHogAllowed(true)) return;
  void ensurePostHog().then((instance) => {
    if (!instance) return;
    try {
      instance.opt_in_capturing();
    } catch {
      // ignore
    }
  });
}

export async function capturePostHogPageview(pathname: string): Promise<boolean> {
  const instance = await ensurePostHog();
  if (!instance) return false;
  const origin = window.location?.origin ?? "";
  const safePath = sanitizePostHogPathname(pathname);
  const sourceBucket = classifyAcquisitionSource({
    search: window.location?.search ?? "",
    referrer: typeof document !== "undefined" ? document.referrer : "",
    ownHost: window.location?.hostname ?? "",
  });
  const props: PostHogProperties = {
    $current_url: `${origin}${safePath}`,
    $pathname: safePath,
    $referrer: "",
    $referring_domain: "",
    site: resolveAnalyticsSite(origin),
  };
  if (sourceBucket) {
    props.acquisition_source = sourceBucket;
  }
  try {
    instance.capture("$pageview", props);
    return true;
  } catch {
    return false;
  }
}

export async function capturePostHogEvent(
  event: string,
  properties?: PostHogProperties
): Promise<boolean> {
  const instance = await ensurePostHog();
  if (!instance) return false;
  const origin = window.location?.origin ?? "";
  const safePath = sanitizePostHogPathname(window.location?.pathname ?? "/");
  try {
    instance.capture(event, {
      site: resolveAnalyticsSite(origin),
      pathname: safePath,
      ...properties,
    });
    return true;
  } catch {
    return false;
  }
}
