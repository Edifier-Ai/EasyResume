import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { SITE_NAME, SITE_NAME_ZH, SITE_TAGLINE, SITE_FEATURE } from "@/lib/site";

/**
 * 全站默认 OG / Twitter 图（P0 §页面 Metadata）。
 * ImageResponse 动态生成 1200×630，品牌一致、不含任何 PII。
 * 中文用 bundled Noto Sans SC Bold 渲染，避免乱码方块。
 *
 * 放在 app 根段，作为所有未单独覆盖页面的默认社交预览图。
 */

export const alt = `${SITE_NAME} · ${SITE_NAME_ZH} — ${SITE_TAGLINE}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// 模块顶层只读一次字体（构建期/启动期缓存）
const fontBold = await readFile(join(process.cwd(), "public/fonts/NotoSansSC-Bold.otf"));

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "linear-gradient(135deg, #0b1220 0%, #101b33 55%, #0b1220 100%)",
          color: "#f8fafc",
          fontFamily: '"NotoSansSC"',
        }}
      >
        {/* 顶部品牌行 */}
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 16,
              background: "#2563eb",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 34,
              fontWeight: 700,
              color: "white",
            }}
          >
            简
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 34, fontWeight: 700 }}>{SITE_NAME}</div>
            <div style={{ fontSize: 22, color: "#94a3b8", marginTop: 2 }}>{SITE_NAME_ZH}</div>
          </div>
        </div>

        {/* 中部主标语 */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.15, letterSpacing: -1 }}>
            写简历，本该简单
          </div>
          <div style={{ fontSize: 34, color: "#7dd3fc", fontWeight: 700 }}>
            但过筛，需要真话
          </div>
          <div style={{ fontSize: 26, color: "#cbd5e1", marginTop: 6 }}>
            免费在线简历制作 · AI 简历体检 · ATS 优化
          </div>
        </div>

        {/* 底部品类/功能 + 装饰 HR 圆点 */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 24, color: "#94a3b8" }}>
            <span>{SITE_TAGLINE}</span>
            <span style={{ color: "#334155" }}>·</span>
            <span>{SITE_FEATURE}</span>
          </div>
          <div style={{ display: "flex" }}>
            {["🚀", "🐧", "🍊", "🌍", "🏛️"].map((e, i) => (
              <div
                key={i}
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 999,
                  background: "rgba(255,255,255,0.08)",
                  border: "2px solid rgba(255,255,255,0.15)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 26,
                  marginLeft: i === 0 ? 0 : -12,
                }}
              >
                {e}
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [{ name: "NotoSansSC", data: fontBold, style: "normal", weight: 700 }],
    }
  );
}
