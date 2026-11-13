import Link from "next/link";
import { ArrowRight, BookOpen, BriefcaseBusiness, FileCheck2, GraduationCap, ListChecks, RefreshCw, Ruler } from "lucide-react";
import { ContentHero } from "@/components/content/ContentPage";
import { seoPage } from "@/lib/seo";

export const metadata = seoPage({
  title: "简历写作指南：应届、转行、ATS 与一页简历实用方法",
  description:
    "Easy Resume 原创简历写作指南，覆盖工作经历、项目经历、成果量化、应届生简历、转行简历、ATS 关键词和一页简历取舍。每篇都给出可直接执行的检查步骤。",
  path: "/guides",
  ogDescription: "从内容取舍到 ATS 关键词，按求职场景查找可执行的简历写作方法。",
  keywords: ["简历怎么写", "简历写作指南", "应届生简历", "转行简历", "ATS 简历"],
});

const GUIDES = [
  { href: "/guides/fresh-graduate-resume", title: "应届生没有实习经历，简历怎么写？", desc: "把课程项目、校园职责和个人作品改写成可验证的能力证据。", icon: GraduationCap, intent: "应届求职" },
  { href: "/guides/career-change-resume", title: "转行简历怎么写？", desc: "先找可迁移能力，再用目标岗位语言组织经历，避免把旧履历全部推倒重来。", icon: RefreshCw, intent: "转行求职" },
  { href: "/guides/ats-keywords", title: "ATS 简历关键词怎么写？", desc: "从 JD 提取技能、职责和场景词，并自然放进真实经历，而不是机械堆词。", icon: FileCheck2, intent: "ATS 优化" },
  { href: "/guides/one-page-resume", title: "一页简历写不下怎么办？", desc: "用岗位相关性排序内容，先删低价值信息，再调整表达与版式。", icon: Ruler, intent: "内容取舍" },
  { href: "/guides/work-experience", title: "工作经历怎么写？", desc: "用动作、范围与结果替代“负责、参与”，让每条经历都有信息量。", icon: BriefcaseBusiness, intent: "工作经历" },
  { href: "/guides/project-experience", title: "项目经历怎么写？", desc: "说明项目背景、个人贡献和可验证结果，分清团队成果与你的贡献。", icon: BookOpen, intent: "项目经历" },
  { href: "/guides/quantify-achievements", title: "工作成果如何量化？", desc: "没有增长百分比也能用规模、频次、时效、质量和覆盖范围表达成果。", icon: ListChecks, intent: "成果量化" },
] as const;

export default function GuidesPage() {
  return (
    <div className="min-h-screen">
      <ContentHero
        badge="原创内容"
        title="简历写作指南"
        desc="按你的真实问题选择一篇：每个方法都强调事实边界、岗位相关性和可复核表达，不承诺所谓“包过 ATS”。"
      />
      <main className="mx-auto max-w-5xl px-4 py-12">
        <div className="grid gap-4 sm:grid-cols-2">
          {GUIDES.map(({ href, title, desc, icon: Icon, intent }) => (
            <Link key={href} href={href} className="group rounded-2xl border border-border bg-card p-6 transition-colors hover:border-primary/40 hover:bg-muted/30">
              <div className="flex items-start justify-between gap-4">
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" /></span>
                <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">{intent}</span>
              </div>
              <h2 className="mt-5 text-lg font-semibold tracking-tight">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{desc}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary">阅读全文 <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" /></span>
            </Link>
          ))}
        </div>
        <aside className="mt-10 rounded-xl border border-border bg-muted/40 p-5 text-sm leading-relaxed text-muted-foreground">
          <strong className="text-foreground">使用原则：</strong>先把目标岗位和真实事实写清，再调整关键词与版式。任何数字、职责或项目结果都应能由你本人解释；如果无法确认，就不要为了“优化”而补造。
        </aside>
      </main>
    </div>
  );
}
