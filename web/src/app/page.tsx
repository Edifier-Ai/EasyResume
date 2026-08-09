import type { Metadata } from "next";
import { Hero } from "@/components/home/landing/Hero";
import { Features } from "@/components/home/landing/Features";
import { Faq } from "@/components/home/landing/Faq";
import { ClosingCta, SiteFooter } from "@/components/home/landing/Closing";
import { SITE_NAME, SITE_NAME_ZH, SITE_OG_IMAGE, SITE_AUTHOR } from "@/lib/site";

/**
 * 首页 metadata（P0 §页面 Metadata / §首页搜索意图）。
 * 标题直接命中核心搜索意图：免费在线简历制作 + AI 简历体检 + ATS 优化，
 * absolute 覆盖根模板，确保首页标题不被「%s · Easy Resume」截断。
 */
export const metadata: Metadata = {
  title: {
    absolute: `${SITE_NAME} · ${SITE_NAME_ZH}｜免费在线简历制作 · AI 简历体检 · ATS 优化`,
  },
  description:
    "免费在线简历制作：Local First 的 AI 简历陪练。先 AI 简历体检（五维打分、ATS 兼容性检查），再用 5种招聘视角的 AI 模拟首筛帮你挑刺。12 套精美模板，PDF/JSON/Markdown 免费导出。简历数据只存浏览器本地，无需注册。",
  alternates: { canonical: "/" },
  authors: [{ name: SITE_AUTHOR }],
  openGraph: {
    title: `${SITE_NAME} · ${SITE_NAME_ZH}｜免费在线简历制作 · AI 简历体检`,
    description:
      "免费在线简历制作 + AI 简历体检 + ATS 优化，再用 5种招聘视角的 AI 模拟首筛。Local First，简历数据只存本地，无需注册。",
    url: "/",
    siteName: `${SITE_NAME} · ${SITE_NAME_ZH}`,
    type: "website",
    locale: "zh_CN",
    images: [{ url: SITE_OG_IMAGE, width: 1200, height: 630, alt: `${SITE_NAME} · 免费在线简历制作` }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} · ${SITE_NAME_ZH}｜免费在线简历制作 · AI 简历体检`,
    description:
      "免费在线简历制作 + AI 简历体检 + ATS 优化，再用 5种招聘视角的 AI 模拟首筛。Local First，无需注册。",
    images: [SITE_OG_IMAGE],
  },
};

export default function Home() {
  return (
    <div className="min-h-screen">
      <Hero />
      <Features />
      <Faq />
      <ClosingCta />
      <SiteFooter />
    </div>
  );
}
