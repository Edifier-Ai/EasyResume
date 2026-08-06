import { createStore, del, get, keys, set, type UseStore } from "idb-keyval";
import type { Resume, ResumeSummary, ScreeningReport } from "./types";

/**
 * Local First 持久层（IndexedDB）。
 * 简历与首筛报告只存本地，服务端零持久化（除用户主动生成的分享快照）。
 */

const db: UseStore = createStore("easy-resume", "kv");

const RESUME_PREFIX = "resume:";
const REPORT_PREFIX = "report:";
const SHARE_PREFIX = "share:";

// ---------------------------------------------------------------------------
// 简历
// ---------------------------------------------------------------------------

export async function listResumeIds(): Promise<string[]> {
  const all = await keys<string>(db);
  return all
    .filter((k) => typeof k === "string" && k.startsWith(RESUME_PREFIX))
    .map((k) => k.slice(RESUME_PREFIX.length));
}

export async function getResume(id: string): Promise<Resume | undefined> {
  return get<Resume>(RESUME_PREFIX + id, db);
}

export async function saveResume(resume: Resume): Promise<void> {
  resume.meta.updatedAt = new Date().toISOString();
  await set(RESUME_PREFIX + resume.id, resume, db);
}

export async function deleteResume(id: string): Promise<void> {
  await del(RESUME_PREFIX + id, db);
}

export async function listResumeSummaries(): Promise<ResumeSummary[]> {
  const ids = await listResumeIds();
  const resumes = await Promise.all(ids.map((id) => getResume(id)));
  return resumes
    .filter((r): r is Resume => Boolean(r))
    .map((r) => ({
      id: r.id,
      name: r.basics.name?.trim() || "未命名简历",
      label: r.basics.label?.trim() || "",
      updatedAt: r.meta.updatedAt,
      templateId: r.meta.templateId,
    }))
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

// ---------------------------------------------------------------------------
// 首筛报告
// ---------------------------------------------------------------------------

export async function listReportIds(): Promise<string[]> {
  const all = await keys<string>(db);
  return all
    .filter((k) => typeof k === "string" && k.startsWith(REPORT_PREFIX))
    .map((k) => k.slice(REPORT_PREFIX.length));
}

export async function getReport(id: string): Promise<ScreeningReport | undefined> {
  return get<ScreeningReport>(REPORT_PREFIX + id, db);
}

export async function saveReport(report: ScreeningReport): Promise<void> {
  await set(REPORT_PREFIX + report.id, report, db);
}

export async function deleteReport(id: string): Promise<void> {
  await del(REPORT_PREFIX + id, db);
}

export async function listReportsForResume(
  resumeId: string
): Promise<ScreeningReport[]> {
  const ids = await listReportIds();
  const reports = await Promise.all(ids.map((id) => getReport(id)));
  return reports
    .filter((r): r is ScreeningReport => r != null && r.resumeId === resumeId)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

// ---------------------------------------------------------------------------
// 分享快照（本地缓存一份，便于查看历史；服务端快照另行提交）
// ---------------------------------------------------------------------------

export async function saveLocalShare(code: string, payload: unknown): Promise<void> {
  await set(SHARE_PREFIX + code, payload, db);
}
