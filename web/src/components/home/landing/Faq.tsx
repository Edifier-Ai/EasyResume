"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { FadeIn } from "@/components/shared/Animated";
import { cn } from "@/lib/utils";

const FAQS: { q: string; a: string }[] = [
  {
    q: "Easy Resume 收费吗？",
    a: "目前完全免费，也不需要注册。5 位 HR 首筛每天免费 10 次；想不限次使用，可以在设置里开启 BYOK「极客模式」，用你自己的 API Key 直连模型商。",
  },
  {
    q: "我的简历数据存在哪里？安全吗？",
    a: "简历全部存在你浏览器的 IndexedDB 里，我们不保存你的简历。唯一例外：你主动生成的分享报告会在服务端脱敏暂存 30 天后自动删除。AI 评估仅在需要时发送必要片段，且是无状态调用；你还可以用内置的网络请求检查器，亲眼确认每次 AI 调用发了什么。",
  },
  {
    q: "支持导出哪些格式？",
    a: "PDF（客户端渲染，文字层为真实可选中、可复制的文字，ATS 友好）、JSON（可随时重新导入）、Markdown。PDF 默认文件名是「姓名-简历.pdf」，拿来即投。",
  },
  {
    q: "5 位「大厂 HR」是真人吗？",
    a: "不是。所有 HR 都是虚构人格，用圈内黑话代称（宇宙厂、企鹅厂、福报厂、外企、体制内），不对应任何真实公司，评价仅供娱乐与参考。但它们的挑剔程度，是照着真实首筛的习惯来的。",
  },
  {
    q: "有几套模板？可以自定义排版吗？",
    a: "12 套：经典单栏（最 ATS 友好）、现代双栏、极简、典雅（宋体），以及弧形/平直/深色页眉、左/右侧边栏、时间线、紧凑商务、卡片分区，全部跟随强调色。一键切换不丢内容；字号、行高、页边距、侧栏宽度、强调色、黑体/宋体都能细调，还能上传证件照。",
  },
];

function FaqItem({ q, a, index }: { q: string; a: string; index: number }) {
  const [open, setOpen] = useState(index === 0);
  const buttonId = `faq-button-${index}`;
  const panelId = `faq-panel-${index}`;
  return (
    <FadeIn delay={index * 0.04} className="rounded-xl border border-border bg-card">
      <button
        type="button"
        id={buttonId}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
      >
        <span className="text-sm font-semibold sm:text-base">{q}</span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
            open && "rotate-180"
          )}
        />
      </button>
      <div
        id={panelId}
        role="region"
        aria-labelledby={buttonId}
        aria-hidden={!open}
        className={cn(
          "grid transition-all duration-200 ease-out",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        )}
      >
        <div className="overflow-hidden">
          <p className="px-5 pb-4 text-sm leading-relaxed text-muted-foreground">{a}</p>
        </div>
      </div>
    </FadeIn>
  );
}

export function Faq() {
  return (
    <section id="faq" className="mx-auto max-w-3xl px-4 py-16 sm:py-20">
      <FadeIn className="text-center">
        <h2 className="text-3xl font-bold tracking-tight">常见问题</h2>
        <p className="mt-3 text-muted-foreground">关于免费、隐私和模板，你可能想问的。</p>
      </FadeIn>
      <div className="mt-8 space-y-3">
        {FAQS.map((f, i) => (
          <FaqItem key={f.q} q={f.q} a={f.a} index={i} />
        ))}
      </div>
    </section>
  );
}
