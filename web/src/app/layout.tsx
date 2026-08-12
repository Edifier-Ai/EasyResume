import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { PublicPageViewBeacon } from "@/components/analytics/PublicPageViewBeacon";
import { Providers } from "@/components/providers";
import { OfflineBanner } from "@/components/shared/OfflineBanner";
import { JsonLd, organizationJsonLd, websiteJsonLd } from "@/lib/jsonld";
import {
  SITE_URL,
  SITE_NAME,
  SITE_NAME_ZH,
  SITE_DESCRIPTION,
  SITE_KEYWORDS,
  SITE_OG_IMAGE,
  SITE_AUTHOR,
} from "@/lib/site";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

/**
 * 根 metadata（P0 §Canonical / §页面 Metadata）。
 *
 * - metadataBase：所有相对 canonical / OG URL 的归一基准，统一
 *   「HTTPS + 正式域名 + 无尾斜杠」，防重复 URL。
 * - 这里给出全站默认 OG / Twitter；各公开页用 seoPage() 覆盖标题与描述，
 *   私密页用 noindexPage() 关闭索引。
 */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} · ${SITE_NAME_ZH}`,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: SITE_KEYWORDS,
  authors: [{ name: SITE_AUTHOR }],
  creator: SITE_AUTHOR,
  publisher: SITE_NAME,
  // ImageGen 品牌图标经 file convention 自动注入；此处显式声明尺寸与旧浏览器兜底。
  icons: {
    icon: [
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: { url: "/apple-icon.png", type: "image/png", sizes: "180x180" },
  },
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: `${SITE_NAME} · ${SITE_NAME_ZH}`,
    description: SITE_DESCRIPTION,
    url: "/",
    siteName: `${SITE_NAME} · ${SITE_NAME_ZH}`,
    type: "website",
    locale: "zh_CN",
    images: [
      {
        url: SITE_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: `${SITE_NAME} · Local First AI 简历陪练`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} · ${SITE_NAME_ZH}`,
    description: SITE_DESCRIPTION,
    images: [SITE_OG_IMAGE],
  },
  /**
   * 百度/移动端专属 meta（SEO §搜索引擎适配）。
   * `other` 只产出 `<meta name=...>`；`http-equiv="Cache-Control"`（防百度转码）
   * metadata API 不支持，见下方 RootLayout 的原生 <head> 注入。
   * baidu-site-verification：备案后在百度搜索资源平台验证站点（HTML 标签方式），
   * 把 content 值配进环境变量 BAIDU_SITE_VERIFICATION 即自动输出；未配置时
   * 不渲染该标签（默认未启用）。与主动推送脚手架配套，见 docs/deploy/baidu-seo.md。
   */
  other: {
    "applicable-device": "pc,mobile",
    MobileOptimized: "width",
    ...(process.env.BAIDU_SITE_VERIFICATION
      ? { "baidu-site-verification": process.env.BAIDU_SITE_VERIFICATION }
      : {}),
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="zh-CN"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        {/*
          防百度转码（SEO §搜索引擎适配）。metadata `other` 不支持 http-equiv，
          按 Next 16 App Router 约定在根 layout 的 <head> 直接渲染原生 meta。
          React 的 httpEquiv 属性渲染为 http-equiv。
        */}
        <meta httpEquiv="Cache-Control" content="no-transform" />
        <meta httpEquiv="Cache-Control" content="no-siteapp" />
        {/* 全站 JSON-LD：Organization + WebSite（品牌/站点实体识别，GEO） */}
        <JsonLd data={{ "@graph": [organizationJsonLd(), websiteJsonLd()] }} />
        <Script id="baidu-analytics" strategy="beforeInteractive">
          {`
            var _hmt = _hmt || [];
            (function() {
              var hm = document.createElement("script");
              hm.src = "https://hm.baidu.com/hm.js?18a36571df3afce699ade1dab6d3b8c1";
              hm.referrerPolicy = "strict-origin-when-cross-origin";
              var s = document.getElementsByTagName("script")[0];
              s.parentNode.insertBefore(hm, s);
            })();
          `}
        </Script>
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <Providers>
          {/* F8-5：断网全局横幅（online/offline 监听，在线时不渲染） */}
          <OfflineBanner />
          {children}
        </Providers>
        <PublicPageViewBeacon />
      </body>
    </html>
  );
}
