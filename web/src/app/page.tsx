import type { Metadata } from "next";
import { Hero } from "@/components/home/landing/Hero";
import { Features } from "@/components/home/landing/Features";
import { Faq } from "@/components/home/landing/Faq";
import { ClosingCta, SiteFooter } from "@/components/home/landing/Closing";

export const metadata: Metadata = {
  title: {
    absolute: "Easy Resume · AI简历大师｜隐私优先的 AI 简历陪练",
  },
  description:
    "写简历，本该这么简单——但过筛，需要真话。先体检，再让 5 位「大厂 HR」六秒首筛。Local First：简历数据只存浏览器本地，分享快照（脱敏）30 天自动删除。免费无需注册。",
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
