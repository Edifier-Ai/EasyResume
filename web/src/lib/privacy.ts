/**
 * 隐私可审计能力（E5.4 / 10.2 红线 3）。
 * 记录最近一次 AI 调用实际发送的内容，供用户在隐私页自行检查。
 * 仅存本地 localStorage，供用户审计用。
 */

export interface LastAiRequest {
  at: string;
  mode: "proxy" | "byok" | "demo";
  provider?: string;
  agentCount: number;
  /** 发送给模型的简历内容（首筛需全文，隐私页如实展示） */
  sentContent: string;
}

const KEY = "easy-resume-last-ai-request";

export function recordLastAiRequest(req: LastAiRequest): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify(req));
  } catch {
    // 忽略存储失败
  }
}

export function getLastAiRequest(): LastAiRequest | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as LastAiRequest) : null;
  } catch {
    return null;
  }
}

export function clearLastAiRequest(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(KEY);
}
