import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  Byline,
  ContentCta,
  ContentHero,
  Prose,
  RelatedLinks,
  SectionTitle,
  Tldr,
} from "@/components/content/ContentPage";
import { MobileHandoverBar } from "@/components/tools/MobileHandoverBar";
import { JsonLd, faqPageJsonLd } from "@/lib/jsonld";
import {
  EXTRA_GUIDES,
  EXTRA_GUIDE_LAST_MODIFIED,
  getExtraGuide,
} from "@/lib/content/extraGuides";
import { seoPage } from "@/lib/seo";

export function generateStaticParams() {
  return EXTRA_GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = getExtraGuide(slug);
  if (!guide) return { title: "指南不存在", robots: { index: false } };

  return seoPage({
    title: guide.title,
    description: guide.description,
    path: `/guides/${guide.slug}`,
    ogDescription: guide.description,
    keywords: guide.keywords,
    type: "article",
  });
}

export default async function ExtraGuideDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = getExtraGuide(slug);
  if (!guide) notFound();

  return (
    <div>
      <JsonLd data={faqPageJsonLd(guide.faqs)} />
      <ContentHero
        badge={`写作指南 · ${guide.intent}`}
        title={guide.title}
        back={{ href: "/guides", label: "返回指南中心" }}
      />
      <div className="mx-auto max-w-3xl space-y-10 px-4 py-12">
        <Byline
          updated={EXTRA_GUIDE_LAST_MODIFIED}
          method="结合校招、社招与网申筛选实操规范整理"
          article={{
            title: guide.title,
            path: `/guides/${guide.slug}`,
            desc: guide.description,
          }}
        />

        <Tldr>{guide.tldr}</Tldr>

        {guide.sections.map((section) => (
          <section key={section.heading} className="space-y-4">
            <SectionTitle>{section.heading}</SectionTitle>
            <Prose>
              {section.paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </Prose>
            {section.bullets && section.bullets.length > 0 && (
              <ul className="space-y-2 rounded-xl border border-border bg-card p-5 text-sm leading-relaxed text-foreground/90">
                {section.bullets.map((bullet) => (
                  <li key={bullet} className="flex items-start gap-2.5">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}

        <section className="space-y-4">
          <SectionTitle>常见问题</SectionTitle>
          <div className="space-y-3">
            {guide.faqs.map((item) => (
              <div key={item.q} className="rounded-xl border border-border bg-card p-5">
                <h3 className="font-semibold">{item.q}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        <MobileHandoverBar path={`/guides/${guide.slug}`} />

        <ContentCta
          title={guide.ctaTitle}
          href={guide.ctaHref}
          buttonLabel={guide.ctaLabel}
        />

        <RelatedLinks links={guide.relatedLinks} />
      </div>
    </div>
  );
}
