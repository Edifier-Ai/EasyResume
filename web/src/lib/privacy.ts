/**
 * 隐私可审计能力（E5.4 / 10.2 红线 3；S5 可自证）。
 *
 * 1) 请求检查器：保留最近 N 条 AI 调用记录（时间 / 用途 / 模式 / 目标端点 /
 *    实际发送内容），由 provider 层统一写入，覆盖首筛、深度体检、JD 语义、
 *    对话陪练、二三轮追问、单条改写、导入增强与连接测试。
 * 2) 本地存储自证：一键列出本机全部相关存储清单（IndexedDB 各前缀条数 +
 *    全部相关 localStorage 键名），一键清除全部本地数据。
 */

import { clearLocalDatabase, listLocalDatabaseKeys } from "./db";

export interface AiRequestRecord {
  at: string;
  /** `proxy` is retained only so old local audit records remain readable. */
  mode: "proxy" | "byok" | "demo";
  provider?: string;
  model?: string;
  /** 调用用途，如「首筛」「深度体检」「单条改写」「连接测试」 */
  purpose?: string;
  agentCount: number;
  endpoint?: string;
  /** 发送给模型的实际文本（已脱敏，隐私页如实展示） */
  sentContent: string;
}

/** 向后兼容别名（旧导出名） */
export type LastAiRequest = AiRequestRecord;

/** 检查器最多保留的调用记录条数（超出自动丢弃最旧） */
export const MAX_AI_REQUEST_RECORDS = 20;

const LIST_KEY = "easy-resume-ai-requests";
const LEGACY_KEY = "easy-resume-last-ai-request";
const LS_PREFIX = "easy-resume";
/** 应用在 localStorage 中写入的其余键（一并纳入清单与一键清除） */
export const EXTRA_LOCAL_STORAGE_KEYS = [
  "er:editor-panels",
  "er:local-first-notice",
  "theme",
] as const;

function isAppLocalStorageKey(key: string): boolean {
  return (
    key.startsWith(LS_PREFIX) ||
    key.startsWith("er:") ||
    (EXTRA_LOCAL_STORAGE_KEYS as readonly string[]).includes(key)
  );
}

function endpointFor(
  mode: AiRequestRecord["mode"],
  provider?: string
): string {
  if (mode === "demo") return "";
  if (mode === "proxy") return "旧版 /api/screening（已关闭）";
  return provider === "openai-compatible"
    ? "自定义兼容接口（浏览器直连）"
    : `/api/llm → ${provider ?? "模型服务商"}（仅中转不留存）`;
}

function readListRaw(): AiRequestRecord[] {
  try {
    const raw = localStorage.getItem(LIST_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is AiRequestRecord =>
        Boolean(r) &&
        typeof r === "object" &&
        typeof (r as AiRequestRecord).sentContent === "string" &&
        typeof (r as AiRequestRecord).at === "string"
    );
  } catch {
    return [];
  }
}

export function recordLastAiRequest(req: AiRequestRecord): void {
  if (typeof window === "undefined") return;
  try {
    const record: AiRequestRecord = {
      ...req,
      endpoint: req.endpoint ?? endpointFor(req.mode, req.provider),
    };
    const list = [record, ...readListRaw()].slice(0, MAX_AI_REQUEST_RECORDS);
    localStorage.setItem(LIST_KEY, JSON.stringify(list));
  } catch {
    // 审计能力不应阻断主流程
  }
}

export function listAiRequests(): AiRequestRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const list = readListRaw();
    if (list.length > 0) return list;
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (!legacy) return [];
    const one = JSON.parse(legacy) as AiRequestRecord | null;
    if (
      !one ||
      typeof one !== "object" ||
      typeof one.sentContent !== "string" ||
      typeof one.at !== "string"
    ) {
      return [];
    }
    const record: AiRequestRecord = {
      ...one,
      endpoint: one.endpoint ?? endpointFor(one.mode, one.provider),
    };
    localStorage.setItem(LIST_KEY, JSON.stringify([record]));
    localStorage.removeItem(LEGACY_KEY);
    return [record];
  } catch {
    return [];
  }
}

export function getLastAiRequest(): LastAiRequest | null {
  return listAiRequests()[0] ?? null;
}

export function clearAiRequests(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(LIST_KEY);
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    // 忽略
  }
}

export function clearLastAiRequest(): void {
  clearAiRequests();
}

// ---------------------------------------------------------------------------
// 本地存储自证（清单 + 一键清除）
// ---------------------------------------------------------------------------

export interface LocalInventory {
  resumes: number;
  reports: number;
  shares: number;
  checkupSnapshots: number;
  aiSessions: number;
  localStorageKeys: string[];
}

export async function getLocalInventory(): Promise<LocalInventory> {
  if (typeof window === "undefined") {
    throw new Error("仅浏览器环境可查看本机存储清单");
  }
  const all = await listLocalDatabaseKeys();
  const count = (prefix: string) =>
    all.filter((k) => typeof k === "string" && k.startsWith(prefix)).length;
  const lsKeys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && isAppLocalStorageKey(k)) lsKeys.push(k);
  }
  return {
    resumes: count("resume:"),
    reports: count("report:"),
    shares: count("share:"),
    checkupSnapshots: count("checkup:"),
    aiSessions: count("coach:") + count("followup:"),
    localStorageKeys: lsKeys.sort(),
  };
}

export async function wipeAllLocalData(): Promise<void> {
  if (typeof window === "undefined") return;
  let databaseError: unknown;
  try {
    await clearLocalDatabase();
  } catch (error) {
    databaseError = error;
  }
  const doomed: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && isAppLocalStorageKey(k)) doomed.push(k);
  }
  for (const k of doomed) localStorage.removeItem(k);
  try {
    sessionStorage.removeItem("er:pending-try-text");
    sessionStorage.removeItem("er:skip-onboarding");
  } catch {
    // ignore
  }
  if (databaseError) throw databaseError;
}
