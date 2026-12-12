import {
  clear,
  createStore,
  del,
  get,
  getMany,
  keys,
  promisifyRequest,
  set,
  type UseStore,
} from "idb-keyval";
import type {
  CheckupSnapshot,
  LocalShareRecord,
  PersistedCoachSession,
  PersistedFollowupSession,
  Resume,
  ResumeSummary,
  ScreeningReport,
} from "./types";
import { migrateResume, resumeDisplayName } from "./schema";

/**
 * Local First 持久层（IndexedDB）。
 * 简历与首筛报告只存本地，服务端零持久化（除用户主动生成的分享快照）。
 *
 * 容错契约（F8-1），区分四类失败：
 * 1. 「库不可用」——IndexedDB API 缺失，或打开/事务被浏览器策略拒绝时，
 *    当前标签页熔断到内存存储并通知 UI；其他未知存储错误仍包装为
 *    DbError(kind:"unavailable") 交给调用方处理。
 * 2. 「配额已满」——QuotaExceededError 绝不静默熔断到内存模式（避免用户误以为
 *    已保存而刷新丢数据），显式抛出 DbError(kind:"quota") 由编辑器展示错误并引导备份/清理。
 * 3. 「跨标签页版本冲突」——并发写入检测到持久化版本更新时抛出 DbError(kind:"conflict")。
 * 4. 「单条损坏」——某条记录形状不对（非对象、缺字段）。一律隔离 +
 *    console.warn，绝不向上抛：get 返回 undefined，列表跳过该条，
 *    保证一条坏数据不打崩整页/整列表。
 */

export type DbErrorKind = "unavailable" | "quota" | "conflict" | "corrupt";

/** 本地存储错误：kind 区分「库不可用」「配额已满」「版本冲突」与「单条损坏」 */
export class DbError extends Error {
  readonly kind: DbErrorKind;
  readonly cause?: unknown;
  readonly remoteVersion?: number;

  constructor(
    kind: DbErrorKind,
    message: string,
    cause?: unknown,
    remoteVersion?: number
  ) {
    super(message);
    this.name = "DbError";
    this.kind = kind;
    this.cause = cause;
    this.remoteVersion = remoteVersion;
  }
}

/** err 是否为「库不可用」类 DbError（供调用方做错误态分流） */
export function isDbUnavailable(err: unknown): err is DbError {
  return err instanceof DbError && err.kind === "unavailable";
}

/** err 是否为「配额已满」类 DbError */
export function isDbQuotaExceeded(err: unknown): err is DbError {
  return err instanceof DbError && err.kind === "quota";
}

/** err 是否为「跨标签页版本冲突」类 DbError */
export function isDbConflict(err: unknown): err is DbError {
  return err instanceof DbError && err.kind === "conflict";
}

const db: UseStore = createStore("easy-resume", "kv");

const RESUME_PREFIX = "resume:";
const REPORT_PREFIX = "report:";
const REPORT_INDEX_PREFIX = "report-index:";
const SHARE_PREFIX = "share:";
const CHECKUP_PREFIX = "checkup:";
const COACH_PREFIX = "coach:";
const FOLLOWUP_PREFIX = "followup:";

/**
 * 少数受限浏览器（内嵌 WebView、禁用站点存储的隐私窗口）没有可用的
 * IndexedDB。API 可能完全缺失，也可能存在但 open/transaction 被策略拒绝。
 * 首次确认不可用后，本标签页熔断到内存模式，避免每个操作反复触发失败。
 */
const ephemeralStore = new Map<string, unknown>();

export type StorageMode = "persistent" | "ephemeral";

let storageMode: StorageMode =
  typeof indexedDB === "undefined" ? "ephemeral" : "persistent";
const storageModeListeners = new Set<() => void>();

export function getStorageMode(): StorageMode {
  return storageMode;
}

/** useSyncExternalStore-compatible subscription for a runtime storage fallback. */
export function subscribeStorageMode(listener: () => void): () => void {
  storageModeListeners.add(listener);
  return () => storageModeListeners.delete(listener);
}

/**
 * 仅真正的「IndexedDB 不可用/被禁用」错误才允许熔断到内存模式。
 * QuotaExceededError 表示磁盘/浏览器配额写满，必须显式报错，绝不可静默降级到内存！
 */
const INDEXED_DB_UNAVAILABLE_NAMES = new Set([
  "AbortError",
  "InvalidStateError",
  "NotAllowedError",
  "NotReadableError",
  "SecurityError",
  "TimeoutError",
  "UnknownError",
  "VersionError",
]);

