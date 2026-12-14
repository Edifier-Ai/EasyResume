import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  EN_CONTENT_UPDATED,
  EN_RESUME_EXAMPLES,
  findEnExample,
} from "@/lib/content/enExamples";
import { JsonLd, faqPageJsonLd } from "@/lib/jsonld";
import { enSeoPage } from "@/lib/seo";
import { GLOBAL_SITE_URL } from "@/lib/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return EN_RESUME_EXAMPLES.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = findEnExample(slug);
  if (!item) return {};
  return enSeoPage({
    title: item.headline,
    description: item.summary,
    path: `/examples/${item.slug}`,
    keywords: [
      `${item.role.toLowerCase()} resume example`,
      `${item.role.toLowerCase()} ats resume`,
      ...item.atsKeywords.slice(0, 5),
    ],
    type: "article",
  });
}

export default async function EnExampleDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = findEnExample(slug);
  if (!item) notFound();

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: item.headline,
    description: item.summary,
    inLanguage: "en",
    datePublished: EN_CONTENT_UPDATED,
    dateModified: EN_CONTENT_UPDATED,
    author: { "@type": "Organization", name: "Easy Resume Team" },
    publisher: { "@type": "Organization", name: "Easy Resume" },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${GLOBAL_SITE_URL}/examples/${item.slug}`,
    },
  };

  return (
    <article className="mx-auto max-w-4xl px-4 py-10">
      <JsonLd data={{ "@graph": [articleLd, faqPageJsonLd(item.faqs)] }} />

      <Link
        href="/examples"
        className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" /> All Resume Examples
      </Link>

      <header className="mt-4 border-b border-border pb-6">
        <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
          {item.category} · Updated {EN_CONTENT_UPDATED}
        </span>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground">{item.headline}</h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">{item.summary}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button asChild>
            <Link href={`/tools/resume-builder?preset=${item.preset}`}>
              Open {item.role} Preset in Free Builder <ArrowRight className="size-4" />
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/tools/jd-keyword-match">Match Against Your JD</Link>
          </Button>
        </div>
      </header>

      <section className="mt-8 space-y-4">
        <h2 className="text-xl font-semibold text-foreground">Core ATS Keywords</h2>
        <div className="flex flex-wrap gap-2">
          {item.atsKeywords.map((kw) => (
            <span
              key={kw}
              className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground"
            >
              {kw}
            </span>
          ))}
        </div>
      </section>

      <section className="mt-10 space-y-4">
        <h2 className="text-xl font-semibold text-foreground">Before-and-After Bullet Rewrites</h2>
        {item.rewrites.map((rw, idx) => (
          <div key={idx} className="space-y-3 rounded-2xl border border-border bg-card p-5">
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm">
              <div className="text-xs font-semibold uppercase text-amber-700 dark:text-amber-300">
                Weak (Duty-Based)
              </div>
              <p className="mt-1 text-muted-foreground">{rw.weak}</p>
            </div>
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm">
              <div className="text-xs font-semibold uppercase text-emerald-700 dark:text-emerald-300">
                Strong (Quantified Impact)
              </div>
              <p className="mt-1 font-medium text-foreground">{rw.strong}</p>
            </div>
            <p className="text-xs text-muted-foreground">Why it works: {rw.why}</p>
          </div>
        ))}
      </section>

      <section className="mt-10 space-y-3">
        <h2 className="text-xl font-semibold text-foreground">Hiring Checklist</h2>
        <ul className="space-y-2.5 rounded-2xl border border-border bg-card p-5 text-sm text-foreground">
          {item.checklist.map((line, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10 space-y-3">
        <h2 className="text-xl font-semibold text-foreground">Frequently Asked Questions</h2>
        {item.faqs.map((faq) => (
          <div key={faq.q} className="rounded-xl border border-border bg-card p-4">
            <h3 className="text-sm font-semibold text-foreground">{faq.q}</h3>
            <p className="mt-1.5 text-sm text-muted-foreground">{faq.a}</p>
          </div>
        ))}
      </section>
    </article>
  );
}
