import { afterEach, describe, expect, it, vi } from "vitest";
import {
  canCountPublicVisit,
  canLoadBaidu,
  canLoadPostHog,
  evaluateWorkspaceEventPolicy,
  resolveAnalyticsSite,
  sanitizePostHogPathname,
} from "./analyticsPolicy";
import { classifyAcquisitionSource } from "./acquisitionSource";
import {
  WORKSPACE_EVENT_CATALOG,
  WORKSPACE_EVENTS,
  readWorkspaceAnalyticsEnabled,
  trackEditorExportedSessionOnce,
  trackEditorFirstEditOnce,
  trackEditorOpenedOnce,
  trackEditorSavedOnce,
  trackEditorStayMilestoneOnce,
  trackReturningDayActive,
  trackWorkspaceEvent,
} from "./workspaceEvents";
import {
  MAX_AI_REQUEST_RECORDS,
  clearAiRequests,
  formatAuditModeLabel,
  listAiRequests,
} from "./privacy";

const publicVisit = {
  production: true,
  origin: "https://resume.esaylab.com",
  pathname: "/guides/one-page-resume",
  search: "",
  hash: "",
  automated: false,
  doNotTrack: null,
};

describe("analytics privacy boundary", () => {
  it("counts human visits on the exact production origin including UTM params and section anchors", () => {
    expect(canLoadBaidu(publicVisit)).toBe(true);
    expect(canCountPublicVisit({ ...publicVisit, search: "?utm_source=baidu&utm_medium=cpc" })).toBe(true);
    expect(canLoadBaidu({ ...publicVisit, search: "?utm_source=baidu&utm_medium=cpc" })).toBe(true);
    expect(canCountPublicVisit({ ...publicVisit, hash: "#features" })).toBe(true);
    expect(canLoadBaidu({ ...publicVisit, hash: "#features" })).toBe(true);

    for (const patch of [
      { production: false },
      { origin: "http://127.0.0.1:3000" },
      { origin: "https://esaylab.com" },
      { origin: "https://preview.resume.esaylab.com" },
      { automated: true },
      { doNotTrack: "1" },
      { doNotTrack: "yes" },
      { search: "?audit=1" },
      { search: "?utm_source=baidu&audit=1" },
      { search: "?apiKey=secret" },
      { search: "?token=abc" },
    ]) {
      expect(canCountPublicVisit({ ...publicVisit, ...patch })).toBe(false);
      expect(canLoadBaidu({ ...publicVisit, ...patch })).toBe(false);
    }
  });

  it("never loads third-party analytics on local-data and share routes", () => {
    for (const pathname of [
      "/dashboard",
      "/editor/private-id",
      "/settings",
      "/r/private-code",
      "/privacy",
      "/privacy/",
    ]) {
      expect(canLoadBaidu({ ...publicVisit, pathname })).toBe(false);
    }
    expect(canCountPublicVisit({ ...publicVisit, pathname: "/privacy" })).toBe(true);
    expect(canCountPublicVisit({ ...publicVisit, pathname: "/editor/private-id" })).toBe(false);
  });

  it("counts first-party visits on en.esaylab.com without ever loading Baidu Tongji", () => {
    const enVisit = {
      ...publicVisit,
      origin: "https://en.esaylab.com",
      pathname: "/tools/ats-pdf-checker",
    };
    expect(canCountPublicVisit(enVisit)).toBe(true);
    expect(canLoadBaidu(enVisit)).toBe(false);
    expect(canCountPublicVisit({ ...enVisit, pathname: "/examples/software-engineer" })).toBe(true);
    expect(canLoadBaidu({ ...enVisit, pathname: "/" })).toBe(false);
  });

  it("evaluates workspace anonymous counter policy with user opt-out, DNT, webdriver and audit query", () => {
    expect(
      evaluateWorkspaceEventPolicy({
        analyticsEnabled: true,
        automated: false,
        doNotTrack: null,
        search: "",
      })
    ).toEqual({ allowed: true });

    expect(
      evaluateWorkspaceEventPolicy({
        analyticsEnabled: false,
        automated: false,
        doNotTrack: null,
        search: "",
      })
    ).toEqual({ allowed: false, reason: "disabled_by_user" });

    expect(
      evaluateWorkspaceEventPolicy({
        analyticsEnabled: true,
        automated: false,
        doNotTrack: "1",
        search: "",
      })
    ).toEqual({ allowed: false, reason: "do_not_track" });

    expect(
      evaluateWorkspaceEventPolicy({
        analyticsEnabled: true,
        automated: true,
        doNotTrack: null,
        search: "",
      })
    ).toEqual({ allowed: false, reason: "automated" });

    expect(
      evaluateWorkspaceEventPolicy({
        analyticsEnabled: true,
        automated: false,
        doNotTrack: null,
        search: "?audit=1",
      })
    ).toEqual({ allowed: false, reason: "audit_or_sensitive_query" });
  });

  it("enforces PostHog production origin, opt-out, DNT, and sanitizes private dynamic paths", () => {
    const base = {
      production: true,
      origin: "https://resume.esaylab.com",
      search: "",
      automated: false,
      doNotTrack: null,
      analyticsEnabled: true,
    };
    expect(canLoadPostHog(base)).toBe(true);
    expect(canLoadPostHog({ ...base, origin: "https://en.esaylab.com" })).toBe(true);
    expect(resolveAnalyticsSite("https://resume.esaylab.com")).toBe("zh");
    expect(resolveAnalyticsSite("https://en.esaylab.com")).toBe("en");

    for (const patch of [
      { production: false },
      { origin: "http://127.0.0.1:3000" },
      { analyticsEnabled: false },
      { automated: true },
      { doNotTrack: "1" },
      { search: "?audit=1" },
      { search: "?token=secret" },
    ]) {
      expect(canLoadPostHog({ ...base, ...patch })).toBe(false);
    }

    expect(sanitizePostHogPathname("/editor/res_123456")).toBe("/editor");
    expect(sanitizePostHogPathname("/editor/res_123456/")).toBe("/editor");
    expect(sanitizePostHogPathname("/r/share_secret_code")).toBe("/r/[code]");
    expect(sanitizePostHogPathname("/guides/one-page-resume/")).toBe("/guides/one-page-resume");
    expect(sanitizePostHogPathname("/")).toBe("/");
  });
});

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    removeItem: (key: string) => {
      map.delete(key);
    },
    setItem: (key: string, value: string) => {
      map.set(key, String(value));
    },
  };
}

