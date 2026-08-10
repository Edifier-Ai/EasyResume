import QRCode from "qrcode";
import { customAlphabet } from "nanoid";
import type { Resume, ScreeningReport, ShareSnapshot } from "./types";
import { AGENTS } from "./agents";
import {
  BRAND_ICON_SRC,
  hrAvatarPngSrc,
  loadBrowserImage,
} from "./brand-assets";

/**
 * 分享（Epic 4，增长引擎）。
 * 分享内容脱敏：只含各 Agent 评语 + 关键词 + 分数 + 通过结果，
 * 不含完整简历正文，默认隐藏姓名等基础信息。
 *
 * S1 改造：发布前预览→逐条勾选→再发布；发布成功存本地记录
 * （saveLocalShare，见 db.ts），同一份报告复用已发布 code（findLocalShare），
 * 撤回走 DELETE /api/share/[code]（revokeShare）。
 */

const codeAlphabet = "abcdefghijkmnpqrstuvwxyz23456789";
const makeCode = customAlphabet(codeAlphabet, 6);

export function createShareCode(): string {
  return makeCode();
}

export interface BuildSnapshotOptions {
  /** S1-3：预览阶段被逐条隐藏的 Agent（按 agentId 过滤，不公开） */
  excludeAgentIds?: string[];
  /**
   * 演示标记（S3）：优先用调用方运行时状态（useScreening.isDemo），
   * 未提供时回退报告持久化字段 report.isDemo（S3-1 首筛包写入）。
   */
  isDemo?: boolean;
}

/**
 * P0 隐私：清洗 rememberedKeywords 里的个人识别词。
 * 关键词随快照进分享页，绝不能带出姓名/岗位/地点/邮箱/电话/公司名。
 * 演示生成器已规避（demo.ts 只取技能），此处兜底真实 LLM 输出。
 */
function sanitizeKeywords(keywords: string[], resume?: Resume): string[] {
  if (!resume) return keywords;
  const b = resume.basics;
  const identity: string[] = [];
  if (b.name) identity.push(b.name);
  if (b.label) identity.push(b.label);
  if (b.location) identity.push(b.location);
  if (b.email) identity.push(b.email);
  if (b.phone) identity.push(b.phone);
  // 公司/组织候选：工作/项目条目标题
  for (const s of resume.sections) {
    for (const it of s.items) {
      if (it.heading) identity.push(it.heading);
    }
  }
  const norm = (v: string) => v.replace(/\s+/g, "").toLowerCase();
  const ids = identity.map(norm).filter((v) => v.length >= 2 && v.length <= 24);
  return keywords.filter((k) => {
    const nk = norm(k);
    if (!nk || nk.length < 1) return false;
    if (nk.length >= 2) {
      // 双向包含匹配仅对 ≥2 字生效，避免 1 字符技能词误伤
      if (ids.some((id) => nk === id || nk.includes(id) || id.includes(nk))) return false;
    } else if (ids.some((id) => id === nk)) {
      return false;
    }
    // 纯号码（电话/工号）与邮箱形态
    if (/^\d{6,}$/.test(nk) || nk.includes("@")) return false;
    return true;
  });
}

export function buildShareSnapshot(
  report: ScreeningReport,
  resume?: Resume,
  options?: BuildSnapshotOptions
): ShareSnapshot {
  const now = Date.now();
  const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
  const exclude = new Set(options?.excludeAgentIds ?? []);
  const results = (exclude.size
    ? report.results.filter((r) => !exclude.has(r.agentId))
    : report.results
  ).map((r) => ({
    ...r,
    rememberedKeywords: sanitizeKeywords(r.rememberedKeywords, resume),
  }));
  const isDemo = Boolean(options?.isDemo ?? report.isDemo);
  return {
    code: createShareCode(),
    results, // 仅评语/关键词/分数/通过结果，无简历正文
    // 默认隐藏姓名（E4.2）
    resumeName: undefined,
    passCount: results.filter((r) => r.passed).length,
    total: results.length,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + THIRTY_DAYS).toISOString(),
    // S3-2：演示标记透传，分享页/分享图据此打标
    ...(isDemo ? { isDemo: true } : {}),
  };
}

/** 提交快照到服务端（开发版走 /api/share；生产为 CF Worker + KV 30 天 TTL） */
export async function publishShare(snapshot: ShareSnapshot): Promise<string> {
  const res = await fetch("/api/share", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(snapshot),
  });
  if (!res.ok) throw new Error(`分享失败：${res.status}`);
  const data = await res.json();
  return data.code as string;
}

/**
 * 撤回分享（S1-4）：删除服务端快照。code 即 6 位短链凭证，
 * 接口幂等（记录已不存在也算撤回成功）。本地记录另删 deleteLocalShare。
 */
