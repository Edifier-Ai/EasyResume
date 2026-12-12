import type { MetadataRoute } from "next";
import { SITE_NAME, SITE_NAME_ZH, SITE_DESCRIPTION } from "@/lib/site";

/**
 * PWA manifest（P0 品牌图标系统）。
 * 口径经 lib/site.ts SSOT 统一；theme/background 与 OG 图同色系（品牌蓝 + 深海军蓝）。
 * icons 复用 ImageGen 品牌产物：icon.png（512 PNG）+ apple-icon.png（180 PNG）+
 * favicon.ico（兜底）。启动页走首页（Local First：未登录即可用）。
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE_NAME} · ${SITE_NAME_ZH}`,
    short_name: SITE_NAME,
    description: SITE_DESCRIPTION,
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#0b1220",
    theme_color: "#2563eb",
    lang: "zh-CN",
    categories: ["productivity", "utilities"],
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/apple-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
