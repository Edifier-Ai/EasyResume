import { customAlphabet } from "nanoid";
import type { Resume, ScreeningReport, ShareSnapshot } from "./types";
import { AGENTS } from "./agents";

/**
 * 分享（Epic 4，增长引擎）。
 * 分享内容脱敏：只含各 Agent 评语 + 关键词 + 分数 + 通过结果，
 * 不含完整简历正文，默认隐藏姓名等基础信息。
 */

const codeAlphabet = "abcdefghijkmnpqrstuvwxyz23456789";
const makeCode = customAlphabet(codeAlphabet, 6);

export function createShareCode(): string {
  return makeCode();
}

export function buildShareSnapshot(
  report: ScreeningReport,
  resume?: Resume
): ShareSnapshot {
  const now = Date.now();
  const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
  return {
    code: createShareCode(),
    results: report.results, // 仅评语/关键词/分数/通过结果，无简历正文
    // 默认隐藏姓名（E4.2）
    resumeName: undefined,
    passCount: report.results.filter((r) => r.passed).length,
    total: report.results.length,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + THIRTY_DAYS).toISOString(),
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

export function generateShareImage(snapshot: ShareSnapshot): Promise<Blob> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // 背景
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#0f172a");
  grad.addColorStop(1, "#1e293b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // 标题
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 52px 'PingFang SC','Microsoft YaHei',sans-serif";
  ctx.fillText("我的简历，被 5 位大厂 HR 毒舌了", 60, 110);

  ctx.font = "28px 'PingFang SC','Microsoft YaHei',sans-serif";
  ctx.fillStyle = "#94a3b8";
  ctx.fillText("Easy Resume · 六秒首筛", 60, 160);

  // 通过汇总
  ctx.font = "bold 96px 'PingFang SC','Microsoft YaHei',sans-serif";
  ctx.fillStyle = "#2563eb";
  ctx.fillText(`${snapshot.passCount}/${snapshot.total}`, 60, 300);
  ctx.font = "30px 'PingFang SC','Microsoft YaHei',sans-serif";
  ctx.fillStyle = "#cbd5e1";
  ctx.fillText("通过初筛", 60 + ctx.measureText(`${snapshot.passCount}/${snapshot.total}  `).width + 40, 300);

  // 各 Agent 卡片
  let y = 380;
  for (const r of snapshot.results) {
    const agent = AGENTS.find((a) => a.id === r.agentId);
    if (!agent) continue;

    ctx.fillStyle = "rgba(255,255,255,0.06)";
    roundRect(ctx, 60, y, W - 120, 150, 20);
    ctx.fill();

    ctx.font = "44px sans-serif";
    ctx.fillText(agent.avatar, 90, y + 70);

    ctx.font = "bold 30px 'PingFang SC','Microsoft YaHei',sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(agent.displayName, 170, y + 60);

    ctx.font = "26px 'PingFang SC','Microsoft YaHei',sans-serif";
    ctx.fillStyle = "#94a3b8";
    const roast = r.roast.length > 30 ? r.roast.slice(0, 30) + "…" : r.roast;
    ctx.fillText(`“${roast}”`, 170, y + 105);

    ctx.font = "bold 44px sans-serif";
    ctx.fillStyle = r.passed ? "#34d399" : "#f87171";
    ctx.textAlign = "right";
    ctx.fillText(`${r.firstImpressionScore}`, W - 90, y + 70);
    ctx.font = "24px 'PingFang SC','Microsoft YaHei',sans-serif";
    ctx.fillText(r.passed ? "过" : "未过", W - 90, y + 110);
    ctx.textAlign = "left";

    y += 170;
  }

  // CTA + 水印
  ctx.fillStyle = "#2563eb";
  roundRect(ctx, 60, H - 150, W - 120, 90, 16);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 34px 'PingFang SC','Microsoft YaHei',sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("你的简历能过几关？在 Easy Resume 免费测 →", W / 2, H - 92);
  ctx.textAlign = "left";

  ctx.font = "22px sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fillText("easyresume.app · 虚构人格仅供娱乐", 60, H - 30);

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
