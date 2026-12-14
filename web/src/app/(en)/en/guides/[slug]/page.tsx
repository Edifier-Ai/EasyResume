import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EN_GUIDES, EN_GUIDES_UPDATED, findEnGuide } from "@/lib/content/enGuides";
import { JsonLd, faqPageJsonLd } from "@/lib/jsonld";
import { enSeoPage } from "@/lib/seo";
import { GLOBAL_SITE_URL } from "@/lib/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return EN_GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = findEnGuide(slug);
  if (!guide) return {};
  return enSeoPage({
    title: guide.title,
    description: guide.description,
    path: `/guides/${guide.slug}`,
    keywords: guide.keywords,
    type: "article",
  });
}

export default async function EnGuideDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = findEnGuide(slug);
  if (!guide) notFound();

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.title,
    description: guide.description,
    inLanguage: "en",
    datePublished: EN_GUIDES_UPDATED,
    dateModified: EN_GUIDES_UPDATED,
    author: { "@type": "Organization", name: "Easy Resume Team" },
    publisher: { "@type": "Organization", name: "Easy Resume" },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${GLOBAL_SITE_URL}/guides/${guide.slug}`,
    },
  };

  return (
    <article className="mx-auto max-w-3xl px-4 py-10">
      <JsonLd data={{ "@graph": [articleLd, faqPageJsonLd(guide.faqs)] }} />

      <Link
        href="/guides"
        className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" /> All Guides
      </Link>

      <header className="mt-4">
        <div className="text-xs font-medium text-muted-foreground">
          {guide.category} · {guide.readingMinutes} min read · Updated {EN_GUIDES_UPDATED}
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">{guide.title}</h1>
        <div className="mt-5 rounded-xl border border-primary/25 bg-primary/5 p-4 text-sm leading-relaxed text-foreground">
          <div className="text-xs font-semibold uppercase tracking-wider text-primary">
            Key Takeaway
          </div>
          <p className="mt-1">{guide.tldr}</p>
        </div>
      </header>

      <div className="mt-8 space-y-8">
        {guide.sections.map((section) => (
          <section key={section.heading} className="space-y-3">
            <h2 className="text-xl font-semibold text-foreground">{section.heading}</h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              {section.body}
            </p>
            {section.bullets && section.bullets.length > 0 && (
              <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-foreground">
                {section.bullets.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      <section className="mt-10 rounded-2xl border border-border bg-card p-6">
        <h2 className="text-base font-semibold text-foreground">Apply this guide right now</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Run the matching browser-local tool directly — zero account, zero upload.
        </p>
        <Button asChild className="mt-4">
          <Link href={guide.ctaHref}>
            {guide.ctaLabel} <ArrowRight className="size-4" />
          </Link>
        </Button>
      </section>

      <section className="mt-10 space-y-3">
        <h2 className="text-lg font-semibold text-foreground">FAQ</h2>
        {guide.faqs.map((faq) => (
          <div key={faq.q} className="rounded-xl border border-border bg-card p-4">
            <h3 className="text-sm font-semibold text-foreground">{faq.q}</h3>
            <p className="mt-1.5 text-sm text-muted-foreground">{faq.a}</p>
          </div>
        ))}
      </section>
    </article>
  );
}
