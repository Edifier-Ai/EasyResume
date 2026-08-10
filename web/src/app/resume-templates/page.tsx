import Link from "next/link";
import { AlertTriangle, CheckCircle2, MinusCircle } from "lucide-react";
import { seoPage } from "@/lib/seo";
import {
  ContentHero,
  SectionTitle,
  Prose,
  Byline,
  Tldr,
  ContentCta,
  RelatedLinks,
} from "@/components/content/ContentPage";
import { TEMPLATE_LIST, type AtsRisk } from "@/lib/content/templates";

export const metadata = seoPage({
  title: "12 套免费简历模板总览（含 ATS 风险实测）",
  description:
    "Easy Resume 12 套免费简历模板：经典单栏（最 ATS 友好）、现代双栏、极简、典雅、页眉/侧边栏/时间线/紧凑/卡片。每套标注单双栏、适用岗位与 ATS 文本提取实测风险，一键使用。",
  path: "/resume-templates",
  ogDescription:
    "12 套免费简历模板，每套标注单双栏、适用岗位与 ATS 实测风险，一键使用、跟随强调色。",
  keywords: ["简历模板", "免费简历模板", "ATS 简历模板", "双栏简历模板", "单栏简历模板"],
});

function RiskBadge({ risk }: { risk: AtsRisk }) {
  const map = {
    低: { icon: CheckCircle2, cls: "text-success", label: "ATS 低风险" },
    中: { icon: MinusCircle, cls: "text-amber-500", label: "ATS 中风险" },
    高: { icon: AlertTriangle, cls: "text-red-400", label: "ATS 高风险" },
  } as const;
  const m = map[risk];
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${m.cls}`}>
      <m.icon className="size-3.5" /> {m.label}
    </span>
  );
}

export default function ResumeTemplatesPage() {
  return (
    <div className="min-h-screen">
      <ContentHero
        badge="简历模板"
        title="12 套简历模板：先选对结构，再谈设计"
        desc="每套模板都标注单/双栏、适用岗位与 ATS 文本提取实测风险。网申走 ATS 选单栏，人对人传递再考虑双栏的设计感。全部跟随强调色、一键切换不丢内容。"
      />
      <div className="mx-auto max-w-4xl space-y-10 px-4 py-12">
        <Byline
          updated="2026-08-09"
          method="ATS 风险为文本提取实测结论，方法见 /methodology/resume-checkup"
          article={{ title: "12 套简历模板：先选对结构，再谈设计", path: "/resume-templates" }}
        />

        <Tldr>
          模板先按场景选结构：网申走 ATS 选经典单栏/极简/紧凑（低风险），
          国企事业单位选典雅，直接发 HR 或面试可考虑双栏/侧边栏/时间线换设计感。
          全部跟随强调色、一键切换不丢内容。
        </Tldr>

        <Prose>
          <p>
            模板没有绝对的「好看」，只有「适不适合你的投递场景」。下面的表格按
            ATS 风险从低到高排列——先确定你的简历会被机器读还是被人读，再挑结构。
          </p>
        </Prose>

        {/* 模板卡片网格 */}
        <div className="grid gap-4 sm:grid-cols-2">
          {TEMPLATE_LIST.map((t) => (
            <Link
              key={t.id}
              href={`/resume-templates/${t.id}`}
              className="group rounded-2xl border border-border bg-card p-5 transition-all hover:border-primary/50 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold group-hover:text-primary">{t.label}</h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {t.columns} · {t.shortDesc}
                  </p>
                </div>
                <RiskBadge risk={t.atsRisk} />
              </div>
              <p className="mt-3 text-sm text-muted-foreground">{t.layout}</p>
              <p className="mt-2 text-sm text-foreground/80">
                适合：{t.bestFor.join("、")}
              </p>
              <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary">
                查看详情与实测 <span aria-hidden>→</span>
              </span>
            </Link>
          ))}
        </div>

        <section className="space-y-3 rounded-xl border border-border bg-muted/40 p-5">
          <SectionTitle>怎么选：一张速查表</SectionTitle>
          <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
            <li>· 网申 / 大厂官网投递（走 ATS）→ 经典单栏、极简、紧凑商务（低风险）</li>
            <li>· 国企 / 事业单位 → 典雅（宋体居中，正式）</li>
            <li>· 直接发 HR / 猎头、现场面试 → 现代双栏、侧边栏、时间线（中高风险换设计感）</li>
            <li>· 想要一点设计感又不冒险 → 弧形/平直/深色页眉、卡片分区（低风险单栏）</li>
          </ul>
        </section>

        <ContentCta
          title="免费套用这 12 套模板"
          desc="无需注册，一键切换不丢内容。选完模板先跑 ATS 检查再导出。"
        />

        <RelatedLinks
          links={[
            { href: "/ats-resume-check", label: "ATS 检查：原理与常见失败" },
            { href: "/resume-builder", label: "免费在线简历制作器" },
            { href: "/resume-examples", label: "完整简历示例库" },
            { href: "/guides/work-experience", label: "工作经历怎么写" },
          ]}
        />
      </div>
    </div>
  );
}
