import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { EN_GUIDES } from "@/lib/content/enGuides";
import { enSeoPage } from "@/lib/seo";

export const metadata = enSeoPage({
  title: "ATS Resume & Career Writing Guides (2026)",
  description:
    "Ten practical, no-fluff guides covering ATS PDF parsing, PDF vs Word resumes, quantifying achievements, job description keyword matching, career gaps, and avoiding resume paywalls.",
  path: "/guides",
  zhPath: "/guides",
  keywords: [
    "ats resume guide",
    "pdf vs word resume",
    "how to quantify resume bullets",
    "free resume builder guide",
  ],
});

export default function EnGuidesIndexPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">
          Evidence-Based Career Guides
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">
          ATS &amp; Resume Writing Guides
        </h1>
        <p className="mt-3 text-base text-muted-foreground">
          Direct, actionable playbooks built around real PDF parsing behavior and recruiter review
          criteria.
        </p>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {EN_GUIDES.map((guide) => (
          <Link
            key={guide.slug}
            href={`/guides/${guide.slug}`}
            className="group flex flex-col rounded-2xl border border-border bg-card p-5 transition-all hover:border-primary/50 hover:shadow-sm"
          >
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{guide.category}</span>
              <span>{guide.readingMinutes} min read</span>
            </div>
            <h2 className="mt-2 text-base font-semibold text-foreground group-hover:text-primary">
              {guide.title}
            </h2>
            <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted-foreground">
              {guide.description}
            </p>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary">
              Read guide <ArrowRight className="size-3.5" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
