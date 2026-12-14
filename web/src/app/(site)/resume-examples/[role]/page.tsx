import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Lightbulb, Briefcase, FolderGit2, Award, ArrowRight, UserRound, GraduationCap } from "lucide-react";
import { seoPage } from "@/lib/seo";
import {
  SectionTitle,
  SubTitle,
  Byline,
  Tldr,
  ContentCta,
  RelatedLinks,
} from "@/components/content/ContentPage";
import { Button } from "@/components/ui/button";
import { MobileHandoverBar } from "@/components/tools/MobileHandoverBar";
import { JsonLd, faqPageJsonLd } from "@/lib/jsonld";
import { RESUME_EXAMPLES, getResumeExample } from "@/lib/content/examples";
import { EXAMPLE_CONTENT_LAST_MODIFIED } from "@/lib/site";

export function generateStaticParams() {
  return RESUME_EXAMPLES.map((e) => ({ role: e.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ role: string }>;
}): Promise<Metadata> {
  const { role } = await params;
  const e = getResumeExample(role);
  if (!e) return { title: "范文不存在", robots: { index: false } };
  return seoPage({
    title: `${e.title}简历范文：完整参考与写法要点`,
    description: `${e.title}完整简历范文：${e.tagline}。含自我评价、量化工作与项目经历及写法拆解，适合${e.audience}，支持一键载入在线编辑器改写。`,
    path: `/resume-examples/${e.slug}`,
    ogDescription: `${e.title}完整简历范文：${e.tagline}，支持一键载入编辑器改写。`,
    keywords: ["简历范文", `${e.title}简历范文`, `${e.title}简历怎么写`, `${e.title}简历模板`],
    type: "article",
  });
}

export default async function ResumeExampleDetailPage({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = await params;
  const e = getResumeExample(role);
  if (!e) notFound();

  const sameCategory = RESUME_EXAMPLES.filter(
    (x) => x.slug !== e.slug && x.category === e.category
  );
  const crossCategory = RESUME_EXAMPLES.filter(
    (x) => x.slug !== e.slug && x.category !== e.category
  );
  const others = [...sameCategory, ...crossCategory].slice(0, 6);
  const dashboardHref = `/dashboard?example=${e.slug}`;
  const isCampusEduFirst =
    e.slug === "fresh-graduate" ||
    e.slug === "postgrad-spring-job" ||
    e.slug === "summer-intern" ||
    e.slug === "banking-finance" ||
    e.slug === "soe-civil-service";

  const roleFaqs = [
    {
      q: `${e.title}简历应该重点写哪些内容？`,
      a: e.tldr,
    },
    {
      q: `${e.title}简历适合套用哪类免费模板与导出格式？`,
      a: `投递企业官网网申系统建议优先使用经典单栏、极简或典雅等 ATS 低风险单栏模板，确保导出 PDF 具备真实可复制文字层；若招聘方要求 Word 附件，可直接免费无水印导出 .docx 版本。`,
    },
  ];

  const educationBlock = e.education && e.education.length > 0 ? (
    <section className="space-y-4">
      <SectionTitle>
        <span className="inline-flex items-center gap-2">
          <GraduationCap className="size-5 text-primary" /> 教育背景
        </span>
      </SectionTitle>
      <div className="space-y-4">
        {e.education.map((edu) => (
          <div key={`${edu.school}-${edu.period}`} className="rounded-xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-semibold">
                {edu.school}{" "}
                <span className="font-normal text-muted-foreground">
                  · {edu.major} · {edu.degree}
                  {edu.gpa ? ` · GPA ${edu.gpa}` : ""}
                </span>
              </p>
              <p className="text-xs tabular-nums text-muted-foreground">{edu.period}</p>
            </div>
            {edu.points && edu.points.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {edu.points.map((d) => (
                  <li key={d} className="flex items-start gap-2 text-sm text-foreground/90">
                    <span className="mt-2 size-1 shrink-0 rounded-full bg-foreground/40" />
                    {d}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </section>
  ) : null;

  return (
    <div>
      <JsonLd data={faqPageJsonLd(roleFaqs)} />
      {/* 页头 */}
      <div className="border-b border-border bg-muted/30">
        <div className="mx-auto max-w-3xl px-4 pb-10 pt-10 sm:pt-14">
          <Link href="/resume-examples" className="text-xs text-muted-foreground hover:text-foreground">
            ← 返回简历范文库
          </Link>
          <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
            <span className="rounded-full bg-primary/10 px-2.5 py-1 font-medium text-primary">{e.title}</span>
            <span className="rounded-full bg-muted px-2.5 py-1">{e.audience}</span>
          </div>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            {e.title}简历范文
          </h1>
          <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">{e.tagline}</p>
          <Button size="lg" asChild className="mt-6 h-11 px-6 text-base">
            <Link href={dashboardHref}>
              套用这份范文在线改写 <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </div>

      <div className="mx-auto max-w-3xl space-y-10 px-4 py-12">
        <Byline
          updated={EXAMPLE_CONTENT_LAST_MODIFIED}
          method={
            <>
              范文为虚构教学样本，量化写法详见{" "}
              <Link href="/guides/quantify-achievements" className="text-primary hover:underline">
                工作成果量化指南
              </Link>
            </>
          }
          article={{ title: `${e.title}简历范文`, path: `/resume-examples/${e.slug}` }}
        />

        <Tldr>{e.tldr}</Tldr>

        {/* 写法要点 */}
        <section className="rounded-xl border border-primary/20 bg-primary/5 p-5">
          <SubTitle>
            <span className="inline-flex items-center gap-2">
              <Lightbulb className="size-4 text-primary" /> 这份范文的写法要点
            </span>
          </SubTitle>
          <ul className="mt-2.5 space-y-1.5 text-sm text-foreground/90">
            {e.highlights.map((h) => (
              <li key={h} className="flex items-start gap-2">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                {h}
              </li>
            ))}
          </ul>
        </section>

        {/* 自我评价 */}
        <section className="space-y-3">
          <SectionTitle>
            <span className="inline-flex items-center gap-2">
              <UserRound className="size-5 text-primary" /> 自我评价
            </span>
          </SectionTitle>
          <blockquote className="rounded-xl border-l-4 border-primary bg-muted/40 px-5 py-4 leading-relaxed text-foreground/90">
            {e.summary}
          </blockquote>
        </section>

        {/* 校招/实习/金融/国企范文将教育背景置顶展示 */}
        {isCampusEduFirst ? educationBlock : null}

        {/* 工作/实习经历 */}
        <section className="space-y-4">
          <SectionTitle>
            <span className="inline-flex items-center gap-2">
              <Briefcase className="size-5 text-primary" /> {isCampusEduFirst ? "实习与实践经历" : "工作经历"}
            </span>
          </SectionTitle>
          <div className="space-y-4">
            {e.work.map((w) => (
              <div key={w.company} className="rounded-xl border border-border bg-card p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-semibold">
                    {w.company} <span className="font-normal text-muted-foreground">· {w.role}</span>
                  </p>
                  <p className="text-xs tabular-nums text-muted-foreground">{w.period}</p>
                </div>
                <ul className="mt-3 space-y-1.5">
                  {w.points.map((p) => (
                    <li key={p} className="flex items-start gap-2 text-sm text-foreground/90">
                      <span className="mt-2 size-1 shrink-0 rounded-full bg-foreground/40" />
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* 项目经历 */}
        <section className="space-y-4">
          <SectionTitle>
            <span className="inline-flex items-center gap-2">
              <FolderGit2 className="size-5 text-primary" /> 项目经历
            </span>
          </SectionTitle>
          <div className="space-y-4">
            {e.projects.map((p) => (
              <div key={p.name} className="rounded-xl border border-border bg-card p-5">
                <p className="font-semibold">
                  {p.name} <span className="font-normal text-muted-foreground">· {p.role}</span>
                </p>
                <ul className="mt-3 space-y-1.5">
                  {p.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2 text-sm text-foreground/90">
                      <span className="mt-2 size-1 shrink-0 rounded-full bg-foreground/40" />
                      {pt}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* 非校招置顶范文将教育背景放在项目经历之后 */}
        {!isCampusEduFirst ? educationBlock : null}

        {/* 技能 */}
        <section className="space-y-3">
          <SectionTitle>
            <span className="inline-flex items-center gap-2">
              <Award className="size-5 text-primary" /> 技能关键词
            </span>
          </SectionTitle>
          <div className="flex flex-wrap gap-2">
            {e.skills.map((s) => (
              <span key={s} className="rounded-full border border-border bg-card px-3 py-1 text-sm">
                {s}
              </span>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <SectionTitle>{e.title}简历常见问题</SectionTitle>
          <div className="space-y-2.5">
            {roleFaqs.map((item) => (
              <div key={item.q} className="rounded-xl border border-border bg-card p-4">
                <h3 className="text-sm font-semibold">{item.q}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <SectionTitle>相关岗位简历范文</SectionTitle>
          <ul className="grid gap-2.5 sm:grid-cols-3">
            {others.map((o) => (
              <li key={o.slug}>
                <Link
                  href={`/resume-examples/${o.slug}`}
                  className="block rounded-lg border border-border bg-card px-3 py-2.5 transition-colors hover:border-primary/50"
                >
                  <p className="text-sm font-medium">{o.title}简历范文</p>
                  <p className="line-clamp-1 text-xs text-muted-foreground">{o.tagline}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <MobileHandoverBar path={`/resume-examples/${e.slug}`} />

        <ContentCta
          title={`套用这份${e.title}范文在线改写`}
          href={dashboardHref}
          buttonLabel={`载入「${e.title}」范文`}
        />

        <RelatedLinks
          links={[
            { href: "/tools/jd-keyword-match", label: "免费核对你的简历与目标岗位 JD 关键词匹配度" },
            { href: "/tools/resume-score", label: "免费在线简历体检与打分" },
            { href: "/resume-examples", label: `查看全部 ${RESUME_EXAMPLES.length} 份岗位简历范文` },
            { href: "/tools/word-resume", label: "免费无水印 Word（DOCX）简历模板" },
          ]}
        />
      </div>
    </div>
  );
}
