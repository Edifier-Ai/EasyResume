import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { JsonLd, faqPageJsonLd } from "@/lib/jsonld";
import { enSeoPage } from "@/lib/seo";

export const metadata = enSeoPage({
  title: "Free Alternatives to Zety & Resume.io (No Download Paywall, No Sign-Up)",
  description:
    "Looking for a genuinely free alternative to Zety, Resume.io, or Kickresume without auto-renewing trial fees? Compare local-first open-source options with instant PDF & Word exports.",
  path: "/compare/zety-resume-io-alternatives",
  keywords: [
    "free alternative to zety",
    "resume.io free alternative",
    "kickresume free alternative",
    "resume builder without subscription",
  ],
});

const FAQS = [
  {
    q: "Why do Zety and Resume.io let you edit for free but charge at download?",
    a: "Commercial SaaS builders rely on sunk-cost conversion: after you invest 30–60 minutes entering work history, PDF/DOCX export unlocks only after starting a paid trial that auto-renews monthly.",
  },
  {
    q: "Can I migrate my existing PDF resume away from a paid builder?",
    a: "Yes. Drop your existing PDF into our local ATS PDF Checker to extract clean plain text instantly, then paste it into our free ATS Resume Builder and export watermark-free PDF and Word (.docx).",
  },
];

export default function EnZetyAlternativesPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <JsonLd data={faqPageJsonLd(FAQS)} />

      <p className="text-xs font-semibold uppercase tracking-wider text-primary">
        Zero-Paywall Guide
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">
        Truly Free Alternatives to Zety, Resume.io &amp; Kickresume
      </h1>
      <p className="mt-3 text-base leading-relaxed text-muted-foreground">
        If you finished writing your resume only to hit a credit-card prompt at download time, you
        do not need to pay a monthly subscription just to export a clean PDF or Word file.
      </p>

      <section className="mt-8 rounded-2xl border border-border bg-card p-6">
        <h2 className="text-lg font-semibold text-foreground">
          What Easy Resume Gives You at $0 (MIT Open Source)
        </h2>
        <ul className="mt-4 space-y-2.5 text-sm text-foreground">
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            <span>Instant watermark-free PDF (real selectable ATS text layer) and Word (.docx) export.</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            <span>Zero account creation, zero email verification, zero auto-renewing trial cards.</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            <span>100% browser-local execution: drafts, PDFs, job descriptions, and headshots stay on your device.</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            <span>Built-in ATS PDF checker, 7-dimension resume scorer, JD keyword matcher, and ID photo resizer.</span>
          </li>
        </ul>

        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/tools/resume-builder">
              Open Free Resume Builder <ArrowRight className="size-4" />
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/compare/free-resume-builders">Full 6-Tool Comparison Table</Link>
          </Button>
        </div>
      </section>

      <section className="mt-10 space-y-3">
        <h2 className="text-xl font-semibold text-foreground">FAQ</h2>
        {FAQS.map((f) => (
          <div key={f.q} className="rounded-xl border border-border bg-card p-4">
            <h3 className="text-sm font-semibold text-foreground">{f.q}</h3>
            <p className="mt-1.5 text-sm text-muted-foreground">{f.a}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
