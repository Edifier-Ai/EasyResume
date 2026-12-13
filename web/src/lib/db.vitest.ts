import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createResume } from "./schema";
import type { ScreeningReport } from "./types";

type DbModule = typeof import("./db");

async function loadDb(indexedDb: IDBFactory | undefined): Promise<DbModule> {
  vi.resetModules();
  vi.stubGlobal("indexedDB", indexedDb);
  return import("./db");
}

function report(id: string, resumeId: string, minute = 0): ScreeningReport {
  return {
    id,
    resumeId,
    resumeVersionHash: "hash",
    results: [],
    createdAt: new Date(Date.UTC(2026, 0, 1, 0, minute)).toISOString(),
  };
}

async function putRaw(key: string, value: unknown): Promise<void> {
  const { createStore, set } = await import("idb-keyval");
  await set(key, value, createStore("easy-resume", "kv"));
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("local database lifecycle", () => {
  it("falls back to a usable in-memory store when IndexedDB is absent", async () => {
    const db = await loadDb(undefined);
    expect(db.getStorageMode()).toBe("ephemeral");
    const resume = createResume();
    resume.id = "ephemeral-resume";

    await db.saveResume(resume);

    expect((await db.getResume(resume.id))?.id).toBe(resume.id);
  });

  it("latches to ephemeral mode and notifies subscribers when open is rejected", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.resetModules();
    vi.stubGlobal("indexedDB", {
      open() {
        throw new DOMException("storage blocked", "SecurityError");
      },
    });
    const db = await import("./db");
    const observed: string[] = [];
    const unsubscribe = db.subscribeStorageMode(() => observed.push(db.getStorageMode()));
    const resume = createResume();
    resume.id = "blocked-resume";

    expect(db.getStorageMode()).toBe("persistent");
    await db.saveResume(resume);

    expect(db.getStorageMode()).toBe("ephemeral");
    expect(observed).toEqual(["ephemeral"]);
    expect((await db.getResume(resume.id))?.id).toBe(resume.id);
    unsubscribe();
  });

  it("does not claim a persistent privacy wipe succeeded when IndexedDB is blocked", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.resetModules();
    vi.stubGlobal("indexedDB", {
      open() {
        throw new DOMException("storage blocked", "SecurityError");
      },
    });
    const db = await import("./db");

    await expect(db.clearLocalDatabase()).rejects.toMatchObject({ kind: "unavailable" });
    expect(db.getStorageMode()).toBe("ephemeral");
  });

  it("persists records with a working IndexedDB implementation", async () => {
    const db = await loadDb(new IDBFactory());
    const resume = createResume();
    resume.id = "persistent-resume";

    await db.saveResume(resume);

    expect(db.getStorageMode()).toBe("persistent");
    expect((await db.getResume(resume.id))?.id).toBe(resume.id);
  });

  it("also falls back when opening succeeds but creating a transaction is blocked", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const factory = new IDBFactory();
    const originalOpen = factory.open.bind(factory);
    factory.open = ((name: string, version?: number) => {
      const request = version === undefined ? originalOpen(name) : originalOpen(name, version);
      request.addEventListener(
        "success",
        () => {
          Object.defineProperty(request.result, "transaction", {
            configurable: true,
            value() {
              throw new DOMException("transactions blocked", "InvalidStateError");
            },
          });
        },
        { once: true }
      );
      return request;
    }) as IDBFactory["open"];
    const db = await loadDb(factory);
    const resume = createResume();
    resume.id = "transaction-blocked";

    await db.saveResume(resume);

    expect(db.getStorageMode()).toBe("ephemeral");
    expect((await db.getResume(resume.id))?.id).toBe(resume.id);
  });

  it("surfaces QuotaExceededError instead of silently falling back to ephemeral mode", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const factory = new IDBFactory();
    const originalOpen = factory.open.bind(factory);
    factory.open = ((name: string, version?: number) => {
      const request = version === undefined ? originalOpen(name) : originalOpen(name, version);
      request.addEventListener(
        "success",
        () => {
          Object.defineProperty(request.result, "transaction", {
            configurable: true,
            value() {
              throw new DOMException("disk full", "QuotaExceededError");
            },
          });
        },
        { once: true }
      );
      return request;
    }) as IDBFactory["open"];
    const db = await loadDb(factory);
    const resume = createResume();
    resume.id = "quota-exceeded-resume";

    await expect(db.saveResume(resume)).rejects.toMatchObject({ kind: "quota" });
    expect(db.getStorageMode()).toBe("persistent");
  });

  it("does not mutate resume.meta.updatedAt in place and detects version conflicts", async () => {
    const db = await loadDb(new IDBFactory());
    const resume = createResume();
    resume.id = "versioned-resume";
    const originalUpdatedAt = "2020-01-01T00:00:00.000Z";
    resume.meta.updatedAt = originalUpdatedAt;
    resume.meta.version = 2;

    await db.saveResume(resume);
    expect(resume.meta.updatedAt).toBe(originalUpdatedAt);

    const stale = { ...resume, meta: { ...resume.meta, version: 2 } };
    await expect(
      db.saveResume(stale, { expectedStoredVersion: 1 })
    ).rejects.toMatchObject({ kind: "conflict", remoteVersion: 2 });

    await db.saveResume(stale, { expectedStoredVersion: 1, force: true });
    expect((await db.getResume(resume.id))?.meta.version).toBe(2);
  });

  it("serializes concurrent report index updates without losing either report", async () => {
    const db = await loadDb(new IDBFactory());

    const committed = await Promise.all([
      db.saveReport(report("report-a", "same-resume", 1)),
      db.saveReport(report("report-b", "same-resume", 2)),
    ]);

    expect(committed).toEqual([true, true]);
    expect((await db.listReportsForResume("same-resume")).map((item) => item.id)).toEqual([
      "report-b",
      "report-a",
    ]);
  });

  it("does not write a report or index when the commit guard is false", async () => {
    const db = await loadDb(new IDBFactory());

    const committed = await db.saveReport(report("cancelled", "resume-1"), () => false);

    expect(committed).toBe(false);
    expect(await db.getReport("cancelled")).toBeUndefined();
    expect(await db.countLocalDatabaseRecords()).toBe(0);
    expect(await db.listReportsForResume("resume-1")).toEqual([]);
    expect(await db.countLocalDatabaseRecords()).toBe(1); // lazily built empty index
  });

  it("deletes a resume together with indexed and orphaned local records", async () => {
    const db = await loadDb(new IDBFactory());
    const resume = createResume();
    resume.id = "cascade-resume";
    const indexedReport = report("report-1", resume.id);
    const orphanReport = report("report-orphan", resume.id, 1);

    await db.saveResume(resume);
    await db.saveReport(indexedReport);
    await putRaw("report:" + orphanReport.id, orphanReport);
    await db.saveCheckupSnapshot(resume.id, {
      total: 88,
      computedAt: Date.now(),
      contentHash: "hash",
    });
    await db.saveLocalShare({
      code: "public-code",
      resumeId: resume.id,
      reportKey: indexedReport.id,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    });

    const deleted = await db.deleteResumeLocalBundle(resume.id);

    expect(deleted).toEqual({ reportCount: 2, shareCount: 1 });
    expect(await db.getResume(resume.id)).toBeUndefined();
    expect(await db.getCheckupSnapshot(resume.id)).toBeUndefined();
    expect(await db.getReport(orphanReport.id)).toBeUndefined();
    expect(await db.countLocalDatabaseRecords()).toBe(0);
    expect(await db.listReportsForResume(resume.id)).toEqual([]);
    expect(await db.getLocalShares()).toEqual([]);
    expect(await db.countLocalDatabaseRecords()).toBe(1); // rebuilt empty index
  });

  it("caps each resume report index and removes dropped reports", async () => {
    const db = await loadDb(new IDBFactory());
    const resumeId = "bounded-history";
    for (let index = 0; index < 51; index += 1) {
      await db.saveReport(report(`report-${index}`, resumeId, index));
    }

    const reports = await db.listReportsForResume(resumeId);

    expect(reports).toHaveLength(50);
    expect(reports.some((item) => item.id === "report-0")).toBe(false);
    expect(await db.countLocalDatabaseRecords()).toBe(51);
  });

  it("restores resumes and reports atomically while excluding secrets and shares", async () => {
    const db = await loadDb(new IDBFactory());
    const resume = createResume();
    resume.id = "restored";
    resume.basics.githubKey = "must-not-cross-backup-boundary";

    const result = await db.restoreLocalBackup({
      resumes: [resume, {} as typeof resume],
      reports: [],
      shares: [
        {
          code: "legacy-share",
          resumeId: resume.id,
          reportKey: "report-1",
          createdAt: "2026-01-01T00:00:00.000Z",
          expiresAt: "2026-02-01T00:00:00.000Z",
        },
      ],
    });

    expect(result).toEqual({ resumes: 1, reports: 0, shares: 0, skipped: 2 });
    expect((await db.getResume(resume.id))?.basics.githubKey).toBe("");
    expect(await db.getLocalShares()).toEqual([]);
  });

  it("persists bounded undo history (last 20 steps) and cleans it up with deleteResumeLocalBundle", async () => {
    const db = await loadDb(new IDBFactory());
    const base = createResume();
    base.id = "undo-resume";
    const past = Array.from({ length: 25 }, (_, index) => {
      const snap = createResume();
      snap.id = base.id;
      snap.basics.name = `版本-${index}`;
      return snap;
    });
    const future = [createResume()];
    future[0].id = base.id;
    future[0].basics.name = "重做版本";

    const ok = await db.saveUndoHistory(base.id, past, future);
    expect(ok).toBe(true);

    const loaded = await db.getUndoHistory(base.id);
    expect(loaded).toBeDefined();
    expect(loaded!.past).toHaveLength(db.PERSISTED_UNDO_LIMIT);
    expect(loaded!.past[0].basics.name).toBe("版本-5");
    expect(loaded!.past[19].basics.name).toBe("版本-24");
    expect(loaded!.future).toHaveLength(1);

    await db.saveResume(base);
    await db.deleteResumeLocalBundle(base.id);
    expect(await db.getUndoHistory(base.id)).toBeUndefined();
  });

  it("records checkup score trends up to 30 snapshots per resume and deduplicates unchanged hashes", async () => {
    const db = await loadDb(new IDBFactory());
    const resumeId = "trend-resume";

    for (let i = 0; i < 35; i += 1) {
      await db.saveCheckupSnapshot(resumeId, {
        total: 60 + (i % 40),
        dims: { ats: 95 + (i % 6) },
        computedAt: 1_700_000_000_000 + i * 1000,
        contentHash: `hash-${i}`,
        methodologyVersion: "2.0",
      });
    }
    // 连续相同内容与分数不应重复追加
    await db.saveCheckupSnapshot(resumeId, {
      total: 60 + (34 % 40),
      dims: { ats: 95 + (34 % 6) },
      computedAt: 1_700_000_099_000,
      contentHash: "hash-34",
      methodologyVersion: "2.0",
    });

    const trend = await db.getCheckupTrend(resumeId);
    expect(trend).toHaveLength(db.CHECKUP_TREND_LIMIT);
    expect(trend[0].contentHash).toBe("hash-5");
    expect(trend[29].contentHash).toBe("hash-34");
    expect(trend[29].timestamp).toBe(1_700_000_099_000);
  });

  it("persists shared JD text without clobbering coach session fields", async () => {
    const db = await loadDb(new IDBFactory());
    const resumeId = "jd-session-resume";

    await db.saveCoachSession({
      resumeId,
      updatedAt: new Date().toISOString(),
      messages: [{ role: "user", content: "请帮我优化项目经历" }],
    });
    await db.saveResumeJdText(resumeId, "岗位职责：负责前端架构与性能优化，熟悉 TypeScript。");
    expect(await db.getResumeJdText(resumeId)).toContain("TypeScript");

    // 模拟旧组件未传 jdText 时保存会话，不应清空已存 JD
    await db.saveCoachSession({
      resumeId,
      updatedAt: new Date().toISOString(),
      messages: [
        { role: "user", content: "请帮我优化项目经历" },
        { role: "assistant", content: "先补充业务规模。" },
      ],
    });
    const session = await db.getCoachSession(resumeId);
    expect(session?.messages).toHaveLength(2);
    expect(session?.jdText).toContain("TypeScript");
  });

  it("forks a resume for a JD, exposes fork metadata in summaries, and computes structured diffs", async () => {
    const db = await loadDb(new IDBFactory());
    const base = createResume("classic");
    base.id = "base-resume";
    base.meta.title = "主简历";
    base.basics.name = "林测试";
    base.basics.label = "前端工程师";
    base.sections[0].items[0].heading = "原公司";
    base.sections[0].items[0].text = "<p>负责前端页面开发。</p>";
    await db.saveResume(base);

    const forked = await db.forkResumeForJd(base.id, {
      targetCompany: "某科技公司",
      targetRole: "资深前端工程师",
      targetJdText: "要求熟练掌握 React、TypeScript 与前端工程性能优化。",
      language: "zh",
    });

    expect(forked.id).not.toBe(base.id);
    expect(forked.parentId).toBe(base.id);
    expect(forked.targetCompany).toBe("某科技公司");
    expect(forked.targetRole).toBe("资深前端工程师");
    expect(forked.language).toBe("zh");
    expect(await db.getResumeJdText(forked.id)).toContain("React");

    const summaries = await db.listResumeSummaries();
    const forkSummary = summaries.find((s) => s.id === forked.id);
    expect(forkSummary?.parentId).toBe(base.id);
    expect(forkSummary?.targetRole).toBe("资深前端工程师");

    // 修改派生版本正文并对比结构化差异
    forked.basics.label = "资深前端工程师";
    forked.sections[0].items[0].text = "<p>主导核心交易页性能优化，首屏从 2.8s 降至 1.0s。</p>";
    const diff = db.diffResumes(base, forked);
    expect(diff.hasChanges).toBe(true);
    expect(diff.summary.basicsChanged).toBeGreaterThanOrEqual(1);
    expect(diff.summary.itemsModified).toBe(1);
    expect(diff.sectionChanges[0].items[0].fields.some((f) => f.field === "text")).toBe(true);
  });

  it("supports full IndexedDB CRUD and filtering for local ApplicationRecord tracker", async () => {
    const db = await loadDb(new IDBFactory());

    const created = await db.createApplication({
      company: "示例科技",
      role: "前端开发工程师",
      resumeId: "res-1",
      resumeTitle: "前端简历",
      jdText: "熟悉 React / TypeScript",
      status: "applied",
      notes: "已内推",
      salaryRange: "25k-35k",
      link: "https://example.com/jobs/1",
    });

    expect(created.id).toBeTruthy();
    expect(created.status).toBe("applied");
    expect((await db.getApplication(created.id))?.company).toBe("示例科技");

    const second = await db.createApplication({
      company: "另一家公司",
      role: "全栈工程师",
      resumeId: "res-2",
      resumeTitle: "全栈简历",
      status: "saved",
    });

    const updated = await db.updateApplication(created.id, {
      status: "interview",
      notes: "约一面",
    });
    expect(updated?.status).toBe("interview");
    expect(updated?.notes).toBe("约一面");

    expect(await db.listApplications({ status: "interview" })).toHaveLength(1);
    expect(await db.listApplications({ resumeId: "res-2" })).toHaveLength(1);
    expect(await db.listApplications()).toHaveLength(2);

    await db.deleteApplication(second.id);
    expect(await db.getApplication(second.id)).toBeUndefined();
    expect(await db.listApplications()).toHaveLength(1);
  });

  it("hydrates persisted undo stack and shared JD text in useEditor and persists settings flags", async () => {
    const db = await loadDb(new IDBFactory());
    const { useEditor } = await import("./store");
    const { useSettings } = await import("./settings");

    // settings.ts 新增持久化项：analyticsEnabled 默认 true，dismissedBanners 去重
    useSettings.setState({ analyticsEnabled: true, dismissedBanners: [] });
    expect(useSettings.getState().analyticsEnabled).toBe(true);
    useSettings.getState().setAnalyticsEnabled(false);
    expect(useSettings.getState().analyticsEnabled).toBe(false);
    useSettings.getState().dismissBanner("sample-tip");
    useSettings.getState().dismissBanner("sample-tip");
    expect(useSettings.getState().dismissedBanners).toEqual(["sample-tip"]);
    useSettings.getState().resetDismissedBanners();
    expect(useSettings.getState().dismissedBanners).toEqual([]);

    // store.ts：保存简历、撤销历史与共享 JD，重新 loadResume 后不丢失
    const initial = createResume("classic");
    initial.id = "store-sync-resume";
    initial.basics.name = "初始姓名";
    const prior = createResume("classic");
    prior.id = initial.id;
    prior.basics.name = "上一步姓名";
    await db.saveResume(initial);
    await db.saveUndoHistory(initial.id, [prior], []);
    await db.saveResumeJdText(initial.id, "共享 JD：精通 React 与 TypeScript 性能优化。");

    const loaded = await useEditor.getState().loadResume(initial.id);
    expect(loaded?.id).toBe(initial.id);
    expect(useEditor.getState().canUndo()).toBe(true);
    expect(useEditor.getState().activeJdText).toContain("React");

    const forked = await useEditor.getState().forkCurrentForJd({
      targetCompany: "某公司",
      targetRole: "前端架构师",
      switchToFork: true,
    });
    expect(forked).not.toBeNull();
    expect(forked!.parentId).toBe(initial.id);
    expect(useEditor.getState().resume?.id).toBe(forked!.id);
    expect(useEditor.getState().activeJdText).toContain("React");
  });
});
