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
import { classifyAcquisitionSource } from "./acquisitionSource";
import { capturePostHogEvent, type PostHogProperties } from "./posthogClient";
import {
  WORKSPACE_ACTIVE_DAY_KEY,
  recordWorkspaceEventAudit,
} from "./privacy";

export const WORKSPACE_EVENTS = [
  // 核心工作台操作（18 项）
  "resume_created",
  "resume_imported",
  "editor_opened",
  "editor_first_edit",
  "editor_saved",
  "editor_stay_1m",
  "editor_stay_5m",
  "editor_stay_15m",
  "editor_exported_session",
  "checkup_viewed",
  "screening_run",
  "screening_preview",
  "share_created",
  "export_pdf",
  "export_docx",
  "export_json",
  "export_md",
  "returning_day_active",
  // 公开工具与漏斗转化（7 项）
  "workspace_entered",
  "tool_score_checked",
  "tool_card_downloaded",
  "tool_ats_checked",
  "tool_jd_matched",
  "tool_photo_exported",
  "en_builder_exported",
  "mobile_send_to_pc",
  // 白名单渠道来源归类（12 项，不发送原始 URL 或 Referer）
  "src_baidu",
  "src_bing",
  "src_google",
  "src_ai_search",
  "src_xhs",
  "src_zhihu",
  "src_bilibili",
  "src_community",
  "src_github",
  "src_reddit",
  "src_hackernews",
  "src_producthunt",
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
    event: "editor_opened",
    label: "打开简历编辑器",
    description: "单次浏览器会话首次打开简历编辑页时计 1 次，不采集简历 ID 或内容。",
  },
  {
    event: "editor_first_edit",
    label: "首次有效修改简历",
    description: "单次浏览器会话在编辑器中首次修改正文或样式时计 1 次，不采集任何修改文本。",
  },
  {
    event: "editor_saved",
    label: "修改并保存成功",
    description: "单次浏览器会话首次将编辑结果成功写入本地存储时计 1 次，不采集简历正文。",
  },
  {
    event: "editor_stay_1m",
    label: "编辑器停留满 1 分钟",
    description: "单次浏览器会话在编辑页前台可见停留累计满 1 分钟时计 1 次。",
  },
  {
    event: "editor_stay_5m",
    label: "编辑器停留满 5 分钟",
    description: "单次浏览器会话在编辑页前台可见停留累计满 5 分钟时计 1 次。",
  },
  {
    event: "editor_stay_15m",
    label: "编辑器停留满 15 分钟",
    description: "单次浏览器会话在编辑页前台可见停留累计满 15 分钟时计 1 次。",
  },
  {
    event: "editor_exported_session",
    label: "单次会话完成导出",
    description: "单次浏览器会话完成至少 1 次导出（PDF/Word/JSON/Markdown）时计 1 次。",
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
  {
    event: "workspace_entered",
    label: "进入简历工作台",
    description: "仅统计单次浏览器会话进入工作台的次数，用于衡量公开页向编辑器的转化。",
  },
  {
    event: "tool_score_checked",
    label: "免费工具：简历体检打分",
    description: "仅统计公开免费体检工具的执行次数，不采集简历原文或得分。",
  },
  {
    event: "tool_card_downloaded",
    label: "下载体检成绩单图片",
    description: "仅统计保存脱敏体检长图的次数，不采集图片内容。",
  },
  {
    event: "tool_ats_checked",
    label: "免费工具：ATS 文字层检测",
    description: "仅统计公开 PDF 文字层解析检测次数，文件全程在本地浏览器处理。",
  },
  {
    event: "tool_jd_matched",
    label: "免费工具：JD 关键词匹配",
    description: "仅统计公开 JD 关键词匹配执行次数，不采集岗位描述或简历内容。",
  },
  {
    event: "tool_photo_exported",
    label: "免费工具：证件照裁剪换底",
    description: "仅统计本地证件照导出次数，图片全程不上传服务器。",
  },
  {
    event: "en_builder_exported",
    label: "海外英文简历编辑器导出",
    description: "仅统计海外英文站本地导出 PDF/DOCX 的次数，不采集任何正文内容。",
  },
  {
    event: "mobile_send_to_pc",
    label: "复制网址发电脑编辑",
    description: "仅统计移动端复制站址继续编辑的点击次数，不含任何设备标识。",
  },
  {
    event: "src_baidu",
    label: "来源归类：百度",
    description: "按固定分类计 1 次，不上传原始来源网址或搜索词。",
  },
  {
    event: "src_bing",
    label: "来源归类：必应",
    description: "按固定分类计 1 次，不上传原始来源网址或搜索词。",
  },
  {
    event: "src_google",
    label: "来源归类：Google",
    description: "按固定分类计 1 次，不上传原始来源网址或搜索词。",
  },
  {
    event: "src_ai_search",
    label: "来源归类：AI 搜索与助手",
    description: "归类来自豆包、Kimi、DeepSeek、元宝、ChatGPT 等引荐的次数，不上传原始链接。",
  },
  {
    event: "src_xhs",
    label: "来源归类：小红书",
    description: "按固定分类计 1 次，不上传原始来源链接。",
  },
  {
    event: "src_zhihu",
    label: "来源归类：知乎",
    description: "按固定分类计 1 次，不上传原始来源链接。",
  },
  {
    event: "src_bilibili",
    label: "来源归类：B 站",
    description: "按固定分类计 1 次，不上传原始来源链接。",
  },
  {
    event: "src_community",
    label: "来源归类：社区、导航与分享",
    description: "归类来自技术社区、开源周刊、导航站或脱敏分享页的次数，不上传具体链接。",
  },
  {
    event: "src_github",
    label: "来源归类：GitHub / 开源榜单",
    description: "按固定分类计 1 次，不上传具体仓库或 Issue 链接。",
  },
  {
    event: "src_reddit",
    label: "来源归类：Reddit",
    description: "按固定分类计 1 次，不上传帖子链接。",
  },
  {
    event: "src_hackernews",
    label: "来源归类：Hacker News",
    description: "按固定分类计 1 次，不上传帖子链接。",
  },
  {
    event: "src_producthunt",
    label: "来源归类：Product Hunt",
    description: "按固定分类计 1 次，不上传具体页面链接。",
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

const EXPORT_FORMAT_MAP: Partial<Record<WorkspaceEventName, string>> = {
  export_pdf: "pdf",
  export_docx: "docx",
  export_json: "json",
  export_md: "md",
};

/**
 * 上报一次白名单匿名计数事件。
 * 无论发送还是跳过，都会写入 privacy.ts 审计记录，且绝不抛出异常阻断业务主流程。
 */
export async function trackWorkspaceEvent(
  event: WorkspaceEventName,
  posthogProperties?: PostHogProperties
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

  void capturePostHogEvent(event, posthogProperties);
  const exportFormat = EXPORT_FORMAT_MAP[event];
  if (exportFormat) {
    void capturePostHogEvent("export_completed", {
      format: exportFormat,
      ...posthogProperties,
    });
  }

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

const WORKSPACE_SESSION_KEY = "er:ws-entered-session";
const ACQUISITION_SESSION_KEY = "er:acq-source-session";
const EDITOR_OPENED_SESSION_KEY = "er:editor-opened-session";
const EDITOR_FIRST_EDIT_SESSION_KEY = "er:editor-first-edit-session";
const EDITOR_SAVED_SESSION_KEY = "er:editor-saved-session";
const EDITOR_EXPORTED_SESSION_KEY = "er:editor-exported-session";
const EDITOR_STAY_SESSION_PREFIX = "er:editor-stay-session:";

async function trackSessionOnce(
  storageKey: string,
  event: WorkspaceEventName,
  posthogProperties?: PostHogProperties
): Promise<TrackWorkspaceEventResult> {
  if (typeof window === "undefined") {
    return { sent: false, reason: "ssr" };
  }
  try {
    if (window.sessionStorage.getItem(storageKey) === "1") {
      return { sent: false };
    }
    window.sessionStorage.setItem(storageKey, "1");
  } catch {
    return { sent: false };
  }
  return trackWorkspaceEvent(event, posthogProperties);
}

/** 单次浏览器会话进入简历工作台（/dashboard 或 /editor/*）时仅计 1 次。 */
export async function trackWorkspaceEnteredOnce(): Promise<TrackWorkspaceEventResult> {
  return trackSessionOnce(WORKSPACE_SESSION_KEY, "workspace_entered");
}

/** 单次浏览器会话首次打开简历编辑器时计 1 次。 */
export async function trackEditorOpenedOnce(): Promise<TrackWorkspaceEventResult> {
  return trackSessionOnce(EDITOR_OPENED_SESSION_KEY, "editor_opened");
}

/** 单次浏览器会话首次在编辑器中产生有效内容或样式修改时计 1 次。 */
export async function trackEditorFirstEditOnce(): Promise<TrackWorkspaceEventResult> {
  return trackSessionOnce(EDITOR_FIRST_EDIT_SESSION_KEY, "editor_first_edit");
}

/** 单次浏览器会话首次修改并成功保存至本地存储时计 1 次。 */
export async function trackEditorSavedOnce(): Promise<TrackWorkspaceEventResult> {
  return trackSessionOnce(EDITOR_SAVED_SESSION_KEY, "editor_saved");
}

/** 单次浏览器会话完成至少 1 次简历导出时计 1 次。 */
export async function trackEditorExportedSessionOnce(): Promise<TrackWorkspaceEventResult> {
  return trackSessionOnce(EDITOR_EXPORTED_SESSION_KEY, "editor_exported_session");
}

/** 单次浏览器会话在编辑器前台可见停留跨过指定阈值时计 1 次。 */
export async function trackEditorStayMilestoneOnce(
  milestone: "1m" | "5m" | "15m"
): Promise<TrackWorkspaceEventResult> {
  const event: WorkspaceEventName =
    milestone === "1m"
      ? "editor_stay_1m"
      : milestone === "5m"
        ? "editor_stay_5m"
        : "editor_stay_15m";
  return trackSessionOnce(`${EDITOR_STAY_SESSION_PREFIX}${milestone}`, event, {
    milestone,
  });
}

function resolveEngagementBucket(visibleSeconds: number): string {
  if (visibleSeconds >= 900) return "15m+";
  if (visibleSeconds >= 300) return "5-15m";
  if (visibleSeconds >= 60) return "1-5m";
  return "<1m";
}

/** 上报编辑器前台可见停留时长数值至 PostHog（用于均长、中位数与分位分布）。 */
export async function trackEditorEngagementSeconds(
  visibleSeconds: number,
  segmentSeconds: number
): Promise<boolean> {
  if (typeof window === "undefined" || visibleSeconds < 5 || segmentSeconds < 5) {
    return false;
  }
  const decision = evaluateWorkspaceEventPolicy({
    analyticsEnabled: readWorkspaceAnalyticsEnabled(),
    automated: Boolean(window.navigator?.webdriver),
    doNotTrack: readDoNotTrack(),
    search: window.location?.search ?? "",
  });
  if (!decision.allowed) return false;
  return capturePostHogEvent("editor_engagement", {
    visible_seconds: Math.round(visibleSeconds),
    segment_seconds: Math.round(segmentSeconds),
    bucket: resolveEngagementBucket(visibleSeconds),
  });
}

/** 单次浏览器会话首次落入公开内容页时，按白名单渠道枚举计数 1 次。 */
export async function trackAcquisitionSourceOnce(): Promise<TrackWorkspaceEventResult> {
  if (typeof window === "undefined") {
    return { sent: false, reason: "ssr" };
  }
  const sourceEvent = classifyAcquisitionSource({
    search: window.location?.search ?? "",
    referrer: typeof document !== "undefined" ? document.referrer : "",
    ownHost: window.location?.hostname ?? "",
  });
  if (!sourceEvent) {
    return { sent: false };
  }
  return trackSessionOnce(ACQUISITION_SESSION_KEY, sourceEvent);
}
