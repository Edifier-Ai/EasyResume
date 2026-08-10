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
import { Button } from "@/components/ui/button";
import { TEMPLATE_DETAILS, getTemplateDetail, type AtsRisk } from "@/lib/content/templates";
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
  return seoPage({
    title: `${t.label}简历模板（${t.columns} · ATS ${t.atsRisk}风险）`,
    description: `${t.label}模板：${t.layout}。适合${t.bestFor.join("、")}。ATS 文本提取${t.atsRisk}风险——${t.atsNote} 免费一键套用，跟随强调色。`,
    path: `/resume-templates/${t.id}`,
    ogDescription: `${t.label}（${t.columns}）：适合${t.bestFor[0]}。ATS ${t.atsRisk}风险实测 + 一键使用。`,
    keywords: ["简历模板", `${t.label}模板`, `${t.columns}简历模板`, "ATS 简历模板"],
  });
}

function RiskPanel({ risk, note }: { risk: AtsRisk; note: string }) {
  const map = {
    低: { icon: CheckCircle2, cls: "border-success/30 bg-success/5", iconCls: "text-success", label: "ATS 低风险" },
    中: { icon: MinusCircle, cls: "border-amber-500/30 bg-amber-500/5", iconCls: "text-amber-500", label: "ATS 中风险" },
    高: { icon: AlertTriangle, cls: "border-red-500/30 bg-red-500/5", iconCls: "text-red-400", label: "ATS 高风险" },
  } as const;
  const m = map[risk];
  return (
    <div className={`rounded-xl border p-5 ${m.cls}`}>
      <p className={`flex items-center gap-2 font-semibold ${m.iconCls}`}>
        <m.icon className="size-5" /> {m.label}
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

  return (
    <div className="min-h-screen">
      {/* 页头 */}
      <div className="border-b border-border bg-muted/30">
        <div className="mx-auto max-w-3xl px-4 pb-10 pt-10 sm:pt-14">
          <Link href="/resume-templates" className="text-xs text-muted-foreground hover:text-foreground">
            ← 返回 12 套模板总览
          </Link>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="rounded-full bg-primary/10 px-2.5 py-1 font-medium text-primary">{t.columns}</span>
            <span className="rounded-full bg-muted px-2.5 py-1">ATS {t.atsRisk}风险</span>
            <span className="rounded-full bg-muted px-2.5 py-1">跟随强调色</span>
          </div>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            {t.label}简历模板
          </h1>
          <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">
            {t.layout}。适合{t.bestFor.join("、")}。
          </p>
          <Button size="lg" asChild className="mt-6 h-11 px-6 text-base">
            <Link href="/dashboard">
              免费使用这套模板 <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </div>

      <div className="mx-auto max-w-3xl space-y-10 px-4 py-12">
        <Byline updated="2026-08-09" method="ATS 风险为文本提取实测，方法见 /methodology/resume-checkup" article={{ title: `${t.label}简历模板`, path: `/resume-templates/${t.id}` }} />

        <Tldr>{t.tldr}</Tldr>

        {/* ATS 实测 */}
        <section className="space-y-4">
          <SectionTitle>ATS 文本提取实测</SectionTitle>
          <RiskPanel risk={t.atsRisk} note={t.atsNote} />
        </section>

        {/* 三个特征 */}
        <section className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-4">
            <Layers className="size-5 text-primary" />
            <p className="mt-2 text-sm font-semibold">{t.columns}结构</p>
            <p className="mt-1 text-xs text-muted-foreground">{t.layout}</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <Users className="size-5 text-primary" />
            <p className="mt-2 text-sm font-semibold">适用场景</p>
            <p className="mt-1 text-xs text-muted-foreground">{t.bestFor.join("、")}</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <Palette className="size-5 text-primary" />
            <p className="mt-2 text-sm font-semibold">强调色</p>
            <p className="mt-1 text-xs text-muted-foreground">{t.accent}</p>
          </div>
        </section>

        {/* 使用建议 */}
        <section className="space-y-4">
          <SectionTitle>这套模板怎么用最好</SectionTitle>
          <Prose>
            {t.columns === "单栏" ? (
              <p>
                「{t.label}」是单栏结构，文本提取顺序与阅读顺序一致，适合绝大多数投递场景，
                尤其是走 ATS 的网申。填内容时把每段经历用「动作 + 量化结果」开头，
                配合标准模块名（工作经历 / 项目经历 / 教育经历），机器和真人都能快速抓住重点。
              </p>
            ) : (
              <p>
                「{t.label}」是双栏结构，设计感强、信息密度高，适合直接发给 HR / 猎头或现场面试。
                但走 ATS 网申时，双栏可能被交错提取打乱经历结构——建议同一份内容另存一份
                经典单栏版本专门用于网申。Easy Resume 一键切换模板不丢内容，两份版本轻松并管。
              </p>
            )}
          </Prose>
          <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
            <SubTitle>一键使用</SubTitle>
            <p className="mt-1.5">
              打开编辑器新建简历，在「模板」里选「{t.label}」即可；换模板内容自动保留。
              导出 PDF 文字层真实可选中，文件名默认「姓名-简历.pdf」。
            </p>
          </div>
        </section>

        {/* 其他模板 */}
        <section className="space-y-3">
          <SectionTitle>再看看别的</SectionTitle>
          <ul className="grid grid-cols-2 gap-2.5">
            {others.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/resume-templates/${o.id}`}
                  className="block rounded-lg border border-border bg-card px-3 py-2.5 transition-colors hover:border-primary/50"
                >
                  <p className="text-sm font-medium">{o.label}</p>
                  <p className="text-xs text-muted-foreground">{o.columns} · ATS {o.atsRisk}风险</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <ContentCta
          title={`免费使用「${t.label}」模板`}
          desc="无需注册，数据只存本地。切换模板不丢内容，导出前可先跑 ATS 检查。"
        />

        <RelatedLinks
          links={[
            { href: "/resume-templates", label: "12 套模板总览" },
            { href: "/ats-resume-check", label: "ATS 检查：原理与常见失败" },
            { href: "/resume-builder", label: "免费在线简历制作器" },
            { href: "/resume-examples", label: "完整简历示例库" },
          ]}
        />
      </div>
    </div>
  );
}