function isQuotaError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const name = "name" in error ? String((error as { name?: unknown }).name) : "";
  if (name === "QuotaExceededError") return true;
  if ("cause" in error) return isQuotaError((error as { cause?: unknown }).cause);
  return false;
}

function isIndexedDbUnavailable(error: unknown): boolean {
  if (isQuotaError(error)) return false;
  if (!error || typeof error !== "object" || !("name" in error)) return false;
  return INDEXED_DB_UNAVAILABLE_NAMES.has(String(error.name));
}

function tripEphemeralMode(error: unknown): void {
  if (storageMode === "ephemeral") return;
  storageMode = "ephemeral";
  console.warn("[db] IndexedDB 不可用，已切换到当前标签页内存模式", error);
  for (const listener of storageModeListeners) listener();
}

async function withStorageFallback<T>(
  persistent: () => Promise<T>,
  ephemeral: () => T | Promise<T>
): Promise<T> {
  if (storageMode === "ephemeral") return ephemeral();
  try {
    return await persistent();
  } catch (error) {
    if (!isIndexedDbUnavailable(error)) throw error;
    tripEphemeralMode(error);
    return ephemeral();
  }
}

async function withDestructiveStorage<T>(
  persistent: () => Promise<T>,
  ephemeral: () => T | Promise<T>
): Promise<T> {
  if (storageMode === "ephemeral") return ephemeral();
  try {
    return await persistent();
  } catch (error) {
    if (isIndexedDbUnavailable(error)) tripEphemeralMode(error);
    // Falling back can keep creation/editing usable, but a destructive action
    // must not report success while an inaccessible persistent record survives.
    throw error;
  }
}

function cloneValue<T>(value: T): T {
  if (value === undefined) return value;
  return typeof structuredClone === "function" ? structuredClone(value) : value;
}

async function storageGet<T>(key: string): Promise<T | undefined> {
  return withStorageFallback(
    () => get<T>(key, db),
    () => cloneValue(ephemeralStore.get(key) as T | undefined)
  );
}

async function storageGetMany<T>(recordKeys: string[]): Promise<(T | undefined)[]> {
  return withStorageFallback(
    () => getMany<T>(recordKeys, db),
    () => recordKeys.map((key) => cloneValue(ephemeralStore.get(key) as T | undefined))
  );
}

async function storageSet<T>(key: string, value: T): Promise<void> {
  await withStorageFallback(
    () => set(key, value, db),
    () => {
      ephemeralStore.set(key, cloneValue(value));
    }
  );
}

async function storageDelete(key: string): Promise<void> {
  await withDestructiveStorage(
    () => del(key, db),
    () => {
      ephemeralStore.delete(key);
    }
  );
}

async function storageKeys(): Promise<string[]> {
  return withStorageFallback(
    async () =>
      (await keys<string>(db)).filter((key): key is string => typeof key === "string"),
    () => [...ephemeralStore.keys()]
  );
}

/** 隐私页“一键清除”共用，确保内存降级模式也能真正清空。 */
export async function clearLocalDatabase(): Promise<void> {
  if (storageMode === "ephemeral") {
    ephemeralStore.clear();
    return;
  }
  try {
    await clear(db);
  } catch (error) {
    if (isIndexedDbUnavailable(error)) {
      tripEphemeralMode(error);
      ephemeralStore.clear();
    }
    // A blocked database may still contain records that become visible again
    // after permissions change. Never report a successful privacy wipe unless
    // the persistent transaction actually committed.
    throw unavailable("清空本地数据库", error);
  }
}

export async function countLocalDatabaseRecords(): Promise<number> {
  return (await storageKeys()).length;
}

export async function listLocalDatabaseKeys(): Promise<string[]> {
  return storageKeys();
}

// ---------------------------------------------------------------------------
// 内部工具
// ---------------------------------------------------------------------------

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

function isScreeningReport(raw: unknown): raw is ScreeningReport {
  return (
    isObject(raw) &&
    typeof raw.id === "string" &&
    raw.id !== "" &&
    typeof raw.resumeId === "string" &&
    raw.resumeId !== "" &&
    typeof raw.createdAt === "string" &&
    Array.isArray(raw.results)
  );
}

