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
  if (!e) return { title: "示例不存在", robots: { index: false } };
  return seoPage({
    title: `${e.title}简历示例（完整范文 + 写法要点）`,
    description: `${e.title}简历完整示例：${e.tagline}。含自我评价、量化工作/项目经历与写法要点，适合${e.audience}。支持一键带入编辑器改写。`,
    path: `/resume-examples/${e.slug}`,
    ogDescription: `${e.title}简历完整范文：${e.tagline}，每条经历都量化，支持一键带入编辑器。`,
    keywords: ["简历示例", "简历范文", `${e.title}简历`, `${e.title}简历模板`],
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

  const others = RESUME_EXAMPLES.filter((x) => x.slug !== e.slug).slice(0, 3);
  const dashboardHref = `/dashboard?example=${e.slug}`;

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
            {e.title}简历示例
          </h1>
          <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">{e.tagline}</p>
          <Button size="lg" asChild className="mt-6 h-11 px-6 text-base">
            <Link href={dashboardHref}>
              带入此范文，开始改写我的简历 <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </div>

      <div className="mx-auto max-w-3xl space-y-10 px-4 py-12">
        <Byline
          updated={EXAMPLE_CONTENT_LAST_MODIFIED}
          method={
            <>
              示例为虚构范文，量化写法见{" "}
              <Link href="/guides/quantify-achievements" className="text-primary hover:underline">
                成果量化指南
              </Link>
            </>
          }
          article={{ title: `${e.title}简历示例`, path: `/resume-examples/${e.slug}` }}
        />

        <Tldr>{e.tldr}</Tldr>

        {/* 写法要点 */}
        <section className="rounded-xl border border-primary/20 bg-primary/5 p-5">
          <SubTitle>
            <span className="inline-flex items-center gap-2">
              <Lightbulb className="size-4 text-primary" /> 这份示例的写法要点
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

        {/* 应届生范文将教育背景置顶展示 */}
        {e.slug === "fresh-graduate" ? educationBlock : null}

        {/* 工作/实习经历 */}
        <section className="space-y-4">
          <SectionTitle>
            <span className="inline-flex items-center gap-2">
              <Briefcase className="size-5 text-primary" /> {e.slug === "fresh-graduate" ? "实习经历" : "工作经历"}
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

        {/* 非应届生范文将教育背景放在项目经历之后 */}
        {e.slug !== "fresh-graduate" ? educationBlock : null}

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

        {/* 其他示例 */}
        <section className="space-y-3">
          <SectionTitle>其他示例</SectionTitle>
          <ul className="grid gap-2.5 sm:grid-cols-3">
            {others.map((o) => (
              <li key={o.slug}>
                <Link
                  href={`/resume-examples/${o.slug}`}
                  className="block rounded-lg border border-border bg-card px-3 py-2.5 transition-colors hover:border-primary/50"
                >
                  <p className="text-sm font-medium">{o.title}</p>
                  <p className="line-clamp-1 text-xs text-muted-foreground">{o.tagline}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <ContentCta
          title={`套用这份${e.title}范文，开始改写`}
          desc="无需注册，点击后自动将范文载入新简历；支持本地七维体检，配置个人 API 密钥（API Key）后可运行 5 种招聘视角首筛。"
          href={dashboardHref}
          buttonLabel={`带入「${e.title}」范文`}
        />

        <RelatedLinks
          links={[
            { href: "/resume-examples", label: "简历范文库" },
            { href: "/guides/quantify-achievements", label: "如何量化你的工作成果" },
            { href: "/guides/work-experience", label: "工作经历怎么写" },
            { href: "/resume-templates", label: "12 套简历模板" },
          ]}
        />
      </div>
    </div>
  );
}
