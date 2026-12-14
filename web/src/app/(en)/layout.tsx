import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "@/app/globals.css";
import { PostHogTracker } from "@/components/analytics/PostHogTracker";
import { PublicPageViewBeacon } from "@/components/analytics/PublicPageViewBeacon";
import { Providers } from "@/components/providers";
import { EnSiteFooter, EnSiteHeader } from "@/components/en/EnChrome";
import { JsonLd } from "@/lib/jsonld";
import {
  GLOBAL_SITE_DESCRIPTION,
  GLOBAL_SITE_NAME,
  GLOBAL_SITE_TAGLINE,
  GLOBAL_SITE_URL,
  SITE_REPO_URL,
  SITE_URL,
} from "@/lib/site";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(GLOBAL_SITE_URL),
  title: {
    default: `${GLOBAL_SITE_NAME} · ${GLOBAL_SITE_TAGLINE}`,
    template: `%s · ${GLOBAL_SITE_NAME}`,
  },
  description: GLOBAL_SITE_DESCRIPTION,
  authors: [{ name: "Easy Resume Team" }],
  creator: "Easy Resume Team",
  publisher: GLOBAL_SITE_NAME,
  icons: {
    icon: [
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: { url: "/apple-icon.png", type: "image/png", sizes: "180x180" },
  },
  openGraph: {
    title: `${GLOBAL_SITE_NAME} · ${GLOBAL_SITE_TAGLINE}`,
    description: GLOBAL_SITE_DESCRIPTION,
    url: `${GLOBAL_SITE_URL}/`,
    siteName: GLOBAL_SITE_NAME,
    type: "website",
    locale: "en_US",
    images: [
      {
        url: `${GLOBAL_SITE_URL}/opengraph-image.png`,
        width: 1200,
        height: 630,
        alt: `${GLOBAL_SITE_NAME} · ${GLOBAL_SITE_TAGLINE}`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${GLOBAL_SITE_NAME} · ${GLOBAL_SITE_TAGLINE}`,
    description: GLOBAL_SITE_DESCRIPTION,
    images: [`${GLOBAL_SITE_URL}/opengraph-image.png`],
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

/**
 * Dedicated Global English root document (en.esaylab.com).
 * Deliberately excludes third-party China analytics (hm.baidu.com) for zero-latency
 * global loading and strict local-first privacy.
 */
export default function EnRootLayout({ children }: { children: React.ReactNode }) {
  const orgAndSite = {
    "@graph": [
      {
        "@context": "https://schema.org",
        "@type": "Organization",
        name: GLOBAL_SITE_NAME,
        url: GLOBAL_SITE_URL,
        logo: `${GLOBAL_SITE_URL}/opengraph-image.png`,
        slogan: GLOBAL_SITE_TAGLINE,
        description: GLOBAL_SITE_DESCRIPTION,
        sameAs: [SITE_REPO_URL, SITE_URL],
      },
      {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: GLOBAL_SITE_NAME,
        url: GLOBAL_SITE_URL,
        inLanguage: "en",
        publisher: { "@type": "Organization", name: GLOBAL_SITE_NAME },
      },
    ],
  };

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <JsonLd data={orgAndSite} />
      </head>
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <Providers>
          <div className="flex min-h-screen flex-col">
            <EnSiteHeader />
            <main className="flex-1">{children}</main>
            <EnSiteFooter />
          </div>
        </Providers>
        <PublicPageViewBeacon />
        <PostHogTracker />
      </body>
    </html>
  );
}