async function readAllStoreEntries(
  store: IDBObjectStore
): Promise<Array<[string, unknown]>> {
  const [rawKeys, values] = await Promise.all([
    promisifyRequest<IDBValidKey[]>(store.getAllKeys()),
    promisifyRequest<unknown[]>(store.getAll()),
  ]);
  const result: Array<[string, unknown]> = [];
  for (let index = 0; index < rawKeys.length; index += 1) {
    const key = rawKeys[index];
    if (typeof key === "string") result.push([key, values[index]]);
  }
  return result;
}

function reportIdsForResume(
  entries: Array<[string, unknown]>,
  resumeId: string
): string[] {
  return entries
    .filter(
      ([key, value]) =>
        key.startsWith(REPORT_PREFIX) &&
        isScreeningReport(value) &&
        value.resumeId === resumeId
    )
    .map(([, value]) => value as ScreeningReport)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .map((report) => report.id);
}

async function initializeReportIndexIfMissing(
  resumeId: string,
  reportIds: string[]
): Promise<void> {
  const indexKey = REPORT_INDEX_PREFIX + resumeId;
  const initial = reportIds.slice(0, 50);
  await withStorageFallback(
    () =>
      db("readwrite", async (store) => {
        const current = await promisifyRequest<unknown>(store.get(indexKey));
        if (!Array.isArray(current)) store.put(initial, indexKey);
        await promisifyRequest(store.transaction);
      }),
    () => {
      if (!Array.isArray(ephemeralStore.get(indexKey))) {
        ephemeralStore.set(indexKey, initial);
      }
    }
  );
}

/** 「库不可用 / 配额已满」：warn 并包装成 DbError 交给调用方 */
function unavailable(op: string, err: unknown): DbError {
  if (err instanceof DbError) return err;
  if (isQuotaError(err)) {
    console.warn(`[db] ${op}失败（浏览器本地存储空间已满）`, err);
    return new DbError(
      "quota",
      `${op}失败：浏览器本地存储空间已满，请压缩或移除大图、清理旧简历，或先导出 JSON 备份`,
      err
    );
  }
  console.warn(`[db] ${op}失败（本地存储库不可用）`, err);
  return new DbError("unavailable", `${op}失败：本地存储暂不可用`, err);
}

/** 「单条损坏」：warn 后隔离（返回 undefined），不向上抛 */
function corrupt(label: string, key: string, err?: unknown): undefined {
  console.warn(`[db] ${label}数据损坏，已隔离：${key}`, err ?? "");
  return undefined;
}

/** 列表场景逐条读取：任何异常都隔离为该条 undefined */
async function readRecord<T>(key: string, label: string): Promise<T | undefined> {
  try {
    return await storageGet<T>(key);
  } catch (err) {
    return corrupt(label, key, err);
  }
}

// ---------------------------------------------------------------------------
// 简历
// ---------------------------------------------------------------------------

export async function listResumeIds(): Promise<string[]> {
  try {
    const all = await storageKeys();
    return all
      .filter((k) => typeof k === "string" && k.startsWith(RESUME_PREFIX))
      .map((k) => k.slice(RESUME_PREFIX.length));
  } catch (err) {
    throw unavailable("列出简历", err);
  }
}

export async function getResume(id: string): Promise<Resume | undefined> {
  let raw: unknown;
  try {
    raw = await storageGet<unknown>(RESUME_PREFIX + id);
  } catch (err) {
    throw unavailable("读取简历", err);
  }
  if (raw === undefined) return undefined; // 不存在，正常路径
  if (!isObject(raw)) return corrupt("简历", id);
  return raw as unknown as Resume; // 字段缺损失败由 migrateResume 兜底
}

export interface SaveResumeOptions {
  /** 乐观锁基线版本：若持久化中的版本大于此值且未传 force，则拒绝覆盖并抛出 conflict */
  expectedStoredVersion?: number;
  force?: boolean;
}

