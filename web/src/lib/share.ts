import type {
  CheckupDimensionId,
  CheckupReport,
  Resume,
  ScreeningReport,
} from "./types";
import { AGENTS } from "./agents";
import {
  sanitizeCheckupSummaryForShare,
  sanitizeScreeningResultForShare,
  type ExtendedShareSnapshot,
  type ShareCheckupSummary,
  type ShareKind,
  type ShareRoastLevel,
  type ShareTtlDays,
} from "./share-safety";
import {
  BRAND_ICON_SRC,
  hrAvatarPngSrc,
  loadBrowserImage,
} from "./brand-assets";
import { trackWorkspaceEvent } from "./workspaceEvents";

export type {
  ExtendedShareSnapshot,
  ShareCheckupSummary,
  ShareKind,
  ShareRoastLevel,
  ShareTtlDays,
};

/**
 * 分享（Epic 4，增长引擎）。
 * 分享内容脱敏：只含各招聘视角评语/关键词/分数，或本地七维体检汇总分，
 * 不含完整简历正文，默认隐藏姓名与联系方式。
 *
 * 支持无密钥用户的“首筛效果预览”与“本地体检分报告卡”分享，预览态一律
 * 醒目标注“效果预览（未调用模型）”与“示例”，绝不冒充真实模型结果。
 */

const DAY_MS = 24 * 60 * 60 * 1000;

export const CHECKUP_DIMENSION_LABELS: Record<CheckupDimensionId, string> = {
  aiTaste: "真实表达",
  quantification: "数据量化",
  completeness: "信息完整度",
  readability: "排版可读性",
  ats: "ATS 兼容",
  timeline: "时间线逻辑",
  length: "篇幅节奏",
};

export interface ShareToneCopy {
  pageHeading: string;
  subtitle: string;
  imageTitle: string;
  cardTitle: string;
  quoteLabel: string;
  previewBadge: string;
  ctaLabel: string;
}

/**
 * 根据犀利度与分享类型动态生成一致标语：
 * - 温和模式禁用“毒舌”“最毒”等冲突词；
 * - 标准模式保持客观中性；
 * - 犀利模式采用“犀利点评”表述；
 * - 体检卡模式突出本地七维体检报告。
 */
export function getShareToneCopy(options?: {
  roastLevel?: ShareRoastLevel;
  shareKind?: ShareKind;
}): ShareToneCopy {
  const previewBadge = "效果预览（未调用模型）· 示例";
  const ctaLabel = "免费体检我的简历";

  if (options?.shareKind === "checkup") {
    return {
      pageHeading: "这份简历的本地七维体检报告",
      subtitle: "Easy Resume · 本地七维体检",
      imageTitle: "我的简历本地体检分报告卡",
      cardTitle: "本地七维体检 · 简历报告卡",
      quoteLabel: "体检要点摘要",
      previewBadge,
      ctaLabel,
    };
  }

  const level = options?.roastLevel ?? "standard";
  if (level === "mild") {
    return {
      pageHeading: "这份简历，收获了 5 种招聘视角的温和建议",
      subtitle: "Easy Resume · 5 种招聘视角首筛",
      imageTitle: "我的简历，收获了 5 种招聘视角的温和建议",
      cardTitle: "5 种招聘视角 · 温和复盘报告",
      quoteLabel: "代表建议摘录",
      previewBadge,
      ctaLabel,
    };
  }
  if (level === "sharp") {
    return {
      pageHeading: "这份简历，接受了 5 种招聘视角的犀利点评",
      subtitle: "Easy Resume · 5 种招聘视角首筛",
      imageTitle: "我的简历，接受了 5 种招聘视角的犀利点评",
      cardTitle: "5 种招聘视角 · 犀利首筛报告",
      quoteLabel: "犀利点评摘录",
      previewBadge,
      ctaLabel,
    };
  }
  return {
    pageHeading: "这份简历，完成了 5 种招聘视角首筛评估",
    subtitle: "Easy Resume · 5 种招聘视角首筛",
    imageTitle: "我的简历，完成了 5 种招聘视角首筛评估",
    cardTitle: "5 种招聘视角 · 首筛评估报告",
    quoteLabel: "重点点评摘录",
    previewBadge,
    ctaLabel,
  };
}

