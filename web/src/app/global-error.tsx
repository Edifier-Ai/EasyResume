"use client";

import { useEffect } from "react";

/**
 * F8-4：根 layout 自身出错时的最后防线（Client Component 约定）。
 * 注意：global-error 会替换整个根 layout，不加载 globals.css / 主题，
 * 因此样式全部内联，用系统 color-scheme 适配深浅色；导航用原生 <a>。
 */
export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="zh-CN" style={{ colorScheme: "light dark" }}>
      <title>出了点问题 · Easy Resume</title>
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily:
            "'Noto Sans SC','PingFang SC','Microsoft YaHei',system-ui,sans-serif",
          background: "Canvas",
          color: "CanvasText",
          textAlign: "center",
          padding: "24px",
        }}
      >
        <main style={{ maxWidth: 420 }}>
          <p style={{ fontSize: 40, lineHeight: 1, margin: 0 }}>😵</p>
          <h1 style={{ fontSize: 20, marginTop: 16, marginBottom: 8 }}>
            出了点问题
          </h1>
          <p
            style={{
              fontSize: 14,
              lineHeight: 1.7,
              opacity: 0.75,
              margin: 0,
            }}
          >
            别慌——你的简历数据都保存在浏览器本地，不会因为这个错误丢一个字。
            先重试一次，多半就能缓过来。
          </p>
          <div
            style={{
              marginTop: 24,
              display: "flex",
              gap: 8,
              justifyContent: "center",
              flexWrap: "wrap",
            }}
          >
            <button
              onClick={() => retry()}
              style={{
                padding: "6px 16px",
                borderRadius: 8,
                border: "1px solid transparent",
                background: "#2563eb",
                color: "#fff",
                fontSize: 14,
                cursor: "pointer",
              }}
            >
              重试
            </button>
            <a
              href="/dashboard"
              style={{
                padding: "6px 16px",
                borderRadius: 8,
                border: "1px solid color-mix(in oklab, CanvasText 25%, transparent)",
                color: "inherit",
                fontSize: 14,
                textDecoration: "none",
              }}
            >
              回我的简历
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
