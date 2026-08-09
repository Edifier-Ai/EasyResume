import { createStore, del, get, keys, set, type UseStore } from "idb-keyval";
import type {
  CheckupSnapshot,
  LocalShareRecord,
  Resume,
  ResumeSummary,
  ScreeningReport,
} from "./types";
import { migrateResume } from "./schema";

/**
 * Local First 持久层（IndexedDB）。
 * 简历与首筛报告只存本地，服务端零持久化（除用户主动生成的分享快照）。
 *
 * 容错契约（F8-1），区分两类失败：
 * 1. 「库不可用」——IndexedDB 本身打开/读写失败（隐私模式、配额、事务中止等）。
 *    所有函数都会 console.warn 并以 DbError(kind:"unavailable") 拒绝，
 *    由调用方决定降级策略（store saveStatus:"error"、列表错误态等）。
 * 2. 「单条损坏」——某条记录形状不对（非对象、缺字段）。一律隔离 +
 *    console.warn，绝不向上抛：get 返回 undefined，列表跳过该条，
 *    保证一条坏数据不打崩整页/整列表。
 *
 * 成功路径的返回值语义与旧版保持一致。
 */

export type DbErrorKind = "unavailable" | "corrupt";

/** 本地存储错误：kind 区分「库不可用」与「单条损坏」 */
export class DbError extends Error {
  readonly kind: DbErrorKind;
  readonly cause?: unknown;

  constructor(kind: DbErrorKind, message: string, cause?: unknown) {
    super(message);
    this.name = "DbError";
    this.kind = kind;
    this.cause = cause;
  }
}

/** err 是否为「库不可用」类 DbError（供调用方做错误态分流） */
export function isDbUnavailable(err: unknown): boolean {
  return err instanceof DbError && err.kind === "unavailable";
}

const db: UseStore = createStore("easy-resume", "kv");

const RESUME_PREFIX = "resume:";
const REPORT_PREFIX = "report:";
const SHARE_PREFIX = "share:";
const CHECKUP_PREFIX = "checkup:";

// ---------------------------------------------------------------------------
// 内部工具
// ---------------------------------------------------------------------------

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

/** 「库不可用」：warn 并包装成 DbError 交给调用方 */
function unavailable(op: string, err: unknown): DbError {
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
    return await get<T>(key, db);
  } catch (err) {
    return corrupt(label, key, err);
  }
}

// ---------------------------------------------------------------------------
// 简历
// ---------------------------------------------------------------------------

export async function listResumeIds(): Promise<string[]> {
  try {
    const all = await keys<string>(db);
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
    raw = await get<unknown>(RESUME_PREFIX + id, db);
  } catch (err) {
    throw unavailable("读取简历", err);
  }
  if (raw === undefined) return undefined; // 不存在，正常路径
  if (!isObject(raw)) return corrupt("简历", id);
  return raw as unknown as Resume; // 字段缺损失败由 migrateResume 兜底
}

export async function saveResume(resume: Resume): Promise<void> {
  if (!isObject(resume) || typeof resume.id !== "string" || resume.id === "") {
    throw new DbError("corrupt", "saveResume：简历对象非法（缺少 id）");
  }
  try {
    resume.meta.updatedAt = new Date().toISOString();
    await set(RESUME_PREFIX + resume.id, resume, db);
  } catch (err) {
    throw unavailable("保存简历", err);
  }
}

export async function deleteResume(id: string): Promise<void> {
  try {
    await del(RESUME_PREFIX + id, db);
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
          name: r.basics.name?.trim() || "未命名简历",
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
    const all = await keys<string>(db);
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
    raw = await get<unknown>(REPORT_PREFIX + id, db);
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

export async function saveReport(report: ScreeningReport): Promise<void> {
  if (!isObject(report) || typeof report.id !== "string" || report.id === "") {
    throw new DbError("corrupt", "saveReport：报告对象非法（缺少 id）");
  }
  try {
    await set(REPORT_PREFIX + report.id, report, db);
  } catch (err) {
    throw unavailable("保存首筛报告", err);
  }
}

export async function deleteReport(id: string): Promise<void> {
  try {
    await del(REPORT_PREFIX + id, db);
  } catch (err) {
    throw unavailable("删除首筛报告", err);
  }
}

export async function listReportsForResume(
  resumeId: string
): Promise<ScreeningReport[]> {
  const ids = await listReportIds();
  // 逐条防御：单条损坏只隔离该条
  const reports = await Promise.all(
    ids.map((id) => readRecord<unknown>(REPORT_PREFIX + id, "首筛报告"))
  );
  return reports
    .filter((r): r is ScreeningReport => {
      if (r == null) return false;
      if (!isObject(r) || typeof r.resumeId !== "string" || !Array.isArray(r.results)) {
        return Boolean(corrupt("首筛报告", "(list)"));
      }
      return r.resumeId === resumeId;
    })
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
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
    await set(CHECKUP_PREFIX + resumeId, snap, db);
  } catch (err) {
    throw unavailable("保存体检快照", err);
  }
}

export async function getCheckupSnapshot(
  resumeId: string
): Promise<CheckupSnapshot | undefined> {
  let raw: unknown;
  try {
    raw = await get<unknown>(CHECKUP_PREFIX + resumeId, db);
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
    await del(CHECKUP_PREFIX + resumeId, db);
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
    await set(SHARE_PREFIX + record.code, record, db);
  } catch (err) {
    throw unavailable("保存分享记录", err);
  }
}

/** 全部本地分享记录，按创建时间倒序；损坏条目隔离跳过 */
export async function getLocalShares(): Promise<LocalShareRecord[]> {
  let all: string[];
  try {
    all = (await keys<string>(db)).filter(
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
    await del(SHARE_PREFIX + code, db);
  } catch (err) {
    throw unavailable("删除分享记录", err);
  }
}
