import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { EN_RESUME_EXAMPLES } from "@/lib/content/enExamples";
import { enSeoPage } from "@/lib/seo";

export const metadata = enSeoPage({
  title: "15 ATS-Friendly Resume Examples & Bullet Rewrites (2026)",
  description:
    "Browse 15 role-specific ATS-friendly resume examples across Engineering, Data & AI, Product, Finance, and New Grad tracks with quantified before-and-after bullet rewrites.",
  path: "/examples",
  zhPath: "/resume-examples",
  keywords: [
    "ats resume examples 2026",
    "software engineer resume example",
    "product manager resume example",
    "data analyst resume example",
    "new grad resume example",
  ],
});

const CATEGORIES = [
  "Engineering",
  "Data & AI",
  "Product & Design",
  "Business & Finance",
  "Entry-Level",
] as const;

export default function EnExamplesIndexPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">
          Role-Specific Templates &amp; Rewrites
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">
          15 ATS-Friendly Resume Examples
        </h1>
        <p className="mt-3 text-base text-muted-foreground">
          Each example includes concrete weak-to-strong bullet rewrites, required ATS keywords,
          and a one-click starter preset inside the free resume builder.
        </p>
      </div>

      <div className="mt-10 space-y-10">
        {CATEGORIES.map((category) => {
          const items = EN_RESUME_EXAMPLES.filter((e) => e.category === category);
          if (items.length === 0) return null;
          return (
            <section key={category}>
              <h2 className="mb-4 border-b border-border pb-2 text-lg font-semibold text-foreground">
                {category}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((item) => (
                  <Link
                    key={item.slug}
                    href={`/examples/${item.slug}`}
                    className="group flex flex-col rounded-xl border border-border bg-card p-5 transition-all hover:border-primary/50 hover:shadow-sm"
                  >
                    <h3 className="text-base font-semibold text-foreground group-hover:text-primary">
                      {item.role}
                    </h3>
                    <p className="mt-1.5 flex-1 text-xs leading-relaxed text-muted-foreground">
                      {item.summary}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {item.atsKeywords.slice(0, 4).map((kw) => (
                        <span
                          key={kw}
                          className="rounded-md bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
                        >
                          {kw}
                        </span>
                      ))}
                    </div>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary">
                      View example <ArrowRight className="size-3.5" />
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
