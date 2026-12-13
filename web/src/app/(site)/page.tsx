import type { Metadata } from "next";
import { Hero } from "@/components/home/landing/Hero";
import { TryCheckup } from "@/components/home/landing/TryCheckup";
import { Features } from "@/components/home/landing/Features";
import { FreePromise } from "@/components/home/landing/FreePromise";
import { Faq } from "@/components/home/landing/Faq";
import { ClosingCta } from "@/components/home/landing/Closing";
import { JsonLd, softwareApplicationJsonLd } from "@/lib/jsonld";
import { SITE_NAME, SITE_NAME_ZH, SITE_OG_IMAGE, SITE_AUTHOR } from "@/lib/site";

/**
 * 首页 metadata（P0 §页面 Metadata / §首页搜索意图）。
 * title 核心词前置：把「免费在线简历制作」放在最前（前 28 个汉字内命中核心意图），
 * 后接差异化词（AI 简历体检 / ATS 优化），品牌统一收尾为 Easy Resume · AI 简历陪练。
 */
export const metadata: Metadata = {
  title: {
    absolute: "免费在线简历制作 · 简历体检 · ATS 优化｜Easy Resume AI 简历陪练",
  },
  description:
    "免费在线简历制作与隐私优先的 AI 简历陪练：编辑、12 套模板、本地七维体检、JD 关键词匹配与 PDF/DOCX/JSON/Markdown 无水印导出永久免费；配置个人 API 密钥后可用深度体检、对话改写、JD 语义分析、5 种招聘视角首筛与追问、求职配套文案与双语翻译。",
  alternates: { canonical: "/" },
  authors: [{ name: SITE_AUTHOR }],
  openGraph: {
    title: `免费在线简历制作 · 简历体检｜${SITE_NAME} ${SITE_NAME_ZH}`,
    description:
      "编辑器、12 套模板、本地七维体检、JD 匹配与 PDF/DOCX/JSON/Markdown 无水印导出永久免费；配置个人 API 密钥后可用 5 种招聘视角首筛、深度体检与对话改写。",
    url: "/",
    siteName: `${SITE_NAME} · ${SITE_NAME_ZH}`,
    type: "website",
    locale: "zh_CN",
    images: [{ url: SITE_OG_IMAGE, width: 1200, height: 630, alt: `${SITE_NAME} · ${SITE_NAME_ZH}` }],
  },
  twitter: {
    card: "summary_large_image",
    title: `免费在线简历制作 · 简历体检｜${SITE_NAME} ${SITE_NAME_ZH}`,
    description:
      "编辑器、12 套模板、本地七维体检、JD 匹配与 PDF/DOCX/JSON/Markdown 无水印导出永久免费；配置个人 API 密钥后可用 5 种招聘视角首筛、深度体检与对话改写。",
    images: [SITE_OG_IMAGE],
  },
};

export default function Home() {
  return (
    <div>
      {/* 首页 JSON-LD：SoftwareApplication（免费在线工具实体） */}
      <JsonLd data={softwareApplicationJsonLd()} />
      <Hero />
      <TryCheckup />
      <Features />
      <FreePromise />
      <Faq />
      <ClosingCta />
    </div>
  );
}
