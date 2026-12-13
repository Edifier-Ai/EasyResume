import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlertTriangle, CheckCircle2, MinusCircle, ArrowRight, Layers, Palette, Users } from "lucide-react";
import { seoPage } from "@/lib/seo";
import {
  SectionTitle,
  SubTitle,
  Prose,
  Byline,
  Tldr,
  ContentCta,
  RelatedLinks,
} from "@/components/content/ContentPage";
import { PublicTemplatePreview } from "@/components/content/PublicTemplatePreview";
import { Button } from "@/components/ui/button";
import { ATS_RISK_BADGE, TEMPLATE_DETAILS, getTemplateDetail, type AtsRisk } from "@/lib/content/templates";
import { TEMPLATE_CONTENT_LAST_MODIFIED } from "@/lib/site";
import type { TemplateId } from "@/lib/types";

/** 预渲染 12 套模板详情页（静态，可索引） */
export function generateStaticParams() {
  return TEMPLATE_DETAILS.map((t) => ({ slug: t.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const t = getTemplateDetail(slug as TemplateId);
  if (!t) return { title: "模板不存在", robots: { index: false } };
  const colorSummary = t.id === "minimal" ? "纯黑白排版" : "支持一键更换主题色";
  const colPrefix = t.label.includes(t.columns) ? "" : `${t.columns}·`;
  return seoPage({
    title: `免费${t.label}简历模板（${colPrefix}ATS ${t.atsRisk}风险）`,
    description: `${t.label}免费简历模板：${t.layout}，适合${t.bestFor.join("、")}。简历自动筛选系统（ATS）实测为${t.atsRisk}风险：${t.atsNote} 支持在线一键套用，${colorSummary}。`,
    path: `/resume-templates/${t.id}`,
    ogDescription: `免费${t.label}简历模板（${t.columns}）：适合${t.bestFor[0]}，ATS ${t.atsRisk}风险实测，在线一键套用。`,
    keywords: ["免费简历模板", `${t.label}简历模板`, `${t.columns}简历模板`, "ATS 简历模板"],
  });
}

function RiskPanel({ risk, note }: { risk: AtsRisk; note: string }) {
  const map = {
    低: {
      icon: CheckCircle2,
      cls: "border-emerald-300/60 bg-emerald-50/60 dark:border-emerald-800/60 dark:bg-emerald-950/30",
      iconCls: "text-emerald-800 dark:text-emerald-300",
    },
    中: {
      icon: MinusCircle,
      cls: "border-amber-300/60 bg-amber-50/60 dark:border-amber-800/60 dark:bg-amber-950/30",
      iconCls: "text-amber-800 dark:text-amber-300",
    },
    高: {
      icon: AlertTriangle,
      cls: "border-red-300/60 bg-red-50/60 dark:border-red-800/60 dark:bg-red-950/30",
      iconCls: "text-red-700 dark:text-red-300",
    },
  } as const;
  const m = map[risk];
  return (
    <div className={`rounded-xl border p-5 ${m.cls}`}>
      <p className={`flex items-center gap-2 font-semibold ${m.iconCls}`}>
        <m.icon className="size-5" /> {ATS_RISK_BADGE[risk].label}
      </p>
      <p className="mt-2 text-sm leading-relaxed text-foreground/90">{note}</p>
    </div>
  );
}

export default async function TemplateDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const t = getTemplateDetail(slug as TemplateId);
  if (!t) notFound();

  const others = TEMPLATE_DETAILS.filter((x) => x.id !== t.id).slice(0, 4);
  const accentBadge = t.id === "minimal" ? "纯黑白排版" : "可换主题色";
  const dashboardHref = `/dashboard?template=${t.id}`;

  return (
    <div>
      <div className="border-b border-border bg-muted/30">
        <div className="mx-auto grid max-w-4xl items-center gap-8 px-4 pb-10 pt-10 sm:grid-cols-[1fr_240px] sm:pt-14">
          <div>
            <Link href="/resume-templates" className="text-xs text-muted-foreground hover:text-foreground">
              ← 返回 12 套模板总览
            </Link>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {t.recommendedBadge && (
                <span className="rounded-full bg-primary px-2.5 py-1 font-medium text-primary-foreground">
                  {t.recommendedBadge}
                </span>
              )}
              <span className="rounded-full bg-primary/10 px-2.5 py-1 font-medium text-primary">{t.columns}</span>
              <span className="rounded-full bg-muted px-2.5 py-1">{ATS_RISK_BADGE[t.atsRisk].label}</span>
              <span className="rounded-full bg-muted px-2.5 py-1">{accentBadge}</span>
            </div>
            <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              {t.label}简历模板
            </h1>
            <p className="mt-3 max-w-xl leading-relaxed text-muted-foreground">
              {t.layout}。适用：{t.bestFor.join("、")}。
            </p>
            <Button size="lg" asChild className="mt-6 h-11 px-6 text-base">
              <Link href={dashboardHref}>
                用「{t.label}」开始写简历 <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
          <PublicTemplatePreview templateId={t.id} size="detail" />
        </div>
      </div>

      <div className="mx-auto max-w-3xl space-y-10 px-4 py-12">
        <Byline
          updated={TEMPLATE_CONTENT_LAST_MODIFIED}
          method={
            <>
              解析风险来自 PDF 文本提取实测，详见{" "}
              <Link href="/methodology/resume-checkup#ats-testing" className="text-primary hover:underline">
                模板文本提取实测
              </Link>
            </>
          }
          article={{ title: `${t.label}简历模板`, path: `/resume-templates/${t.id}` }}
        />

        <Tldr>{t.tldr}</Tldr>

        <section className="space-y-4">
          <SectionTitle>网申 ATS 文本提取实测</SectionTitle>
          <RiskPanel risk={t.atsRisk} note={t.atsNote} />
        </section>

        <section className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-4">
            <Layers className="size-5 text-primary" />
            <p className="mt-2 text-sm font-semibold">{t.columns}版式</p>
            <p className="mt-1 text-xs text-muted-foreground">{t.layout}</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <Users className="size-5 text-primary" />
            <p className="mt-2 text-sm font-semibold">适用场景</p>
            <p className="mt-1 text-xs text-muted-foreground">{t.bestFor.join("、")}</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <Palette className="size-5 text-primary" />
            <p className="mt-2 text-sm font-semibold">主题配色</p>
            <p className="mt-1 text-xs text-muted-foreground">{t.accent}</p>
          </div>
        </section>

        <section className="space-y-4">
          <SectionTitle>排版与投递建议</SectionTitle>
          <Prose>
            {t.columns === "单栏" ? (
              <p>
                「{t.label}」采用自上而下单栏版式，PDF 纯文本提取顺序与视觉阅读顺序一致，适合官网网申与邮件直投。填写经历时建议以具体动作加结果数据起句，并保留「工作经历 / 项目经历 / 教育经历 / 专业技能」等通用模块标题，方便招聘系统归档与 HR 快速扫读。
              </p>
            ) : (
              <p>
                「{t.label}」采用左右分栏版式，个人信息与核心经历左右分明，适合直接发给 HR 邮箱、猎头沟通或打印带去面试。若同一岗位还需提交企业官网网申，可在编辑器内复制一份简历并一键切换为「经典单栏」，避免双栏在网申系统中出现左右文字串行。
              </p>
            )}
          </Prose>
          <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
            <SubTitle>在线套用与无水印导出</SubTitle>
            <p className="mt-1.5">
              点击页头按钮即可选中「{t.label}」新建简历草稿，填写中途随时切换其他模板不会丢失任何文字，支持免费无水印导出文字可直接复制的 PDF 与 Word（DOCX）。
            </p>
          </div>
        </section>

        <section className="space-y-3">
          <SectionTitle>其他免费简历模板</SectionTitle>
          <ul className="grid grid-cols-2 gap-2.5">
            {others.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/resume-templates/${o.id}`}
                  className="block rounded-lg border border-border bg-card px-3 py-2.5 transition-colors hover:border-primary/50"
                >
                  <p className="text-sm font-medium">{o.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {o.columns} · {ATS_RISK_BADGE[o.atsRisk].shortLabel}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <ContentCta
          title={`用「${t.label}」模板免费写简历`}
          href={dashboardHref}
          buttonLabel={`套用「${t.label}」模板`}
        />

        <RelatedLinks
          links={[
            { href: "/resume-templates", label: "12 套免费简历模板总览" },
            { href: "/ats-resume-check", label: "ATS 简历检查：网申系统避坑" },
            { href: "/resume-builder", label: "免费在线简历制作" },
            { href: "/resume-examples", label: "各岗位完整简历范文参考" },
          ]}
        />
      </div>
    </div>
  );
}
