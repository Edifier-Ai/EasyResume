import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { OfflineBanner } from "@/components/shared/OfflineBanner";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Easy Resume · AI简历大师",
    template: "%s · Easy Resume",
  },
  description:
    "隐私优先（Local First）的 AI 简历陪练：先体检，再让 5 位「大厂 HR」帮你挑刺。写简历，本该这么简单——但过筛，需要真话。",
  keywords: ["简历", "简历编辑器", "AI 简历", "简历体检", "HR 首筛", "Easy Resume"],
  openGraph: {
    title: "Easy Resume · AI简历大师",
    description:
      "隐私优先的 AI 简历陪练：先体检，再让 5 位「大厂 HR」帮你挑刺。",
    type: "website",
    locale: "zh_CN",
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
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <Providers>
          {/* F8-5：断网全局横幅（online/offline 监听，在线时不渲染） */}
          <OfflineBanner />
          {children}
        </Providers>
      </body>
    </html>
  );
}