export interface BuildSnapshotOptions {
  /** 预览阶段被逐条隐藏的视角（按 agentId 过滤，不公开） */
  excludeAgentIds?: string[];
  /** 旧版演示标记（与 isPreview 均触发醒目预览/示例标注） */
  isDemo?: boolean;
  /** 无密钥效果预览标记（未调用真实模型） */
  isPreview?: boolean;
  /** 点评犀利度（温和/标准/犀利），用于分享页与分享图语气一致 */
  roastLevel?: ShareRoastLevel;
  /** 脱敏增强开关（默认 true，隐藏联系方式与个人标识） */
  hideContact?: boolean;
  /** 有效期天数（7 / 30 / 90，默认 30） */
  ttlDays?: ShareTtlDays;
}

export function buildShareSnapshot(
  report: ScreeningReport,
  resume?: Resume,
  options?: BuildSnapshotOptions
): ExtendedShareSnapshot {
  const now = Date.now();
  const ttlDays: ShareTtlDays = options?.ttlDays ?? 30;
  const hideContact = options?.hideContact ?? true;
  const exclude = new Set(options?.excludeAgentIds ?? []);
  const results = (exclude.size
    ? report.results.filter((r) => !exclude.has(r.agentId))
    : report.results
  ).map((result) => sanitizeScreeningResultForShare(result, resume, { hideContact }));

  const isDemo = Boolean(options?.isDemo ?? report.isDemo);
  const isPreview = Boolean(options?.isPreview ?? isDemo);
  const roastLevel: ShareRoastLevel | undefined = options?.roastLevel ?? report.roastLevel;

  return {
    code: "",
    shareKind: "screening",
    results,
    resumeName: undefined,
    passCount: results.filter((r) => r.passed).length,
    total: results.length,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + ttlDays * DAY_MS).toISOString(),
    ttlDays,
    hideContact,
    ...(roastLevel ? { roastLevel } : {}),
    ...(isDemo ? { isDemo: true } : {}),
    ...(isPreview ? { isPreview: true } : {}),
  };
}

export interface BuildCheckupSnapshotOptions {
  /** 是否为示例简历或未调用模型的效果预览 */
  isPreview?: boolean;
  hideContact?: boolean;
  ttlDays?: ShareTtlDays;
}

/** 构造本地七维体检分报告卡分享快照（无需个人 API 密钥即可分享） */
export function buildCheckupShareSnapshot(
  report: CheckupReport,
  resume?: Resume,
  options?: BuildCheckupSnapshotOptions
): ExtendedShareSnapshot {
  const now = Date.now();
  const ttlDays: ShareTtlDays = options?.ttlDays ?? 30;
  const hideContact = options?.hideContact ?? true;
  const isPreview = Boolean(options?.isPreview ?? resume?.meta?.isSample);

  const atsDim = report.dimensions.find((d) => d.dimension === "ats");
  const issueCount = report.dimensions.reduce(
    (sum, d) => sum + d.issues.filter((issue) => issue.severity !== "info").length,
    0
  );
  const highlights = report.dimensions
    .map((d) => d.summary?.trim() || "")
    .filter(Boolean)
    .slice(0, 3);

  const rawSummary: ShareCheckupSummary = {
    total: Math.round(report.total),
    ...(atsDim ? { atsScore: Math.round(atsDim.score) } : {}),
    issueCount,
    dimensions: report.dimensions.map((d) => ({
      dimension: d.dimension,
      label: CHECKUP_DIMENSION_LABELS[d.dimension],
      score: Math.round(d.score),
    })),
    ...(highlights.length > 0 ? { highlights } : {}),
    computedAt: report.computedAt,
  };

  const checkupSummary = sanitizeCheckupSummaryForShare(rawSummary, resume, { hideContact });

  return {
    code: "",
    shareKind: "checkup",
    results: [],
    resumeName: undefined,
    passCount: 0,
    total: 0,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + ttlDays * DAY_MS).toISOString(),
    ttlDays,
    hideContact,
    ...(isPreview ? { isPreview: true } : {}),
    checkupSummary,
  };
}

export interface PublishShareOptions {
  /** 可选访问密码（4–64 位），仅服务端 scrypt 哈希存储 */
  password?: string;
  /** 有效期天数（7 / 30 / 90，默认取快照配置或 30） */
  ttlDays?: ShareTtlDays;
  /** 是否开启脱敏增强（隐藏联系方式） */
  hideContact?: boolean;
}

