import type { Metadata } from "next";
import { Hero } from "@/components/home/landing/Hero";
import { TryCheckup } from "@/components/home/landing/TryCheckup";
import { Features } from "@/components/home/landing/Features";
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
    "免费在线简历制作与隐私优先的 AI 简历陪练：编辑器、12 套模板、本地七维体检、JD 关键词匹配、PDF/OCR 导入与导出开箱免费；配置个人 API 密钥后可用 5 种招聘视角真实首筛、深度体检与对话改写。简历只存浏览器本地，无需注册。",
  alternates: { canonical: "/" },
  authors: [{ name: SITE_AUTHOR }],
  openGraph: {
    title: `免费在线简历制作 · 简历体检｜${SITE_NAME} ${SITE_NAME_ZH}`,
    description:
      "编辑器、12 套模板、本地七维体检、JD 匹配与 PDF/OCR 导入导出开箱免费；配置个人 API 密钥后解锁 5 种招聘视角首筛与深度改写。数据只存本地，无需注册。",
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
      "编辑器、12 套模板、本地七维体检、JD 匹配与 PDF/OCR 导入导出开箱免费；配置个人 API 密钥后解锁 5 种招聘视角首筛与深度改写。无需注册。",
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
      <Faq />
      <ClosingCta />
    </div>
  );
}
