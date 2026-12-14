import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { EnResumeScoreClient } from "@/components/en/EnResumeScoreClient";
import { enSeoPage } from "@/lib/seo";

export const metadata = enSeoPage({
  title: "Free Instant Resume Score Checker (7-Dimension Local Audit)",
  description:
    "Score your resume locally across 7 transparent dimensions: quantified impact, action verbs, clichés, scannability, structure, ATS hygiene, and length. Download a redacted score card PNG.",
  path: "/tools/resume-score",
  zhPath: "/tools/resume-score",
  keywords: [
    "free resume score checker",
    "instant resume grader",
    "resume bullet point checker",
    "ats resume audit free",
  ],
});

export default function EnResumeScorePage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Link
        href="/tools"
        className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" /> All Free Tools
      </Link>
      <div className="mt-3 mb-6 max-w-2xl">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Free Instant Resume Score Checker
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Paste your resume bullets or import a local PDF to audit metrics, weak passive verbs,
          buzzwords, and ATS text hygiene — 100% locally in your browser.
        </p>
      </div>
      <EnResumeScoreClient />
    </div>
  );
}
