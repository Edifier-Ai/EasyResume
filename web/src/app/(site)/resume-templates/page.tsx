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
import { PublicTemplatePreview } from "@/components/content/PublicTemplatePreview";
import { ATS_RISK_BADGE, TEMPLATE_LIST, type AtsRisk } from "@/lib/content/templates";
import { getStaticRouteLastModified } from "@/lib/site";

export const metadata = seoPage({
  title: "12 套免费简历模板总览（含 ATS 风险实测）",
  description:
    "Easy Resume 12 套免费简历模板：经典单栏（应届生与通用网申首选）、现代双栏、极简、典雅、页眉、侧边栏、时间线、紧凑商务与卡片模块。按 ATS 风险从低到高排列，带实景预览图与一键套用。",
  path: "/resume-templates",
  ogDescription:
    "12 套免费简历模板，全部标注 ATS 风险等级（低风险·推荐 / 中风险 / 高风险），支持在线预览与一键带模板建稿。",
  keywords: ["简历模板", "免费简历模板", "ATS 简历模板", "双栏简历模板", "单栏简历模板"],
});

function RiskBadge({ risk }: { risk: AtsRisk }) {
  const map = {
    低: {
      icon: CheckCircle2,
      cls: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300",
    },
    中: {
      icon: MinusCircle,
      cls: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300",
    },
    高: {
      icon: AlertTriangle,
      cls: "border-red-200 bg-red-50 text-red-700 dark:border-red-800/60 dark:bg-red-950/60 dark:text-red-300",
    },
  } as const;
  const m = map[risk];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${m.cls}`}>
      <m.icon className="size-3.5" /> {ATS_RISK_BADGE[risk].label}
    </span>
  );
}

export default function ResumeTemplatesPage() {
  const updated = getStaticRouteLastModified("/resume-templates");
  return (
    <div>
      <ContentHero
        badge="简历模板"
        title="12 套简历模板：先选对结构，再谈设计"
        desc="模板没有绝对的好看，关键看投递渠道是网申机器解析还是直接发给 HR。所有模板支持编辑器内一键切换不丢内容。"
      />
      <div className="mx-auto max-w-4xl space-y-10 px-4 py-12">
        <Byline
          updated={updated}
          method={
            <>
              ATS 风险来自 12 套模板 PDF 文本提取实测，见{" "}
              <Link href="/methodology/resume-checkup#ats-testing" className="text-primary hover:underline">
                文本提取实测方法
              </Link>
            </>
          }
          article={{ title: "12 套简历模板：先选对结构，再谈设计", path: "/resume-templates" }}
        />

        <Tldr>
          应届生校招与通用网申优先选择经典单栏（ATS 低风险·推荐）；国企事业单位适合典雅（宋体居中）；
          直接发给 HR 或现场面试可选用现代双栏、侧边栏或时间线。极简为纯黑白无彩色，其余 11 套均跟随强调色。
        </Tldr>

        <Prose>
          <p>
            以下 12 套模板按实测 ATS 风险从低到高排列，每张卡片提供同款实景缩略图。点击「直接套用」即可携带所选模板进入我的简历开始编辑。
          </p>
        </Prose>

        {/* 模板卡片网格（带真实视觉缩略图，按 ATS 风险低→中→高排列） */}
        <div className="grid gap-5 sm:grid-cols-2">
          {TEMPLATE_LIST.map((t) => (
            <div
              key={t.id}
              className={`group flex flex-col rounded-2xl border bg-card p-4 transition-all hover:border-primary/50 hover:shadow-md ${
                t.recommendedBadge
                  ? "border-emerald-300/80 ring-1 ring-emerald-200/70 dark:border-emerald-800/60 dark:ring-emerald-900/50"
                  : "border-border"
              }`}
            >
              <div className="flex gap-4">
                <Link
                  href={`/resume-templates/${t.id}`}
                  aria-label={`预览 ${t.label} 模板详情`}
                  className="w-24 shrink-0 sm:w-28"
                >
                  <PublicTemplatePreview templateId={t.id} />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link href={`/resume-templates/${t.id}`}>
                        <h2 className="text-base font-bold group-hover:text-primary">{t.label}</h2>
                      </Link>
                      {t.recommendedBadge && (
                        <span className="rounded bg-primary px-1.5 py-0.5 text-[11px] font-medium text-primary-foreground">
                          {t.recommendedBadge}
                        </span>
                      )}
                    </div>
                    <RiskBadge risk={t.atsRisk} />
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {t.columns} · {t.shortDesc}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{t.layout}</p>
                  <p className="mt-1.5 text-xs text-foreground/80">
                    适合：{t.bestFor.join("、")}
                  </p>
                  <div className="mt-auto flex flex-wrap items-center gap-3 pt-3 text-xs font-medium">
                    <Link
                      href={`/dashboard?template=${t.id}`}
                      className="text-primary hover:underline"
                    >
                      直接套用 →
                    </Link>
                    <Link
                      href={`/resume-templates/${t.id}`}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      详情与实测
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <section className="space-y-3 rounded-xl border border-border bg-muted/40 p-5">
          <SectionTitle>怎么选：一张速查表</SectionTitle>
          <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
            <li>· 应届生校招 / 大厂网申（走 ATS）→ 经典单栏（首选）、极简、紧凑商务（低风险·推荐）</li>
            <li>· 国企 / 事业单位 → 典雅（宋体居中，正式稳重，低风险·推荐）</li>
            <li>· 兼顾视觉层次与稳妥解析 → 弧形/平直/深色页眉、卡片模块（低风险·推荐）</li>
            <li>· 直接发 HR / 猎头或现场面试 → 时间线、现代双栏（中风险）、左/右侧边栏（高风险）</li>
          </ul>
        </section>

        <ContentCta
          title="免费套用这 12 套模板"
          desc="无需注册，一键切换不丢内容。选完模板先跑本地七维与 ATS 检查再导出。"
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