export async function saveResume(
  resume: Resume,
  options?: SaveResumeOptions
): Promise<void> {
  if (!isObject(resume) || typeof resume.id !== "string" || resume.id === "") {
    throw new DbError("corrupt", "saveResume：简历对象非法（缺少 id）");
  }
  const key = RESUME_PREFIX + resume.id;
  // 不可原地修改调用方（如 Zustand store）持有的对象
  const record: Resume = {
    ...resume,
    meta: {
      ...resume.meta,
      updatedAt: new Date().toISOString(),
    },
  };
  try {
    if (options?.expectedStoredVersion !== undefined && !options.force) {
      const expected = options.expectedStoredVersion;
      await withStorageFallback(
        () =>
          db("readwrite", async (store) => {
            const existing = await promisifyRequest<unknown>(store.get(key));
            const storedVersion =
              isObject(existing) &&
              isObject(existing.meta) &&
              typeof existing.meta.version === "number"
                ? existing.meta.version
                : 0;
            if (storedVersion > expected) {
              throw new DbError(
                "conflict",
                "检测到其他标签页已保存更新版本",
                undefined,
                storedVersion
              );
            }
            store.put(record, key);
            await promisifyRequest(store.transaction);
          }),
        () => {
          const existing = ephemeralStore.get(key);
          const storedVersion =
            isObject(existing) &&
            isObject(existing.meta) &&
            typeof existing.meta.version === "number"
              ? existing.meta.version
              : 0;
          if (storedVersion > expected) {
            throw new DbError(
              "conflict",
              "检测到其他标签页已保存更新版本",
              undefined,
              storedVersion
            );
          }
          ephemeralStore.set(key, cloneValue(record));
        }
      );
      return;
    }
    await storageSet(key, record);
  } catch (err) {
    throw unavailable("保存简历", err);
  }
}

export async function deleteResume(id: string): Promise<void> {
  try {
    await storageDelete(RESUME_PREFIX + id);
  } catch (err) {
    throw unavailable("删除简历", err);
  }
}