export async function revokeShare(code: string): Promise<void> {
  const res = await fetch(`/api/share/${encodeURIComponent(code)}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error(`撤回失败：${res.status}`);
}

/**
 * F8-6：发布/撤回失败的人话文案——先判 navigator.onLine，
 * 再区分网络层失败与服务端失败。失败态 UI 需附「重试」按钮。
 */
export function publishErrorMessage(err: unknown): string {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return "当前离线。分享需要联网发布快照，连上网络后点「重试」。";
  }
  const msg = err instanceof Error ? err.message : "";
  if (err instanceof TypeError || /fetch|network|load failed/i.test(msg)) {
    return "网络不通，检查一下连接后点「重试」。";
  }
  return "发布失败（服务暂时不可用），点「重试」再试一次。";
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

/** 按最大宽度截断文本（Canvas 无自动换行） */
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

/**
 * 生成分享图（S2/S3-3）。
 *
 * ⚠️ url 必须是 publishShare 已返回的真实链接（ShareDialog 的 url state），
 * 勿在此重新 buildShareSnapshot——重造会生成未发布的新 code，二维码指向 404。
 * 二维码内容由 url 决定，水印读 window.location.origin（与 shareUrl() 一致），
 * snapshot.isDemo 时叠加「演示结果」水印与角标。
 */
export async function generateShareImage(
  snapshot: ShareSnapshot,
  url: string
): Promise<Blob> {
  const W = IMG_W;
  const H = IMG_H;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const [brandImage, ...avatarImageList] = await Promise.all([
    loadBrowserImage(BRAND_ICON_SRC),
    ...AGENTS.map((agent) => loadBrowserImage(hrAvatarPngSrc(agent.id))),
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

  // 标题
  ctx.save();
  roundRect(ctx, 60, 52, 58, 58, 14);
  ctx.clip();
  ctx.drawImage(brandImage, 60, 52, 58, 58);
  ctx.restore();
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold 46px ${FONT}`;
  ctx.fillText("我的简历，被 5 位大厂 HR 毒舌了", 138, 98);

  ctx.font = `28px ${FONT}`;
  ctx.fillStyle = "#94a3b8";
  ctx.fillText("Easy Resume · 六秒首筛", 138, 140);

  // S3-3：演示角标（右上角，与分享页角标呼应）
  if (snapshot.isDemo) {
    const label = "演示结果 · 仅供娱乐";
    ctx.font = `bold 24px ${FONT}`;
    const pw = ctx.measureText(label).width + 40;
    ctx.fillStyle = "rgba(251,191,36,0.16)";
    roundRect(ctx, W - 60 - pw, 62, pw, 46, 23);
    ctx.fill();
    ctx.strokeStyle = "rgba(251,191,36,0.5)";
    ctx.lineWidth = 2;
    roundRect(ctx, W - 60 - pw, 62, pw, 46, 23);
    ctx.stroke();
    ctx.fillStyle = "#fbbf24";
    ctx.textBaseline = "middle";
    ctx.fillText(label, W - 60 - pw + 20, 62 + 24);
    ctx.textBaseline = "alphabetic";
  }

  // 通过汇总（先用 96px 字体量宽，再换小字体——避免量宽与实绘字号不一致）
  const summary = `${snapshot.passCount}/${snapshot.total}`;
  ctx.font = `bold 96px ${FONT}`;
  ctx.fillStyle = "#2563eb";
  ctx.fillText(summary, 60, 300);
  const summaryW = ctx.measureText(summary).width;
  ctx.font = `30px ${FONT}`;
  ctx.fillStyle = "#cbd5e1";
  ctx.fillText("通过初筛", 60 + summaryW + 30, 300);

  // 各 Agent 卡片（步长/高度较旧版收紧，为底部二维码区留空间）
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
    const roast = r.roast.length > 30 ? r.roast.slice(0, 30) + "…" : r.roast;
    ctx.fillText(`“${roast}”`, 184, y + 100);

    ctx.font = "bold 44px sans-serif";
    ctx.fillStyle = r.passed ? "#34d399" : "#f87171";
    ctx.textAlign = "right";
    ctx.fillText(`${r.firstImpressionScore}`, W - 90, y + 62);
    ctx.font = `24px ${FONT}`;
    ctx.fillText(r.passed ? "过" : "未过", W - 90, y + 102);
    ctx.textAlign = "left";

    y += 160;
  }

  // ------------------------------------------------------------------
  // 底部：二维码 + 真实分享 URL + CTA（S2）
  // ------------------------------------------------------------------
  const qrPad = 132; // 白色圆角底座
  const qrPadX = 60;
  const qrPadY = 1176;

  ctx.fillStyle = "#ffffff";
  roundRect(ctx, qrPadX, qrPadY, qrPad, qrPad, 16);
  ctx.fill();

  // 二维码以 2x 生成再缩绘，保证清晰度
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
  ctx.fillText("你的简历能过几关？", textX, 1222);
  ctx.font = `28px ${FONT}`;
  ctx.fillStyle = "#93c5fd";
  ctx.fillText("在 Easy Resume 免费测 →", textX, 1262);
  ctx.font = `20px ${FONT}`;
  ctx.fillStyle = "#94a3b8";
  ctx.fillText(truncateToWidth(ctx, url, W - textX - 60), textX, 1298);

  // 水印：读 window.location.origin（与 shareUrl() 一致），保留免责文案
  const origin =
    typeof window !== "undefined" && window.location.origin
      ? window.location.origin
      : "Easy Resume";
  ctx.font = `22px ${FONT}`;
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fillText(`${origin} · 虚构人格仅供娱乐`, 60, H - 14);

  // S3-3：演示斜向水印（分享图是比链接更直接的社交传播载体，必须可辨识）
  if (snapshot.isDemo) {
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate((-18 * Math.PI) / 180);
    ctx.globalAlpha = 0.1;
    ctx.fillStyle = "#ffffff";
    ctx.font = `bold 64px ${FONT}`;
    ctx.textAlign = "center";
    for (const dy of [-380, 0, 380]) {
      ctx.fillText("演示结果 · 仅供娱乐", 0, dy);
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
