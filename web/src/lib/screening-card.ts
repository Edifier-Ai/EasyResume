import type { ShareSnapshot } from "./types";
import { AGENTS } from "./agents";
import { SITE_NAME, SITE_NAME_ZH, SITE_URL } from "./site";
import {
  BRAND_ICON_SRC,
  HR_BADGE_SPECS,
  hrAvatarPngSrc,
  loadBrowserImage,
} from "./brand-assets";

/**
 * 首筛结果分享卡片（竖版 1080×1350，canvas 生成 PNG，零服务器成本）。
 *
 * 与 lib/share.ts 的 generateShareImage（横排详情战报）互补：
 * 这张是「社交传播封面卡」——只画结果与人格徽章，不画简历正文（无 PII）：
 *   顶部品牌 → 「我被 5 位大厂 HR 筛了一遍」→ 大字号 X/5 通过
 *   → 5 枚 ImageGen 人格头像横排（各带 过/未过 态）→ 最毒一句点评摘录
 *   → 底部链接 + 二维码（有已发布 url 时画真二维码，否则画首页入口）。
 *
 * 品牌与人格图片均读取 public/brand 下的同源静态资源，保持站内与分享卡一致。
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

/** 六边形徽章路径：以 (cx,cy) 为中心、外接圆半径 r（对应 SVG viewBox 64 中 r=32） */
function hexPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  // SVG 顶点（中心 32,32，r 由 (3.5→60.5) 推出）：上 (32,3.5)，右上 (57,17.75)…
  const pts: [number, number][] = [
    [0, -0.8929], // (32, 3.5)
    [0.7813, -0.4464], // (57, 17.75)
    [0.7813, 0.4464], // (57, 46.25)
    [0, 0.8929], // (32, 60.5)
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

/**
 * 徽章母题的 canvas 版（与 HrAvatar SVG 同一套几何，按比例换算）。
 * 输入：徽章中心 (cx,cy)、外接圆半径 r（SVG 中 r=32）、配色。
 */
function drawMotif(
  ctx: CanvasRenderingContext2D,
  agentId: string,
  cx: number,
  cy: number,
  r: number,
  accent: string,
  hi: string
) {
  const u = r / 32; // SVG 64 视窗 → 任意尺寸的换算单位
  const X = (svgX: number) => cx + (svgX - 32) * u;
  const Y = (svgY: number) => cy + (svgY - 32) * u;
  const L = (svgLen: number) => svgLen * u;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  switch (agentId) {
    case "universe-factory": {
      // 轨道环（旋转椭圆）+ 上升箭头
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
      // 三座相连圆顶 + 底部连线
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
      // 火焰双层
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
      // 经纬环球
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
      // 盾形 + 中轴立柱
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

  // 首字缀于徽章底部（与 SVG 一致）
  ctx.fillStyle = hi;
  ctx.font = `700 ${L(11)}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(HR_BADGE_SPECS[agentId]?.glyph ?? "", X(32), Y(53.5));
  ctx.textAlign = "left";
}

/** 绘制一枚完整徽章（深底六边形 + 内描边 + 母题 + 首字） */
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

/** 最毒点评摘录：取未通过里分数最低的一条；全过时取分数最低的一条 */
function pickSharpestRoast(snapshot: ShareSnapshot): string {
  const sorted = [...snapshot.results].sort(
    (a, b) => a.firstImpressionScore - b.firstImpressionScore
  );
  const failed = sorted.filter((r) => !r.passed);
  return (failed[0] ?? sorted[0])?.roast ?? "";
}

export interface ScreeningCardOptions {
  /**
   * 已发布分享链接（ShareDialog 发布后传入）→ 底部画真实二维码；
   * 不传（结果页直接生成）→ 画首页入口二维码与链接文本。
   */
  url?: string;
}

export async function generateScreeningCard(
  snapshot: ShareSnapshot,
  options?: ScreeningCardOptions
): Promise<Blob> {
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

  // 背景：深 slate 渐变（与分享图 / 分享页同族）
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
  ctx.fillText("Local First AI 简历陪练", 144, 132);

  // 演示角标（右上角，与分享图同规）
  if (snapshot.isDemo) {
    const label = "演示结果 · 仅供娱乐";
    ctx.font = `bold 22px ${FONT}`;
    const pw = ctx.measureText(label).width + 36;
    ctx.fillStyle = "rgba(251,191,36,0.16)";
    roundRect(ctx, W - 60 - pw, 70, pw, 42, 21);
    ctx.fill();
    ctx.strokeStyle = "rgba(251,191,36,0.5)";
    ctx.lineWidth = 2;
    roundRect(ctx, W - 60 - pw, 70, pw, 42, 21);
    ctx.stroke();
    ctx.fillStyle = "#fbbf24";
    ctx.textBaseline = "middle";
    ctx.fillText(label, W - 60 - pw + 18, 70 + 22);
    ctx.textBaseline = "alphabetic";
  }

  // 主标题 + 大通过数
  ctx.fillStyle = "#e2e8f0";
  ctx.font = `bold 54px ${FONT}`;
  ctx.fillText("我被 5 位大厂 HR 筛了一遍", 60, 250);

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
  ctx.fillText("位 HR 通过初筛", 90 + passW + slashW, 470);

  // 5 枚徽章横排（严格按 AGENTS 顺序匹配 agentId，隐藏某位时绝不重复绘制同一头像）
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

    // 状态点 + 分数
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

  // 最毒一句点评摘录（引用条）
  const roast = pickSharpestRoast(snapshot);
  if (roast) {
    const quoteY = 880;
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    roundRect(ctx, 60, quoteY, W - 120, 190, 20);
    ctx.fill();
    ctx.fillStyle = "#6d7cff";
    ctx.font = `bold 60px ${FONT}`;
    ctx.fillText("“", 88, quoteY + 78);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = `32px ${FONT}`;
    // 两行手工换行（Canvas 无自动换行）
    const maxW = W - 120 - 120;
    let line1 = roast;
    let line2 = "";
    while (ctx.measureText(line1).width > maxW && line1.length > 1) {
      const cut = Math.floor(line1.length * (maxW / ctx.measureText(line1).width)) - 1;
      line2 = line1.slice(cut) + line2;
      line1 = line1.slice(0, cut);
    }
    if (line2) {
      while (ctx.measureText(line2).width > maxW && line2.length > 1) {
        line2 = line2.slice(0, -1);
      }
      if (line2.length < roast.length - line1.length) line2 = line2.slice(0, -1) + "…";
      ctx.fillText(line1, 150, quoteY + 80);
      ctx.fillText(line2, 150, quoteY + 132);
    } else {
      ctx.fillText(line1, 150, quoteY + 108);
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
  ctx.fillText("你的简历能过几关？", textX, qrY + 52);
  ctx.font = `28px ${FONT}`;
  ctx.fillStyle = "#93c5fd";
  ctx.fillText("本地体检开箱免费 · 配置 API 体验 5 种招聘视角首筛 →", textX, qrY + 96);
  ctx.font = `22px ${FONT}`;
  ctx.fillStyle = "#94a3b8";
  ctx.fillText(truncateToWidth(ctx, linkUrl, W - textX - 60), textX, qrY + 132);

  // 水印 + 免责
  const origin =
    typeof window !== "undefined" && window.location.origin
      ? window.location.origin
      : SITE_URL;
  ctx.font = `20px ${FONT}`;
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fillText(`${origin} · 虚构人格仅供娱乐`, 60, H - 14);

  // 演示斜向水印（同分享图）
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
      else reject(new Error("生成分享卡片失败"));
    }, "image/png");
  });
}
