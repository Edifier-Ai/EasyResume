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
});
