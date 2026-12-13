import { AGENTS } from "./agents";
import { SITE_NAME, SITE_NAME_ZH, SITE_URL } from "./site";
import {
  BRAND_ICON_SRC,
  HR_BADGE_SPECS,
  hrAvatarPngSrc,
  loadBrowserImage,
} from "./brand-assets";
import {
  CHECKUP_DIMENSION_LABELS,
  getShareToneCopy,
  type ExtendedShareSnapshot,
  type ShareKind,
  type ShareRoastLevel,
} from "./share";

/**
 * 首筛与本地体检结果分享卡片（竖版 1080×1350，Canvas 生成 PNG，零服务器成本）。
 *
 * 根据犀利度（温和 / 标准 / 犀利）与分享类型（首筛 / 本地体检卡）动态调整标语与摘要，
 * 温和模式禁用“毒舌”，预览/示例态始终带“效果预览（未调用模型）· 示例”角标与水印。
 */

const W = 1080;
const H = 1350;
const FONT = "'PingFang SC','Microsoft YaHei',sans-serif";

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
  ctx.lineWidth = 5;
  ctx.stroke();
}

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

function hexPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  const pts: [number, number][] = [
    [0, -0.8929],
    [0.7813, -0.4464],
    [0.7813, 0.4464],
    [0, 0.8929],
    [-0.7813, 0.4464],
    [-0.7813, -0.4464],
  ];
  ctx.beginPath();
  pts.forEach(([dx, dy], i) => {
    const x = cx + dx * r;
    const y = cy + dy * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

function drawMotif(
  ctx: CanvasRenderingContext2D,
  agentId: string,
  cx: number,
  cy: number,
  r: number,
  accent: string,
  hi: string
) {
  const u = r / 32;
  const X = (svgX: number) => cx + (svgX - 32) * u;
  const Y = (svgY: number) => cy + (svgY - 32) * u;
  const L = (svgLen: number) => svgLen * u;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  switch (agentId) {
    case "universe-factory": {
      ctx.strokeStyle = hi;
      ctx.lineWidth = L(1.6);
      ctx.beginPath();
      ctx.ellipse(X(32), Y(26), L(13), L(5.5), (-18 * Math.PI) / 180, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = accent;
      ctx.lineWidth = L(2.6);
      ctx.beginPath();
      ctx.moveTo(X(22), Y(32));
      ctx.lineTo(X(30), Y(24));
      ctx.lineTo(X(34), Y(28));
      ctx.lineTo(X(42), Y(18));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(X(37), Y(18));
      ctx.lineTo(X(42), Y(18));
      ctx.lineTo(X(42), Y(23));
      ctx.stroke();
      break;
    }
    case "penguin-factory": {
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.9;
      for (const [x, y, rr] of [
        [23, 28, 6.5],
        [41, 28, 6.5],
      ] as const) {
        ctx.beginPath();
        ctx.arc(X(x), Y(y), L(rr), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = hi;
      ctx.beginPath();
      ctx.arc(X(32), Y(21), L(7.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = hi;
      ctx.lineWidth = L(1.6);
      ctx.beginPath();
      ctx.moveTo(X(23), Y(34.5));
      ctx.quadraticCurveTo(X(32), Y(40), X(41), Y(34.5));
      ctx.stroke();
      break;
    }
    case "orange-factory": {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(X(32), Y(15));
      ctx.bezierCurveTo(X(36.5), Y(20.5), X(40), Y(23.5), X(40), Y(29));
      ctx.arc(X(32), Y(29), L(8), 0, Math.PI, false);
      ctx.bezierCurveTo(X(24), Y(23.5), X(27.5), Y(20.5), X(32), Y(15));
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = hi;
      ctx.beginPath();
      ctx.moveTo(X(32), Y(22));
      ctx.bezierCurveTo(X(34.2), Y(24.8), X(36), Y(26.4), X(36), Y(29.6));
      ctx.arc(X(32), Y(29.6), L(4), 0, Math.PI, false);
      ctx.bezierCurveTo(X(28), Y(26.4), X(29.8), Y(24.8), X(32), Y(22));
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "foreign-capital": {
      ctx.strokeStyle = accent;
      ctx.lineWidth = L(2.2);
      ctx.beginPath();
      ctx.arc(X(32), Y(27), L(11), 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = hi;
      ctx.lineWidth = L(1.4);
      ctx.beginPath();
      ctx.ellipse(X(32), Y(27), L(5), L(11), 0, 0, Math.PI * 2);
      ctx.stroke();
      for (const yy of [23.2, 30.8]) {
        ctx.beginPath();
        ctx.moveTo(X(21.8), Y(yy));
        ctx.lineTo(X(42.2), Y(yy));
        ctx.stroke();
      }
      break;
    }
    case "system-factory": {
      ctx.strokeStyle = accent;
      ctx.lineWidth = L(2.2);
      ctx.beginPath();
      ctx.moveTo(X(32), Y(14));
      ctx.lineTo(X(43), Y(18));
      ctx.lineTo(X(43), Y(27));
      ctx.bezierCurveTo(X(43), Y(33.5), X(38.5), Y(37.8), X(32), Y(40));
      ctx.bezierCurveTo(X(25.5), Y(37.8), X(21), Y(33.5), X(21), Y(27));
      ctx.lineTo(X(21), Y(18));
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = accent;
      roundRect(ctx, X(29.4), Y(20), L(5.2), L(13), L(1.2));
      ctx.fill();
      ctx.strokeStyle = hi;
      ctx.lineWidth = L(1.6);
      for (const [x1, x2] of [
        [25, 29],
        [35, 39],
      ] as const) {
        ctx.beginPath();
        ctx.moveTo(X(x1), Y(24.5));
        ctx.lineTo(X(x2), Y(24.5));
        ctx.stroke();
      }
      break;
    }
  }

  ctx.fillStyle = hi;
  ctx.font = `700 ${L(11)}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(HR_BADGE_SPECS[agentId]?.glyph ?? "", X(32), Y(53.5));
  ctx.textAlign = "left";
}

export function drawBadge(
  ctx: CanvasRenderingContext2D,
  agentId: string,
  cx: number,
  cy: number,
  r: number
) {
  const spec = HR_BADGE_SPECS[agentId] ?? {
    accent: "#94a3b8",
    bg: "#1e293b",
    hi: "#cbd5e1",
    glyph: "",
  };
  hexPath(ctx, cx, cy, r);
  ctx.fillStyle = spec.bg;
  ctx.fill();
  hexPath(ctx, cx, cy, r * 0.875);
  ctx.strokeStyle = spec.accent;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = Math.max(2, r * 0.047);
  ctx.stroke();
  ctx.globalAlpha = 1;
  drawMotif(ctx, agentId, cx, cy, r, spec.accent, spec.hi);
}

/** 根据犀利度挑选代表评语：温和模式优先选高分鼓励或建设性意见；犀利/标准模式选最低分重点提醒 */
export function pickFeaturedQuote(
  snapshot: ExtendedShareSnapshot,
  roastLevel?: ShareRoastLevel
): string {
  if (snapshot.shareKind === "checkup" && snapshot.checkupSummary) {
    return snapshot.checkupSummary.highlights?.[0] ?? "";
  }
  const level = roastLevel ?? snapshot.roastLevel ?? "standard";
  const sorted = [...snapshot.results].sort(
    (a, b) => a.firstImpressionScore - b.firstImpressionScore
  );
  if (level === "mild") {
    const passed = sorted.filter((r) => r.passed);
    return (passed[passed.length - 1] ?? sorted[sorted.length - 1])?.roast ?? "";
  }
  const failed = sorted.filter((r) => !r.passed);
  return (failed[0] ?? sorted[0])?.roast ?? "";
}

export interface ScreeningCardOptions {
  /** 已发布分享链接 → 底部画真实二维码；不传 → 画首页入口二维码 */
  url?: string;
  /** 点评犀利度（温和/标准/犀利），优先覆盖 snapshot.roastLevel */
  roastLevel?: ShareRoastLevel;
}

export async function generateScreeningCard(
  snapshot: ExtendedShareSnapshot,
  options?: ScreeningCardOptions
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  const shareKind: ShareKind =
    snapshot.shareKind ??
    (snapshot.checkupSummary && snapshot.results.length === 0 ? "checkup" : "screening");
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

  // 顶部品牌
  ctx.save();
  roundRect(ctx, 60, 54, 64, 64, 15);
  ctx.clip();
  ctx.drawImage(brandImage, 60, 54, 64, 64);
  ctx.restore();
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText(`${SITE_NAME} · ${SITE_NAME_ZH}`, 144, 94);
  ctx.font = `26px ${FONT}`;
  ctx.fillStyle = "#94a3b8";
  ctx.fillText("免费在线简历制作 · AI 简历陪练", 144, 132);

  // 效果预览 / 示例角标
  if (isPreview) {
    const label = tone.previewBadge;
    ctx.font = `bold 22px ${FONT}`;
    const pw = ctx.measureText(label).width + 36;
    ctx.fillStyle = "rgba(251,191,36,0.16)";
    roundRect(ctx, 60, 158, pw, 42, 21);
    ctx.fill();
    ctx.strokeStyle = "rgba(251,191,36,0.5)";
    ctx.lineWidth = 2;
    roundRect(ctx, 60, 158, pw, 42, 21);
    ctx.stroke();
    ctx.fillStyle = "#fbbf24";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 78, 179);
    ctx.textBaseline = "alphabetic";
  }

  // 主标题
  ctx.fillStyle = "#e2e8f0";
  ctx.font = `bold 50px ${FONT}`;
  ctx.fillText(truncateToWidth(ctx, tone.cardTitle, W - 120), 60, isPreview ? 268 : 250);

  if (shareKind === "checkup" && snapshot.checkupSummary) {
    const cs = snapshot.checkupSummary;
    const scoreStr = `${cs.total}`;
    ctx.font = `bold 200px ${FONT}`;
    ctx.fillStyle = "#38bdf8";
    ctx.fillText(scoreStr, 60, 480);
    const sw = ctx.measureText(scoreStr).width;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillStyle = "#64748b";
    ctx.fillText("/ 100", 72 + sw, 480);
    const slashW = ctx.measureText("/ 100").width;
    ctx.font = `30px ${FONT}`;
    ctx.fillStyle = "#cbd5e1";
    ctx.fillText("本地体检分", 94 + sw + slashW, 470);

    // 七维得分网格（2 列）
    const dims = cs.dimensions.slice(0, 7);
    const colW = (W - 144) / 2;
    dims.forEach((dim, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 60 + col * (colW + 24);
      const y = 540 + row * 94;
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      roundRect(ctx, x, y, colW, 78, 16);
      ctx.fill();
      const label = dim.label || CHECKUP_DIMENSION_LABELS[dim.dimension] || dim.dimension;
      ctx.fillStyle = "#e2e8f0";
      ctx.font = `bold 26px ${FONT}`;
      ctx.fillText(label, x + 22, y + 48);
      ctx.textAlign = "right";
      ctx.fillStyle = dim.score >= 80 ? "#34d399" : dim.score >= 60 ? "#fbbf24" : "#f87171";
      ctx.fillText(`${dim.score} 分`, x + colW - 22, y + 48);
      ctx.textAlign = "left";
    });
  } else {
    const passStr = `${snapshot.passCount}`;
    ctx.font = `bold 210px ${FONT}`;
    ctx.fillStyle = "#6d7cff";
    ctx.fillText(passStr, 60, 480);
    const passW = ctx.measureText(passStr).width;
    ctx.font = `bold 72px ${FONT}`;
    ctx.fillStyle = "#64748b";
    ctx.fillText(`/ ${snapshot.total}`, 70 + passW, 480);
    const slashW = ctx.measureText(`/ ${snapshot.total}`).width;
    ctx.font = `30px ${FONT}`;
    ctx.fillStyle = "#cbd5e1";
    ctx.fillText("个视角通过首筛", 90 + passW + slashW, 470);

    // 5 枚徽章横排
    const badgeR = 76;
    const badgeY = 660;
    const margin = 60;
    const step = (W - margin * 2) / AGENTS.length;
    const resultsByAgent = new Map(snapshot.results.map((r) => [r.agentId, r] as const));
    for (let i = 0; i < AGENTS.length; i++) {
      const agent = AGENTS[i];
      const r = resultsByAgent.get(agent.id);
      const cx = margin + step * i + step / 2;
      const dimmed = !r || !r.passed;
      ctx.save();
      if (dimmed) ctx.globalAlpha = r ? 0.45 : 0.25;
      const avatarImage = avatarImages.get(agent.id);
      if (avatarImage) {
        drawRoundImage(ctx, avatarImage, cx, badgeY, badgeR, agent.accentColor ?? "#94a3b8");
      }
      ctx.restore();

      const statusY = badgeY + badgeR + 42;
      ctx.font = `bold 30px ${FONT}`;
      ctx.textAlign = "center";
      if (r) {
        ctx.fillStyle = r.passed ? "#34d399" : "#f87171";
        ctx.fillText(r.passed ? "过" : "未过", cx, statusY);
        ctx.font = `26px ${FONT}`;
        ctx.fillStyle = "#94a3b8";
        ctx.fillText(`${r.firstImpressionScore} 分`, cx, statusY + 40);
      } else {
        ctx.fillStyle = "#64748b";
        ctx.fillText("已隐藏", cx, statusY);
      }
      ctx.textAlign = "left";
    }
  }

  // 代表评语 / 摘要摘录
  const quote = pickFeaturedQuote(snapshot, roastLevel);
  if (quote) {
    const quoteY = 920;
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    roundRect(ctx, 60, quoteY, W - 120, 170, 20);
    ctx.fill();
    ctx.fillStyle = "#94a3b8";
    ctx.font = `22px ${FONT}`;
    ctx.fillText(tone.quoteLabel, 92, quoteY + 38);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = `30px ${FONT}`;
    const maxW = W - 120 - 80;
    let line1 = `「${quote}」`;
    let line2 = "";
    while (ctx.measureText(line1).width > maxW && line1.length > 1) {
      const cut = Math.max(1, Math.floor(line1.length * (maxW / ctx.measureText(line1).width)) - 1);
      line2 = line1.slice(cut) + line2;
      line1 = line1.slice(0, cut);
    }
    if (line2) {
      while (ctx.measureText(line2).width > maxW && line2.length > 1) {
        line2 = line2.slice(0, -1);
      }
      if (line2.length < quote.length + 2 - line1.length) line2 = line2.slice(0, -1) + "…";
      ctx.fillText(line1, 92, quoteY + 86);
      ctx.fillText(line2, 92, quoteY + 134);
    } else {
      ctx.fillText(line1, 92, quoteY + 104);
    }
  }

  // 底部：二维码 + 链接 + CTA
  const linkUrl = options?.url ?? SITE_URL;
  const qrPad = 140;
  const qrX = 60;
  const qrY = H - 60 - qrPad - 24;
  ctx.fillStyle = "#ffffff";
  roundRect(ctx, qrX, qrY, qrPad, qrPad, 16);
  ctx.fill();
  const QRCode = (await import("qrcode")).default;
  const qrCanvas = document.createElement("canvas");
  await QRCode.toCanvas(qrCanvas, linkUrl, {
    width: (qrPad - 20) * 2,
    margin: 0,
    color: { dark: "#0f172a", light: "#ffffff" },
  });
  ctx.drawImage(qrCanvas, qrX + 10, qrY + 10, qrPad - 20, qrPad - 20);

  const textX = qrX + qrPad + 32;
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold 36px ${FONT}`;
  ctx.fillText("你的简历能拿多少分？", textX, qrY + 52);
  ctx.font = `28px ${FONT}`;
  ctx.fillStyle = "#93c5fd";
  ctx.fillText(`${tone.ctaLabel} →`, textX, qrY + 96);
  ctx.font = `22px ${FONT}`;
  ctx.fillStyle = "#94a3b8";
  ctx.fillText(truncateToWidth(ctx, linkUrl, W - textX - 60), textX, qrY + 132);

  const origin =
    typeof window !== "undefined" && window.location.origin
      ? window.location.origin
      : SITE_URL;
  ctx.font = `20px ${FONT}`;
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fillText(`${origin} · 模拟视角仅供参考`, 60, H - 14);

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
      else reject(new Error("生成分享卡片失败"));
    }, "image/png");
  });
}
