"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * FAQ 手风琴（客户端岛，P0 §性能基线）。
 * 仅折叠交互需要 JS；问答文本由父级 Faq（Server Component）作为 props 传入，
 * 在 SSR HTML 中即可见（利于索引与 FAQ 富摘要），本岛只接管展开/收起。
 */

function FaqItem({ q, a, index }: { q: string; a: string; index: number }) {
  const [open, setOpen] = useState(index === 0);
  const buttonId = `faq-button-${index}`;
  const panelId = `faq-panel-${index}`;
  return (
    <div
      className="animate-enter-fade-up rounded-2xl border border-border/80 bg-card/95 transition-colors hover:border-border"
      style={{ animationDelay: `${Math.round(index * 40)}ms` }}
    >
      <button
        type="button"
        id={buttonId}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left sm:px-6"
      >
        <span className="text-sm font-semibold sm:text-base">{q}</span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
            open && "rotate-180 text-foreground"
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
          <p className="px-5 pb-5 text-sm leading-relaxed text-muted-foreground sm:px-6">{a}</p>
        </div>
      </div>
    </div>
  );
}

export function FaqList({ faqs }: { faqs: { q: string; a: string }[] }) {
  return (
    <div className="mt-8 space-y-3">
      {faqs.map((f, i) => (
        <FaqItem key={f.q} q={f.q} a={f.a} index={i} />
      ))}
    </div>
  );
}