/** 提交快照到 /api/share；服务端负责生成 code、TTL、可选密码哈希与撤回能力。 */
export async function publishShare(
  snapshot: ExtendedShareSnapshot,
  options?: PublishShareOptions
): Promise<string> {
  const ttlDays = options?.ttlDays ?? snapshot.ttlDays ?? 30;
  const hideContact = options?.hideContact ?? snapshot.hideContact ?? true;
  const password = options?.password?.trim() || undefined;

  const res = await fetch("/api/share", {
    method: "POST",
    headers: { "content-type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({
      shareKind: snapshot.shareKind ?? "screening",
      results: snapshot.results,
      ...(snapshot.checkupSummary ? { checkupSummary: snapshot.checkupSummary } : {}),
      ...(snapshot.isDemo ? { isDemo: true } : {}),
      ...(snapshot.isPreview ? { isPreview: true } : {}),
      ...(snapshot.roastLevel ? { roastLevel: snapshot.roastLevel } : {}),
      ttlDays,
      hideContact,
      ...(password ? { password } : {}),
    }),
  });
  if (!res.ok) throw new Error(`分享失败：${res.status}`);
  const data = (await res.json()) as {
    code?: unknown;
    createdAt?: unknown;
    expiresAt?: unknown;
    ttlDays?: unknown;
    passwordProtected?: unknown;
  };
  if (
    typeof data.code !== "string" ||
    typeof data.createdAt !== "string" ||
    typeof data.expiresAt !== "string"
  ) {
    throw new Error("分享失败：服务端响应无效");
  }
  snapshot.code = data.code;
  snapshot.createdAt = data.createdAt;
  snapshot.expiresAt = data.expiresAt;
  snapshot.ttlDays = (data.ttlDays === 7 || data.ttlDays === 30 || data.ttlDays === 90
    ? data.ttlDays
    : ttlDays) as ShareTtlDays;
  if (data.passwordProtected === true) {
    snapshot.passwordProtected = true;
  }
  void trackWorkspaceEvent("share_created");
  return data.code;
}

/** 使用访问密码解锁受保护的分享快照 */
export async function unlockShareSnapshot(
  code: string,
  password: string
): Promise<ExtendedShareSnapshot> {
  const res = await fetch(`/api/share/${encodeURIComponent(code)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ password }),
  });
  const data = (await res.json().catch(() => null)) as
    | { ok?: boolean; snapshot?: ExtendedShareSnapshot; error?: string }
    | null;
  if (!res.ok || !data?.snapshot) {
    throw new Error(data?.error || (res.status === 401 ? "访问密码不正确" : "解锁失败，请稍后重试"));
  }
  return data.snapshot;
}

/**
 * 撤回分享（S1-4）：公开 code 只负责读取，独立撤回能力由发布时设置的
 * HttpOnly / SameSite cookie 自动携带。本地记录另删 deleteLocalShare。
 */
export async function revokeShare(code: string, signal?: AbortSignal): Promise<void> {
  const controller = new AbortController();
  const timeout = globalThis.setTimeout(() => controller.abort(), 8_000);
  const forwardAbort = () => controller.abort();
  if (signal?.aborted) forwardAbort();
  else signal?.addEventListener("abort", forwardAbort, { once: true });
  try {
    const res = await fetch(`/api/share/${encodeURIComponent(code)}`, {
      method: "DELETE",
      credentials: "same-origin",
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`撤回失败：${res.status}`);
  } finally {
    globalThis.clearTimeout(timeout);
    signal?.removeEventListener("abort", forwardAbort);
  }
}

export function publishErrorMessage(err: unknown): string {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return "当前离线。分享需要联网发布快照，连上网络后点“重试”。";
  }
  const msg = err instanceof Error ? err.message : "";
  if (err instanceof TypeError || /fetch|network|load failed/i.test(msg)) {
    return "网络不通，检查一下连接后点“重试”。";
  }
  return "发布失败（服务暂时不可用），点“重试”再试一次。";
}

export function shareUrl(code: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/r/${code}`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

// ---------------------------------------------------------------------------
// Canvas 分享图（零服务器成本，E4.5）
// ---------------------------------------------------------------------------

const IMG_W = 1080;
const IMG_H = 1350;
const FONT = "'PingFang SC','Microsoft YaHei',sans-serif";

function truncateToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + "…").width > maxWidth) {
    t = t.slice(0, -1);
  }
  return t + "…";
}

