/**
 * 工作台纯计数匿名事件统计（客户端上报 + 隐私留痕）。
 *
 * 原则：
 * - 仅上报严格白名单内的固定事件名（{ event }），严禁携带简历正文、文档名、
 *   联系方式、账号、IP、UA 或任何可识别参数。
 * - 自动读取本地设置中的 analyticsEnabled（默认开启），并尊重 DNT、webdriver
 *   与 ?audit=1 过滤。
 * - 每次上报或跳过都写入隐私检查器（privacy.ts），用户随时可核查与关闭。
 */

import {
  evaluateWorkspaceEventPolicy,
  type WorkspaceAnalyticsBlockReason,
} from "./analyticsPolicy";
import {
  WORKSPACE_ACTIVE_DAY_KEY,
  recordWorkspaceEventAudit,
} from "./privacy";

export const WORKSPACE_EVENTS = [
  "resume_created",
  "resume_imported",
  "checkup_viewed",
  "screening_run",
  "screening_preview",
  "share_created",
  "export_pdf",
  "export_docx",
  "export_json",
  "export_md",
  "returning_day_active",
] as const;

export type WorkspaceEventName = (typeof WORKSPACE_EVENTS)[number];

const WORKSPACE_EVENT_SET: ReadonlySet<string> = new Set(WORKSPACE_EVENTS);

export function isWorkspaceEventName(value: unknown): value is WorkspaceEventName {
  return typeof value === "string" && WORKSPACE_EVENT_SET.has(value);
}

export interface WorkspaceEventCatalogItem {
  event: WorkspaceEventName;
  label: string;
  description: string;
}

/** 隐私页公开公示的白名单事件说明清单 */
export const WORKSPACE_EVENT_CATALOG: readonly WorkspaceEventCatalogItem[] = [
  {
    event: "resume_created",
    label: "新建简历",
    description: "仅统计新建简历的次数，不采集文档名或简历内容。",
  },
  {
    event: "resume_imported",
    label: "导入简历",
    description: "仅统计导入简历的次数，不采集源文件或解析内容。",
  },
  {
    event: "checkup_viewed",
    label: "查看本地体检",
    description: "仅统计查看或运行本地七维体检的次数，不采集分数或问题明细。",
  },
  {
    event: "screening_run",
    label: "运行真实首筛",
    description: "仅统计使用个人 API 密钥运行 5 种招聘视角首筛的次数，不采集简历与评语。",
  },
  {
    event: "screening_preview",
    label: "查看首筛效果预览",
    description: "仅统计打开首筛效果预览的次数，不采集简历与预览内容。",
  },
  {
    event: "share_created",
    label: "创建分享链接",
    description: "仅统计生成分享快照的次数，不采集链接地址或简历信息。",
  },
  {
    event: "export_pdf",
    label: "导出 PDF",
    description: "仅统计导出 PDF 的次数，不采集文件名或简历正文。",
  },
  {
    event: "export_docx",
    label: "导出 Word（.docx）",
    description: "仅统计导出 Word 文档的次数，不采集文件名或简历正文。",
  },
  {
    event: "export_json",
    label: "导出 JSON 备份",
    description: "仅统计导出 JSON 备份的次数，不采集文件名或数据内容。",
  },
  {
    event: "export_md",
    label: "导出 Markdown",
    description: "仅统计导出 Markdown 的次数，不采集文件名或简历正文。",
  },
  {
    event: "returning_day_active",
    label: "跨日回访活跃",
    description: "仅在同一设备次日或后续日期再次打开工作台时计数 1 次，不含任何个人标识。",
  },
] as const;

const CATALOG_MAP = new Map<WorkspaceEventName, WorkspaceEventCatalogItem>(
  WORKSPACE_EVENT_CATALOG.map((item) => [item.event, item])
);

const SETTINGS_STORAGE_KEY = "easy-resume-settings";

