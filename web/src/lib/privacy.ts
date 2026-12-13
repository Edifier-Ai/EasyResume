/**
 * 隐私可审计能力（E5.4 / 10.2 红线 3；S5 可自证）。
 *
 * 1) 请求检查器：保留最近 20 条记录（含 AI 调用记录与工作台匿名次数统计记录），
 *    如实展示时间、用途、方式、目标地址与实际发送内容。
 * 2) 本地存储自证：一键列出本机全部相关存储清单（浏览器数据库各分类条数 +
 *    本地配置项键名），支持一键清除全部本地数据。
 */

import { clearLocalDatabase, listLocalDatabaseKeys } from "./db";

export type AuditRecordMode = "proxy" | "byok" | "demo" | "analytics";

export interface AiRequestRecord {
  at: string;
  /**
   * - `byok`: 使用个人 API 密钥发起的模型请求
   * - `demo`: 本地效果预览（未发送网络请求）
   * - `analytics`: 工作台纯计数匿名统计（仅计事件名，不含简历内容与个人信息）
   * - `proxy`: 旧版兼容记录（旧入口已停用）
   */
  mode: AuditRecordMode;
  provider?: string;
  model?: string;
  /** 用途说明，如「5 种招聘视角首筛」「深度体检」「匿名次数统计（导出 PDF）」 */
  purpose?: string;
  agentCount: number;
  endpoint?: string;
  /** 实际发送内容（AI 请求为已脱敏文本；匿名统计为仅含事件名的 JSON 或跳过说明） */
  sentContent: string;
  /** 匿名统计或本地预览是否未产生对外网络发送 */
  skipped?: boolean;
  /** 跳过原因（面向用户的中文说明） */
  skipReason?: string;
  /** 匿名统计白名单事件名 */
  eventName?: string;
}

/** 向后兼容别名（旧导出名） */
export type LastAiRequest = AiRequestRecord;

/** 检查器最多保留的调用记录条数（超出自动丢弃最旧，与隐私页公示保持一致） */
export const MAX_AI_REQUEST_RECORDS = 20;

const LIST_KEY = "easy-resume-ai-requests";
const LEGACY_KEY = "easy-resume-last-ai-request";
const LS_PREFIX = "easy-resume";
/** 跨日活跃本地日期记录（仅存 YYYY-MM-DD，不含个人标识） */
export const WORKSPACE_ACTIVE_DAY_KEY = "easy-resume-last-active-day";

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
  mode: AuditRecordMode,
  provider?: string,
  skipped?: boolean
): string {
  if (mode === "demo") return "仅在当前浏览器运行（未发送网络请求）";
  if (mode === "analytics") {
    return skipped
      ? "未发送网络请求（本次匿名统计已跳过）"
      : "/api/events（仅记录功能使用次数，不含简历与个人信息）";
  }
  if (mode === "proxy") return "旧版接口（已停用）";
  return provider === "openai-compatible"
    ? "自定义接口（浏览器直连）"
    : `/api/llm → ${provider ?? "模型服务商"}（官方接口中转，不保存记录）`;
}

/** 面向用户的记录类型中文标签（去除技术黑话） */
export function formatAuditModeLabel(record: Pick<AiRequestRecord, "mode" | "provider" | "skipped">): string {
  if (record.mode === "analytics") {
    return record.skipped ? "匿名统计（已跳过）" : "匿名次数统计";
  }
  if (record.mode === "demo") return "效果预览（未调用模型）";
  if (record.mode === "byok") {
    return record.provider ? `个人密钥（${record.provider}）` : "个人密钥";
  }
  return "旧版记录（入口已停用）";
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
      endpoint: req.endpoint ?? endpointFor(req.mode, req.provider, req.skipped),
    };
    const list = [record, ...readListRaw()].slice(0, MAX_AI_REQUEST_RECORDS);
    localStorage.setItem(LIST_KEY, JSON.stringify(list));
  } catch {
    // 审计能力不应阻断主流程
  }
}

export interface WorkspaceEventAuditInput {
  event: string;
  label: string;
  status: "sent" | "skipped";
  reason?: string;
}

/** 记录工作台匿名功能次数统计的上报或跳过记录，供隐私检查器展示 */
export function recordWorkspaceEventAudit(input: WorkspaceEventAuditInput): void {
  const skipped = input.status === "skipped";
  const payloadText = JSON.stringify({ event: input.event });
  const sentContent = skipped
    ? `未发送任何数据（${input.reason ?? "已跳过"}）。跳过的统计项：${payloadText}`
    : `实际发送内容：${payloadText}（仅记录基础功能使用次数，不含简历正文、文档名、联系方式或个人信息）`;

  recordLastAiRequest({
    at: new Date().toISOString(),
    mode: "analytics",
    purpose: `匿名次数统计 · ${input.label}`,
    agentCount: 0,
    skipped,
    skipReason: input.reason,
    eventName: input.event,
    sentContent,
  });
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
      endpoint: one.endpoint ?? endpointFor(one.mode, one.provider, one.skipped),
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
