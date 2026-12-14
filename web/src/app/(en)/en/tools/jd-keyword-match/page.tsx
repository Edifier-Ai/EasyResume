import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { EnJdMatchClient } from "@/components/en/EnJdMatchClient";
import { enSeoPage } from "@/lib/seo";

export const metadata = enSeoPage({
  title: "Free Resume & Job Description Keyword Matcher",
  description:
    "Compare your resume against any target job description locally in your browser. Spot missing technical and domain keywords in seconds with zero account or upload.",
  path: "/tools/jd-keyword-match",
  zhPath: "/tools/jd-keyword-match",
  keywords: [
    "free resume keyword scanner",
    "resume job description match checker",
    "ats keyword matcher free",
    "compare resume to job posting",
  ],
});

export default function EnJdKeywordMatchPage() {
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
          Free Resume &amp; Job Description Keyword Matcher
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Paste your resume (or load a local PDF) alongside any job posting to reveal matched and
          missing hard-skill keywords locally.
        </p>
      </div>
      <EnJdMatchClient />
    </div>
  );
}