const BLOCK_REASON_TEXT: Record<WorkspaceAnalyticsBlockReason, string> = {
  disabled_by_user: "你已在设置中关闭匿名次数统计",
  do_not_track: "浏览器已开启“请勿追踪（Do Not Track）”",
  automated: "检测到自动化测试或爬虫环境",
  audit_or_sensitive_query: "当前处于审计或敏感参数访问模式",
};

/**
 * 安全读取本地设置中的 analyticsEnabled（默认 true）。
 * 直接读取已持久化的 localStorage 键，避免与 settings.ts 产生跨模块强耦合。
 */
export function readWorkspaceAnalyticsEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return true;
    const parsed = JSON.parse(raw) as { state?: { analyticsEnabled?: unknown }; analyticsEnabled?: unknown };
    const value =
      parsed && typeof parsed === "object" && parsed.state && typeof parsed.state === "object"
        ? parsed.state.analyticsEnabled
        : parsed?.analyticsEnabled;
    return value === false ? false : true;
  } catch {
    return true;
  }
}

function readDoNotTrack(): string | null {
  if (typeof window === "undefined") return null;
  const nav = window.navigator as Navigator & {
    msDoNotTrack?: string;
    globalPrivacyControl?: boolean;
  };
  if (nav.globalPrivacyControl === true) return "1";
  const winDnt = (window as Window & { doNotTrack?: string }).doNotTrack;
  return nav.doNotTrack ?? winDnt ?? nav.msDoNotTrack ?? null;
}

export interface TrackWorkspaceEventResult {
  sent: boolean;
  reason?: WorkspaceAnalyticsBlockReason | "ssr" | "network_error";
}

/**
 * 上报一次白名单匿名计数事件。
 * 无论发送还是跳过，都会写入 privacy.ts 审计记录，且绝不抛出异常阻断业务主流程。
 */
export async function trackWorkspaceEvent(
  event: WorkspaceEventName
): Promise<TrackWorkspaceEventResult> {
  if (typeof window === "undefined") {
    return { sent: false, reason: "ssr" };
  }
  const meta = CATALOG_MAP.get(event);
  const label = meta?.label ?? event;

  const decision = evaluateWorkspaceEventPolicy({
    analyticsEnabled: readWorkspaceAnalyticsEnabled(),
    automated: Boolean(window.navigator?.webdriver),
    doNotTrack: readDoNotTrack(),
    search: window.location?.search ?? "",
  });

  if (!decision.allowed) {
    recordWorkspaceEventAudit({
      event,
      label,
      status: "skipped",
      reason: decision.reason ? BLOCK_REASON_TEXT[decision.reason] : "未满足发送条件",
    });
    return { sent: false, reason: decision.reason };
  }

  recordWorkspaceEventAudit({
    event,
    label,
    status: "sent",
  });

  try {
    const res = await fetch("/api/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ event }),
      credentials: "omit",
      keepalive: true,
    });
    return { sent: res.ok };
  } catch {
    return { sent: false, reason: "network_error" };
  }
}

/**
 * 跨日回访判定：在浏览器本地记录最近活跃自然日（YYYY-MM-DD），
 * 当用户在次日或更晚日期再次打开工作台时触发一次 returning_day_active。
 */
export async function trackReturningDayActive(
  now: Date = new Date()
): Promise<TrackWorkspaceEventResult> {
  if (typeof window === "undefined") {
    return { sent: false, reason: "ssr" };
  }
  const today = now.toISOString().slice(0, 10);
  let previous: string | null = null;
  try {
    previous = window.localStorage.getItem(WORKSPACE_ACTIVE_DAY_KEY);
    window.localStorage.setItem(WORKSPACE_ACTIVE_DAY_KEY, today);
  } catch {
    return { sent: false };
  }
  if (!previous || previous === today) {
    return { sent: false };
  }
  return trackWorkspaceEvent("returning_day_active");
}