function drawRoundImage(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  cx: number,
  cy: number,
  radius: number,
  ringColor: string
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(image, cx - radius, cy - radius, radius * 2, radius * 2);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 4;
  ctx.stroke();
}

export interface ShareImageOptions {
  roastLevel?: ShareRoastLevel;
}

/**
 * 生成分享图（支持 5 种招聘视角首筛战报与本地体检分报告卡）。
 * url 必须是 publishShare 已返回的真实链接；预览/演示态叠加醒目角标与水印。
 */
export async function generateShareImage(
  snapshot: ExtendedShareSnapshot,
  url: string,
  options?: ShareImageOptions
): Promise<Blob> {
  const W = IMG_W;
  const H = IMG_H;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  const shareKind: ShareKind = snapshot.shareKind ?? (snapshot.checkupSummary && snapshot.results.length === 0 ? "checkup" : "screening");
  const roastLevel = options?.roastLevel ?? snapshot.roastLevel;
  const tone = getShareToneCopy({ roastLevel, shareKind });
  const isPreview = Boolean(snapshot.isPreview || snapshot.isDemo);

  const [brandImage, ...avatarImageList] = await Promise.all([
    loadBrowserImage(BRAND_ICON_SRC),
    ...(shareKind === "screening"
      ? AGENTS.map((agent) => loadBrowserImage(hrAvatarPngSrc(agent.id)))
      : []),
  ]);
  const avatarImages = new Map(
    AGENTS.map((agent, index) => [agent.id, avatarImageList[index]] as const)
  );

  // 背景
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#0f172a");
  grad.addColorStop(1, "#1e293b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // 顶部标题
  ctx.save();
  roundRect(ctx, 60, 52, 58, 58, 14);
  ctx.clip();
  ctx.drawImage(brandImage, 60, 52, 58, 58);
  ctx.restore();
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText(truncateToWidth(ctx, tone.imageTitle, W - 200), 138, 96);

  ctx.font = `26px ${FONT}`;
  ctx.fillStyle = "#94a3b8";
  ctx.fillText(tone.subtitle, 138, 138);

  // 预览/示例角标
  if (isPreview) {
    const label = tone.previewBadge;
    ctx.font = `bold 22px ${FONT}`;
    const pw = ctx.measureText(label).width + 36;
    ctx.fillStyle = "rgba(251,191,36,0.16)";
    roundRect(ctx, 60, 166, pw, 44, 22);
    ctx.fill();
    ctx.strokeStyle = "rgba(251,191,36,0.5)";
    ctx.lineWidth = 2;
    roundRect(ctx, 60, 166, pw, 44, 22);
    ctx.stroke();
    ctx.fillStyle = "#fbbf24";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 78, 188);
    ctx.textBaseline = "alphabetic";
  }

  if (shareKind === "checkup" && snapshot.checkupSummary) {
    const cs = snapshot.checkupSummary;
    const scoreText = `${cs.total}`;
    ctx.font = `bold 112px ${FONT}`;
    ctx.fillStyle = "#38bdf8";
    ctx.fillText(scoreText, 60, 326);
    const sw = ctx.measureText(scoreText).width;
    ctx.font = `32px ${FONT}`;
    ctx.fillStyle = "#cbd5e1";
    ctx.fillText("/ 100  本地体检综合分", 60 + sw + 22, 316);

    ctx.font = `24px ${FONT}`;
    ctx.fillStyle = "#94a3b8";
    const metaLine = [
      typeof cs.atsScore === "number" ? `ATS 兼容 ${cs.atsScore} 分` : "",
      `发现 ${cs.issueCount} 项待优化`,
    ]
      .filter(Boolean)
      .join(" · ");
    ctx.fillText(metaLine, 60, 366);

    let y = 412;
    for (const dim of cs.dimensions.slice(0, 7)) {
      const label = dim.label || CHECKUP_DIMENSION_LABELS[dim.dimension] || dim.dimension;
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      roundRect(ctx, 60, y, W - 120, 86, 16);
      ctx.fill();

      ctx.fillStyle = "#f1f5f9";
      ctx.font = `bold 26px ${FONT}`;
      ctx.fillText(label, 90, y + 38);

      ctx.textAlign = "right";
      ctx.fillStyle = dim.score >= 80 ? "#34d399" : dim.score >= 60 ? "#fbbf24" : "#f87171";
      ctx.fillText(`${dim.score} 分`, W - 90, y + 38);
      ctx.textAlign = "left";

      // 进度条
      const barX = 90;
      const barY = y + 56;
      const barW = W - 180;
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      roundRect(ctx, barX, barY, barW, 12, 6);
      ctx.fill();
      ctx.fillStyle = dim.score >= 80 ? "#34d399" : dim.score >= 60 ? "#fbbf24" : "#f87171";
      roundRect(ctx, barX, barY, Math.max(12, (barW * dim.score) / 100), 12, 6);
      ctx.fill();

      y += 102;
    }
  } else {
    // 通过汇总
    const summary = `${snapshot.passCount}/${snapshot.total}`;
    ctx.font = `bold 96px ${FONT}`;
    ctx.fillStyle = "#2563eb";
    ctx.fillText(summary, 60, 310);
    const summaryW = ctx.measureText(summary).width;
    ctx.font = `30px ${FONT}`;
    ctx.fillStyle = "#cbd5e1";
    ctx.fillText("个视角通过首筛", 60 + summaryW + 30, 310);

    // 各视角卡片
    let y = 380;
    for (const r of snapshot.results) {
      const agent = AGENTS.find((a) => a.id === r.agentId);
      if (!agent) continue;

      ctx.fillStyle = "rgba(255,255,255,0.06)";
      roundRect(ctx, 60, y, W - 120, 140, 20);
      ctx.fill();

      const avatarImage = avatarImages.get(agent.id);
      if (avatarImage) {
        drawRoundImage(ctx, avatarImage, 118, y + 70, 44, agent.accentColor);
      }

      ctx.font = `bold 30px ${FONT}`;
      ctx.fillStyle = "#ffffff";
      ctx.fillText(agent.displayName, 184, y + 52);

      ctx.font = `26px ${FONT}`;
      ctx.fillStyle = "#94a3b8";
      const maxRoastWidth = W - 90 - 130 - 184;
      const roast = truncateToWidth(ctx, `“${r.roast}”`, maxRoastWidth);
      ctx.fillText(roast, 184, y + 100);

      ctx.font = "bold 44px sans-serif";
      ctx.fillStyle = r.passed ? "#34d399" : "#f87171";
      ctx.textAlign = "right";
      ctx.fillText(`${r.firstImpressionScore}`, W - 90, y + 62);
      ctx.font = `24px ${FONT}`;
      ctx.fillText(r.passed ? "过" : "未过", W - 90, y + 102);
      ctx.textAlign = "left";

      y += 160;
    }
  }

  // 底部：二维码 + 真实分享 URL + CTA
  const qrPad = 132;
  const qrPadX = 60;
  const qrPadY = 1176;

  ctx.fillStyle = "#ffffff";
  roundRect(ctx, qrPadX, qrPadY, qrPad, qrPad, 16);
  ctx.fill();

  const QRCode = (await import("qrcode")).default;
  const qrCanvas = document.createElement("canvas");
  await QRCode.toCanvas(qrCanvas, url, {
    width: (qrPad - 20) * 2,
    margin: 0,
    color: { dark: "#0f172a", light: "#ffffff" },
  });
  ctx.drawImage(qrCanvas, qrPadX + 10, qrPadY + 10, qrPad - 20, qrPad - 20);

  const textX = qrPadX + qrPad + 32;
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText("你的简历能拿多少分？", textX, 1222);
  ctx.font = `28px ${FONT}`;
  ctx.fillStyle = "#93c5fd";
  ctx.fillText(`${tone.ctaLabel} →`, textX, 1262);
  ctx.font = `20px ${FONT}`;
  ctx.fillStyle = "#94a3b8";
  ctx.fillText(truncateToWidth(ctx, url, W - textX - 60), textX, 1298);

  const origin =
    typeof window !== "undefined" && window.location.origin
      ? window.location.origin
      : "Easy Resume";
  ctx.font = `22px ${FONT}`;
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fillText(`${origin} · 本地优先 · 模拟视角仅供参考`, 60, H - 14);

  if (isPreview) {
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate((-18 * Math.PI) / 180);
    ctx.globalAlpha = 0.1;
    ctx.fillStyle = "#ffffff";
    ctx.font = `bold 54px ${FONT}`;
    ctx.textAlign = "center";
    for (const dy of [-380, 0, 380]) {
      ctx.fillText(tone.previewBadge, 0, dy);
    }
    ctx.restore();
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("生成分享图失败"));
    }, "image/png");
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