export async function listResumeSummaries(): Promise<ResumeSummary[]> {
  const ids = await listResumeIds();
  // 逐条防御：一条坏数据（读取失败/无法迁移）只隔离该条，不打崩整列表
  const summaries = await Promise.all(
    ids.map(async (id): Promise<ResumeSummary | undefined> => {
      try {
        const raw = await readRecord<unknown>(RESUME_PREFIX + id, "简历");
        if (raw === undefined) return undefined; // 已 warn
        if (!isObject(raw)) return corrupt("简历", id);
        const r = migrateResume(raw as unknown as Resume); // 缺 meta/basics 等损坏数据兜底
        return {
          id: r.id || id,
          name: resumeDisplayName(r),
          title: r.meta.title,
          tags: r.meta.tags,
          isSample: r.meta.isSample,
          label: r.basics.label?.trim() || "",
          updatedAt: r.meta.updatedAt,
          templateId: r.meta.templateId,
        };
      } catch (err) {
        return corrupt("简历", id, err);
      }
    })
  );
  return summaries
    .filter((s): s is ResumeSummary => Boolean(s))
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

// ---------------------------------------------------------------------------
// 首筛报告
// ---------------------------------------------------------------------------

export async function listReportIds(): Promise<string[]> {
  try {
    const all = await storageKeys();
    return all
      .filter((k) => typeof k === "string" && k.startsWith(REPORT_PREFIX))
      .map((k) => k.slice(REPORT_PREFIX.length));
  } catch (err) {
    throw unavailable("列出首筛报告", err);
  }
}

export async function getReport(id: string): Promise<ScreeningReport | undefined> {
  let raw: unknown;
  try {
    raw = await storageGet<unknown>(REPORT_PREFIX + id);
  } catch (err) {
    throw unavailable("读取首筛报告", err);
  }
  if (raw === undefined) return undefined;
  if (
    !isObject(raw) ||
    typeof raw.resumeId !== "string" ||
    !Array.isArray(raw.results)
  ) {
    return corrupt("首筛报告", id);
  }
  return raw as unknown as ScreeningReport;
}

/**
 * Save a report and its per-resume index in one readwrite transaction.
 * The optional guard runs after the transaction owns the store and has read the
 * current index, immediately before writes are issued. That is the commit
 * linearization point used by the screening run/cancel state machine.
 */
export async function saveReport(
  report: ScreeningReport,
  commitGuard?: () => boolean
): Promise<boolean> {
  if (!isScreeningReport(report)) {
    throw new DbError("corrupt", "saveReport：报告对象非法（缺少 id）");
  }
  try {
    const indexKey = REPORT_INDEX_PREFIX + report.resumeId;
    return await withStorageFallback(
      () =>
        db("readwrite", async (store) => {
          const current = await promisifyRequest<unknown>(store.get(indexKey));
          const existingIds = Array.isArray(current)
            ? current.filter((id): id is string => typeof id === "string")
            : reportIdsForResume(await readAllStoreEntries(store), report.resumeId);

          // Keep this check immediately before writes: cancelling a run before
          // this point guarantees that neither the report nor its index commits.
          if (commitGuard && !commitGuard()) {
            await promisifyRequest(store.transaction);
            return false;
          }

          const next = [report.id, ...existingIds.filter((id) => id !== report.id)];
          const kept = next.slice(0, 50);
          const dropped = next.slice(50);
          store.put(report, REPORT_PREFIX + report.id);
          store.put(kept, indexKey);
          for (const id of dropped) store.delete(REPORT_PREFIX + id);
          await promisifyRequest(store.transaction);
          return true;
        }),
      () => {
        const rawIndex = ephemeralStore.get(indexKey);
        const existingIds = Array.isArray(rawIndex)
          ? rawIndex.filter((id): id is string => typeof id === "string")
          : reportIdsForResume([...ephemeralStore.entries()], report.resumeId);
        if (commitGuard && !commitGuard()) return false;

        const next = [report.id, ...existingIds.filter((id) => id !== report.id)];
        const kept = next.slice(0, 50);
        for (const id of next.slice(50)) ephemeralStore.delete(REPORT_PREFIX + id);
        ephemeralStore.set(REPORT_PREFIX + report.id, cloneValue(report));
        ephemeralStore.set(indexKey, kept);
        return true;
      }
    );
  } catch (err) {
    throw unavailable("保存首筛报告", err);
  }
}

export async function deleteReport(id: string): Promise<void> {
  try {
    await withDestructiveStorage(
      () =>
        db("readwrite", async (store) => {
          const entries = await readAllStoreEntries(store);
          for (const [key, value] of entries) {
            if (!key.startsWith(REPORT_INDEX_PREFIX) || !Array.isArray(value)) continue;
            const current = value.filter(
              (reportId): reportId is string => typeof reportId === "string"
            );
            if (current.includes(id)) {
              store.put(current.filter((reportId) => reportId !== id), key);
            }
          }
          store.delete(REPORT_PREFIX + id);
          await promisifyRequest(store.transaction);
        }),
      () => {
        for (const [key, value] of ephemeralStore) {
          if (!key.startsWith(REPORT_INDEX_PREFIX) || !Array.isArray(value)) continue;
          if (value.includes(id)) {
            ephemeralStore.set(
              key,
              value.filter((reportId) => reportId !== id)
            );
          }
        }
        ephemeralStore.delete(REPORT_PREFIX + id);
      }
    );
  } catch (err) {
    throw unavailable("删除首筛报告", err);
  }
}

export async function listReportsForResume(
  resumeId: string
): Promise<ScreeningReport[]> {
  const indexKey = REPORT_INDEX_PREFIX + resumeId;
  const indexedIds = await storageGet<string[]>(indexKey);
  const ids = Array.isArray(indexedIds) ? indexedIds : await listReportIds();
  // 逐条防御：单条损坏只隔离该条
  const reports = await storageGetMany<unknown>(ids.map((id) => REPORT_PREFIX + id));
  const valid = reports
    .filter((r): r is ScreeningReport => {
      if (r == null) return false;
      if (!isObject(r) || typeof r.resumeId !== "string" || !Array.isArray(r.results)) {
        return Boolean(corrupt("首筛报告", "(list)"));
      }
      return r.resumeId === resumeId;
    })
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  if (!Array.isArray(indexedIds)) {
    // One-time legacy migration (including an empty index). The conditional
    // transaction never overwrites a concurrent saveReport update.
    await initializeReportIndexIfMissing(
      resumeId,
      valid.map((report) => report.id)
    );
    // A concurrent save may have won the initialization transaction; re-read
    // through the now-stable index so this caller also sees that report.
    return listReportsForResume(resumeId);
  }
  return valid;
}

export interface RestoreLocalBackupInput {
  resumes: Resume[];
  reports: ScreeningReport[];
  shares: LocalShareRecord[];
}

export interface RestoreLocalBackupResult {
  resumes: number;
  reports: number;
  shares: number;
  skipped: number;
}

interface RestorePlan {
  writes: Array<[string, unknown]>;
  deletes: string[];
  result: RestoreLocalBackupResult;
}

function buildRestorePlan(
  existingEntries: Array<[string, unknown]>,
  resumes: Map<string, Resume>,
  reports: Map<string, ScreeningReport>,
  input: RestoreLocalBackupInput
): RestorePlan {
  const allReports = new Map<string, ScreeningReport>();
  for (const [key, value] of existingEntries) {
    if (key.startsWith(REPORT_PREFIX) && isScreeningReport(value)) {
      allReports.set(value.id, value);
    }
  }

  const affectedResumeIds = new Set<string>();
  for (const report of reports.values()) {
    const overwritten = allReports.get(report.id);
    if (overwritten) affectedResumeIds.add(overwritten.resumeId);
    affectedResumeIds.add(report.resumeId);
    allReports.set(report.id, report);
  }

  const writes: Array<[string, unknown]> = [];
  const deletes = new Set<string>();
  const keptIncoming = new Set<string>();
  for (const resume of resumes.values()) writes.push([RESUME_PREFIX + resume.id, resume]);

  for (const resumeId of affectedResumeIds) {
    const ordered = [...allReports.values()]
      .filter((report) => report.resumeId === resumeId)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    const kept = ordered.slice(0, 50);
    const keptIds = new Set(kept.map((report) => report.id));
    writes.push([REPORT_INDEX_PREFIX + resumeId, [...keptIds]]);

    for (const report of reports.values()) {
      if (report.resumeId === resumeId && keptIds.has(report.id)) {
        keptIncoming.add(report.id);
      }
    }
    for (const report of ordered.slice(50)) deletes.add(REPORT_PREFIX + report.id);
  }

  for (const reportId of keptIncoming) {
    writes.push([REPORT_PREFIX + reportId, reports.get(reportId)!]);
  }

  return {
    writes,
    deletes: [...deletes],
    result: {
      resumes: resumes.size,
      reports: keptIncoming.size,
      // Share revocation is bound to a non-exportable HttpOnly capability cookie.
      // Treat legacy share pointers as skipped instead of restoring misleading rows.
      shares: 0,
      skipped:
        input.resumes.length - resumes.size +
        input.reports.length - reports.size +
        input.shares.length +
        (reports.size - keptIncoming.size),
    },
  };
}

/**
 * Validate and stage a portable backup, then commit all accepted records in one
 * IndexedDB transaction. A storage failure cannot leave a half-restored backup.
 */
export async function restoreLocalBackup(
  input: RestoreLocalBackupInput
): Promise<RestoreLocalBackupResult> {
  try {
    const resumes = new Map<string, Resume>();
    for (const raw of input.resumes) {
      if (!isObject(raw) || !isObject(raw.basics) || !Array.isArray(raw.sections)) continue;
      const migrated = migrateResume(raw);
      migrated.basics.githubKey = "";
      if (migrated.id) resumes.set(migrated.id, migrated);
    }

    const reports = new Map<string, ScreeningReport>();
    for (const report of input.reports) {
      if (
        !isObject(report) ||
        typeof report.id !== "string" ||
        report.id === "" ||
        typeof report.resumeId !== "string" ||
        report.resumeId === "" ||
        typeof report.createdAt !== "string" ||
        !Array.isArray(report.results)
      ) {
        continue;
      }
      reports.set(report.id, report);
    }

    return await withStorageFallback(
      () =>
        db("readwrite", async (store) => {
          const plan = buildRestorePlan(
            await readAllStoreEntries(store),
            resumes,
            reports,
            input
          );
          for (const key of plan.deletes) store.delete(key);
          for (const [key, value] of plan.writes) store.put(value, key);
          await promisifyRequest(store.transaction);
          return plan.result;
        }),
      () => {
        const plan = buildRestorePlan(
          [...ephemeralStore.entries()],
          resumes,
          reports,
          input
        );
        const staged = new Map(ephemeralStore);
        for (const key of plan.deletes) staged.delete(key);
        for (const [key, value] of plan.writes) staged.set(key, cloneValue(value));
        ephemeralStore.clear();
        for (const [key, value] of staged) ephemeralStore.set(key, value);
        return plan.result;
      }
    );
  } catch (error) {
    if (error instanceof DbError) throw error;
    throw unavailable("还原本地备份", error);
  }
}

// ---------------------------------------------------------------------------
// 体检快照（F3-1）：`checkup:<resumeId>`，单条最新快照（覆盖写），
// dashboard 回流展示分数徽章/过期判断；contentHash 与首筛缓存同源
// ---------------------------------------------------------------------------

export async function saveCheckupSnapshot(
  resumeId: string,
  snap: CheckupSnapshot
): Promise<void> {
  if (typeof resumeId !== "string" || resumeId === "") {
    throw new DbError("corrupt", "saveCheckupSnapshot：resumeId 非法");
  }
  if (
    !isObject(snap) ||
    typeof snap.total !== "number" ||
    typeof snap.contentHash !== "string"
  ) {
    throw new DbError("corrupt", "saveCheckupSnapshot：快照对象非法");
  }
  try {
    await storageSet(CHECKUP_PREFIX + resumeId, snap);
  } catch (err) {
    throw unavailable("保存体检快照", err);
  }
}

export async function getCheckupSnapshot(
  resumeId: string
): Promise<CheckupSnapshot | undefined> {
  let raw: unknown;
  try {
    raw = await storageGet<unknown>(CHECKUP_PREFIX + resumeId);
  } catch (err) {
    throw unavailable("读取体检快照", err);
  }
  if (raw === undefined) return undefined;
  if (
    !isObject(raw) ||
    typeof raw.total !== "number" ||
    typeof raw.contentHash !== "string"
  ) {
    return corrupt("体检快照", resumeId);
  }
  return raw as unknown as CheckupSnapshot;
}

/**
 * 集成阶段补口（首页包 F6 闭环）：简历物理删除后清理遗留的孤儿体检快照。
 * 键不存在时 idb-keyval 的 del 视为成功；快照是派生数据，清理失败不影响主流程。
 */
export async function deleteCheckupSnapshot(resumeId: string): Promise<void> {
  if (typeof resumeId !== "string" || resumeId === "") {
    throw new DbError("corrupt", "deleteCheckupSnapshot：resumeId 非法");
  }
  try {
    await storageDelete(CHECKUP_PREFIX + resumeId);
  } catch (err) {
    throw unavailable("删除体检快照", err);
  }
}

// ---------------------------------------------------------------------------
// 分享快照（本地记录，S1-4）：`share:<code>`
// 发布成功后存一条 LocalShareRecord，用于「我的分享」管理与同报告复用 code
// ---------------------------------------------------------------------------

function isLocalShareRecord(raw: unknown): raw is LocalShareRecord {
  return (
    isObject(raw) &&
    typeof raw.code === "string" &&
    typeof raw.resumeId === "string" &&
    typeof raw.reportKey === "string" &&
    typeof raw.createdAt === "string" &&
    typeof raw.expiresAt === "string"
  );
}

/** 写入一条本地分享记录（同 code 覆盖） */
export async function saveLocalShare(record: LocalShareRecord): Promise<void> {
  if (!isLocalShareRecord(record) || record.code === "") {
    throw new DbError("corrupt", "saveLocalShare：分享记录非法");
  }
  try {
    await storageSet(SHARE_PREFIX + record.code, record);
  } catch (err) {
    throw unavailable("保存分享记录", err);
  }
}

/** 全部本地分享记录，按创建时间倒序；损坏条目隔离跳过 */
export async function getLocalShares(): Promise<LocalShareRecord[]> {
  let all: string[];
  try {
    all = (await storageKeys()).filter(
      (k): k is string => typeof k === "string" && k.startsWith(SHARE_PREFIX)
    );
  } catch (err) {
    throw unavailable("列出分享记录", err);
  }
  const records = await Promise.all(
    all.map((k) => readRecord<unknown>(k, "分享记录"))
  );
  return records
    .filter((r): r is LocalShareRecord => {
      if (r === undefined) return false; // 读取失败已 warn
      if (!isLocalShareRecord(r)) return Boolean(corrupt("分享记录", "(list)"));
      return true;
    })
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

/**
 * 按 resumeId + reportKey 查已发布的分享记录（S1-5 复用 code，避免孤儿快照）。
 * 已过期的记录不返回（链接已失效，应重新发布）。
 */
export async function findLocalShare(
  resumeId: string,
  reportKey: string
): Promise<LocalShareRecord | undefined> {
  const records = await getLocalShares(); // 已按 createdAt 倒序
  return records.find((r) => {
    if (r.resumeId !== resumeId || r.reportKey !== reportKey) return false;
    const expires = Date.parse(r.expiresAt);
    return Number.isNaN(expires) || expires >= Date.now();
  });
}

/** 撤回后删除本地分享记录（服务端快照删除走 DELETE /api/share/[code]） */
export async function deleteLocalShare(code: string): Promise<void> {
  try {
    await storageDelete(SHARE_PREFIX + code);
  } catch (err) {
    throw unavailable("删除分享记录", err);
  }
}

/**
 * 物理删除一份简历时，原子清掉所有本地派生数据。
 * 这里全表扫描而不依赖 report index，旧版遗留的孤儿报告也会被清掉。
 * 远端分享撤回是调用方在本地提交后的有界 best-effort，不参与本事务。
 */
export async function deleteResumeLocalBundle(resumeId: string): Promise<{
  reportCount: number;
  shareCount: number;
}> {
  if (!resumeId) throw new DbError("corrupt", "deleteResumeLocalBundle：resumeId 非法");
  try {
    return await withDestructiveStorage(
      () =>
        db("readwrite", async (store) => {
          const entries = await readAllStoreEntries(store);
          const deleteKeys = new Set([
            RESUME_PREFIX + resumeId,
            CHECKUP_PREFIX + resumeId,
            REPORT_INDEX_PREFIX + resumeId,
            COACH_PREFIX + resumeId,
          ]);
          let reportCount = 0;
          let shareCount = 0;
          for (const [key, value] of entries) {
            if (
              key.startsWith(REPORT_PREFIX) &&
              isObject(value) &&
              value.resumeId === resumeId
            ) {
              deleteKeys.add(key);
              reportCount += 1;
            } else if (
              key.startsWith(SHARE_PREFIX) &&
              isObject(value) &&
              value.resumeId === resumeId
            ) {
              deleteKeys.add(key);
              shareCount += 1;
            } else if (
              key.startsWith(FOLLOWUP_PREFIX) &&
              isObject(value) &&
              value.resumeId === resumeId
            ) {
              deleteKeys.add(key);
            }
          }
          for (const key of deleteKeys) store.delete(key);
          await promisifyRequest(store.transaction);
          return { reportCount, shareCount };
        }),
      () => {
        const deleteKeys = new Set([
          RESUME_PREFIX + resumeId,
          CHECKUP_PREFIX + resumeId,
          REPORT_INDEX_PREFIX + resumeId,
          COACH_PREFIX + resumeId,
        ]);
        let reportCount = 0;
        let shareCount = 0;
        for (const [key, value] of ephemeralStore) {
          if (
            key.startsWith(REPORT_PREFIX) &&
            isObject(value) &&
            value.resumeId === resumeId
          ) {
            deleteKeys.add(key);
            reportCount += 1;
          } else if (
            key.startsWith(SHARE_PREFIX) &&
            isObject(value) &&
            value.resumeId === resumeId
          ) {
            deleteKeys.add(key);
            shareCount += 1;
          } else if (
            key.startsWith(FOLLOWUP_PREFIX) &&
            isObject(value) &&
            value.resumeId === resumeId
          ) {
            deleteKeys.add(key);
          }
        }
        for (const key of deleteKeys) ephemeralStore.delete(key);
        return { reportCount, shareCount };
      }
    );
  } catch (err) {
    throw unavailable("删除简历关联数据", err);
  }
}

// ---------------------------------------------------------------------------
// 高级 AI 陪练 / HR 二三轮追问本地持久化（关窗不丢）
// ---------------------------------------------------------------------------

export async function saveCoachSession(session: PersistedCoachSession): Promise<void> {
  if (!isObject(session) || typeof session.resumeId !== "string" || !session.resumeId) {
    throw new DbError("corrupt", "saveCoachSession：会话对象非法");
  }
  try {
    await storageSet(COACH_PREFIX + session.resumeId, session);
  } catch (err) {
    throw unavailable("保存 AI 陪练记录", err);
  }
}

export async function getCoachSession(
  resumeId: string
): Promise<PersistedCoachSession | undefined> {
  let raw: unknown;
  try {
    raw = await storageGet<unknown>(COACH_PREFIX + resumeId);
  } catch (err) {
    throw unavailable("读取 AI 陪练记录", err);
  }
  if (raw === undefined) return undefined;
  if (!isObject(raw) || typeof raw.resumeId !== "string") {
    return corrupt("AI 陪练记录", resumeId);
  }
  return raw as unknown as PersistedCoachSession;
}

export async function saveFollowupSession(session: PersistedFollowupSession): Promise<void> {
  if (!isObject(session) || typeof session.reportId !== "string" || !session.reportId) {
    throw new DbError("corrupt", "saveFollowupSession：追问会话非法");
  }
  try {
    await storageSet(FOLLOWUP_PREFIX + session.reportId, session);
  } catch (err) {
    throw unavailable("保存 HR 追问记录", err);
  }
}

export async function getFollowupSession(
  reportId: string
): Promise<PersistedFollowupSession | undefined> {
  let raw: unknown;
  try {
    raw = await storageGet<unknown>(FOLLOWUP_PREFIX + reportId);
  } catch (err) {
    throw unavailable("读取 HR 追问记录", err);
  }
  if (raw === undefined) return undefined;
  if (!isObject(raw) || typeof raw.reportId !== "string") {
    return corrupt("HR 追问记录", reportId);
  }
  return raw as unknown as PersistedFollowupSession;
}