describe("workspace anonymous event tracking and privacy audit trail", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("publishes full Chinese catalog for all allowlisted events", () => {
    expect(WORKSPACE_EVENT_CATALOG).toHaveLength(WORKSPACE_EVENTS.length);
    expect(WORKSPACE_EVENTS.length).toBeGreaterThanOrEqual(26);
    for (const event of WORKSPACE_EVENTS) {
      const entry = WORKSPACE_EVENT_CATALOG.find((item) => item.event === event);
      expect(entry?.label).toBeTruthy();
      expect(entry?.description).toBeTruthy();
    }
  });

  it("classifies search, AI assistant, social and community sources into allowlisted buckets", () => {
    expect(
      classifyAcquisitionSource({
        search: "?utm_source=xhs",
        referrer: "",
        ownHost: "resume.esaylab.com",
      })
    ).toBe("src_xhs");
    expect(
      classifyAcquisitionSource({
        search: "",
        referrer: "https://www.doubao.com/chat/123",
        ownHost: "resume.esaylab.com",
      })
    ).toBe("src_ai_search");
    expect(
      classifyAcquisitionSource({
        search: "",
        referrer: "https://cn.bing.com/search?q=免费简历",
        ownHost: "resume.esaylab.com",
      })
    ).toBe("src_bing");
    expect(
      classifyAcquisitionSource({
        search: "",
        referrer: "https://resume.esaylab.com/r/abc123456789",
        ownHost: "resume.esaylab.com",
      })
    ).toBe("src_community");
    expect(
      classifyAcquisitionSource({
        search: "",
        referrer: "https://resume.esaylab.com/guides",
        ownHost: "resume.esaylab.com",
      })
    ).toBeNull();
  });

  it("respects analyticsEnabled toggle, DNT, webdriver, sends only {event}, and records every send/skip in privacy.ts (capped at 20)", async () => {
    const storage = createMemoryStorage();
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));

    vi.stubGlobal("localStorage", storage);
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("window", {
      localStorage: storage,
      navigator: { webdriver: false, doNotTrack: null },
      location: { search: "" },
    });

    clearAiRequests();
    expect(readWorkspaceAnalyticsEnabled()).toBe(true);

    // 1) Normal send -> POST /api/events with strictly {"event":"export_pdf"}
    const sent = await trackWorkspaceEvent("export_pdf");
    expect(sent.sent).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = (fetchMock.mock.calls as unknown as Array<[string, RequestInit]>)[0];
    expect(url).toBe("/api/events");
    expect(init.body).toBe(JSON.stringify({ event: "export_pdf" }));

    // 2) User opts out -> skipped, NO network call, logged in privacy inspector
    storage.setItem(
      "easy-resume-settings",
      JSON.stringify({ state: { analyticsEnabled: false }, version: 5 })
    );
    expect(readWorkspaceAnalyticsEnabled()).toBe(false);
    const skipped = await trackWorkspaceEvent("resume_created");
    expect(skipped).toEqual({ sent: false, reason: "disabled_by_user" });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const audit = listAiRequests();
    expect(audit).toHaveLength(2);
    expect(audit[0].mode).toBe("analytics");
    expect(audit[0].skipped).toBe(true);
    expect(formatAuditModeLabel(audit[0])).toBe("匿名统计（已跳过）");
    expect(formatAuditModeLabel(audit[1])).toBe("匿名次数统计");

    // 3) Returning day active fires only on a subsequent calendar day
    storage.setItem(
      "easy-resume-settings",
      JSON.stringify({ state: { analyticsEnabled: true }, version: 5 })
    );
    const day1 = await trackReturningDayActive(new Date("2026-12-12T08:00:00.000Z"));
    expect(day1.sent).toBe(false);
    const sameDay = await trackReturningDayActive(new Date("2026-12-12T20:00:00.000Z"));
    expect(sameDay.sent).toBe(false);
    const nextDay = await trackReturningDayActive(new Date("2026-12-13T09:00:00.000Z"));
    expect(nextDay.sent).toBe(true);

    // 4) Privacy inspector caps stored records at MAX_AI_REQUEST_RECORDS (20)
    for (let i = 0; i < 25; i += 1) {
      await trackWorkspaceEvent("checkup_viewed");
    }
    expect(listAiRequests()).toHaveLength(MAX_AI_REQUEST_RECORDS);
  });

  it("deduplicates editor funnel and stay milestone events per browser session", async () => {
    const local = createMemoryStorage();
    const session = createMemoryStorage();
    const sentEvents: string[] = [];
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const parsed = JSON.parse(String(init?.body ?? "{}")) as { event?: string };
      if (parsed.event) sentEvents.push(parsed.event);
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });

    vi.stubGlobal("localStorage", local);
    vi.stubGlobal("sessionStorage", session);
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("window", {
      localStorage: local,
      sessionStorage: session,
      navigator: { webdriver: false, doNotTrack: null },
      location: { search: "", origin: "http://127.0.0.1:3000", pathname: "/editor/demo" },
    });

    await trackEditorOpenedOnce();
    await trackEditorOpenedOnce();
    await trackEditorFirstEditOnce();
    await trackEditorFirstEditOnce();
    await trackEditorSavedOnce();
    await trackEditorSavedOnce();
    await trackEditorStayMilestoneOnce("1m");
    await trackEditorStayMilestoneOnce("1m");
    await trackEditorStayMilestoneOnce("5m");
    await trackEditorStayMilestoneOnce("15m");
    await trackEditorExportedSessionOnce();
    await trackEditorExportedSessionOnce();

    expect(sentEvents).toEqual([
      "editor_opened",
      "editor_first_edit",
      "editor_saved",
      "editor_stay_1m",
      "editor_stay_5m",
      "editor_stay_15m",
      "editor_exported_session",
    ]);
  });
});
