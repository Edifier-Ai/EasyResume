/**
 * 隐私可审计能力（E5.4 / 10.2 红线 3；S5 可自证）。
 *
 * 1) 请求检查器：保留最近 N 条 AI 调用记录（时间 / 模式 / 目标端点 /
 *    实际发送内容），隐私页可逐条复制、导出、清除，自证每次调用发了什么。
 *    旧版只存最近一条（覆盖写），跑两次首筛证据即被销毁——现改为列表留存。
 * 2) 本地存储自证：一键列出本机存储清单（IndexedDB 各前缀条数 +
 *    localStorage 键名），一键清除全部本地数据。
 *
 * 审计数据本身也只存本地（localStorage / IndexedDB），绝不上传。
 */

import { clearLocalDatabase, listLocalDatabaseKeys } from "./db";

export interface AiRequestRecord {
  at: string;
  /** `proxy` is retained only so old local audit records remain readable. */
  mode: "proxy" | "byok" | "demo";
  provider?: string;
  agentCount: number;
  /**
   * 目标端点（S5）：legacy proxy → 已关闭的 /api/screening；BYOK 预设 → /api/llm 无状态转发；
   * 自定义 OpenAI 兼容接口 → 浏览器直连；
   * demo → ""（未向任何服务发送）。recordLastAiRequest 未显式提供时按
   * mode/provider 推导，调用方（screening.ts）无需改动。
   */
  endpoint?: string;
  /** 发送给模型的简历内容（首筛需全文，隐私页如实展示） */
  sentContent: string;
}

/** 向后兼容别名（旧导出名） */
export type LastAiRequest = AiRequestRecord;

/** 检查器最多保留的调用记录条数（超出自动丢弃最旧） */
export const MAX_AI_REQUEST_RECORDS = 10;

const LIST_KEY = "easy-resume-ai-requests";
/** 旧版单条覆盖 key，读取时迁移并入列表 */
const LEGACY_KEY = "easy-resume-last-ai-request";
/** 本项目 localStorage 键统一前缀（存储清单 / 一键清除的判定依据） */
const LS_PREFIX = "easy-resume";

function endpointFor(
  mode: AiRequestRecord["mode"],
  provider?: string
): string {
  if (mode === "demo") return "";
  if (mode === "proxy") return "旧版 /api/screening（已关闭）";
  return provider === "openai-compatible"
    ? "自定义 OpenAI 兼容接口（浏览器直连）"
    : `/api/llm → ${provider ?? "模型商"}（无状态转发）`;
}

/** 读取列表原始值：形状不对的条目隔离丢弃，绝不抛错 */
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

/**
 * 记录一次 AI 调用实际发送的内容（签名与旧版一致，screening.ts 无需改动）。
 * 新记录置顶，最多保留 MAX_AI_REQUEST_RECORDS 条。
 */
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
    // 忽略存储失败（审计能力不应阻断主流程）
  }
}

/**
 * 全部调用记录（新 → 旧，最多 MAX_AI_REQUEST_RECORDS 条）。
 * 首次调用会把旧版单条记录迁移进来，不丢历史证据。
 */
export function listAiRequests(): AiRequestRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const list = readListRaw();
    if (list.length > 0) return list;
    // 兼容迁移：旧版只留最近一条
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

/** 兼容旧导出：最近一条记录（无则 null） */
export function getLastAiRequest(): LastAiRequest | null {
  return listAiRequests()[0] ?? null;
}

/** 清除全部调用记录（新 key + 旧 key 一并移除） */
export function clearAiRequests(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(LIST_KEY);
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    // 忽略
  }
}

/** 兼容旧导出：现在等价于清除全部记录 */
export function clearLastAiRequest(): void {
  clearAiRequests();
}

// ---------------------------------------------------------------------------
// 本地存储自证（S5 承诺 1）：清单 + 一键清除
// ---------------------------------------------------------------------------

export interface LocalInventory {
  /** IndexedDB：简历条数（resume:*） */
  resumes: number;
  /** IndexedDB：首筛报告条数（report:*） */
  reports: number;
  /** IndexedDB：本地分享记录条数（share:*） */
  shares: number;
  /** IndexedDB：体检快照条数（checkup:*） */
  checkupSnapshots: number;
  /** localStorage：本项目全部键名（easy-resume* 前缀） */
  localStorageKeys: string[];
}

/**
 * 一键列出本机存储清单。
 * 不支持 IndexedDB 的浏览器会列出当前标签页的内存临时数据。
 */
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
    if (k && k.startsWith(LS_PREFIX)) lsKeys.push(k);
  }
  return {
    resumes: count("resume:"),
    reports: count("report:"),
    shares: count("share:"),
    checkupSnapshots: count("checkup:"),
    localStorageKeys: lsKeys.sort(),
  };
}

/**
 * 一键清除全部本地数据：IndexedDB 整库 + 全部 easy-resume* localStorage 键
 * （含设置与 BYOK Key）。对隐私产品是极强信任动作——清完即无可出示。
 * IndexedDB 不可用时清除当前标签页内存 store。
 */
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
    if (k && k.startsWith(LS_PREFIX)) doomed.push(k);
  }
  for (const k of doomed) localStorage.removeItem(k);
  // Clear every reachable localStorage secret even when IndexedDB is blocked,
  // then surface the partial failure so the UI cannot claim a complete wipe.
  if (databaseError) throw databaseError;
}
