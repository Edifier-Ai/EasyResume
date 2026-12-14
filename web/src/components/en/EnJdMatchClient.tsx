"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileUp,
  Loader2,
  Lock,
  Target,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { analyzeEnglishJdMatch, type EnJdMatchReport } from "@/lib/checkup/enEngine";
import { extractPdfText } from "@/lib/pdfExtract";
import { trackWorkspaceEvent } from "@/lib/workspaceEvents";

const EN_JD_SAMPLES = [
  {
    id: "swe",
    label: "Full-Stack SWE Sample",
    resume:
      "Senior Software Engineer with 5 years of experience in TypeScript, React, Next.js, and Node.js. Built checkout workflows backed by PostgreSQL and Redis, deployed containerized services with Docker on AWS, and maintained GitHub Actions pipelines.",
    jd: `We are looking for a Senior Full-Stack Engineer to own our web platform.
Requirements:
- 4+ years with TypeScript, React, Next.js, and Node.js
- Production experience with PostgreSQL, Redis, GraphQL, and REST APIs
- Familiarity with Docker, Kubernetes, CI/CD, and AWS observability (Datadog)
- Experience writing automated end-to-end tests with Playwright or Cypress`,
  },
  {
    id: "pm",
    label: "Product Manager Sample",
    resume:
      "B2B SaaS Product Manager with 5 years leading onboarding, pricing, and enterprise workflow roadmaps. Uses SQL and Looker for funnel analysis, collaborates in Figma and Jira, and runs A/B testing across self-serve signups.",
    jd: `Senior Product Manager (B2B SaaS Growth)
Requirements:
- Proven product strategy and product roadmap ownership for B2B SaaS
- Hands-on SQL, A/B Testing, Cohort Analysis, and Funnel Analysis
- Experience with Figma, Jira, Salesforce CRM integrations, and stakeholder management
- Familiarity with SOC 2 enterprise compliance and SSO rollout`,
  },
] as const;

export function EnJdMatchClient() {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [resumeText, setResumeText] = useState<string>(EN_JD_SAMPLES[0].resume);
  const [jdText, setJdText] = useState<string>(EN_JD_SAMPLES[0].jd);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<EnJdMatchReport | null>(() =>
    analyzeEnglishJdMatch(EN_JD_SAMPLES[0].jd, EN_JD_SAMPLES[0].resume)
  );

  const runMatch = (nextResume: string, nextJd: string) => {
    setError(null);
    const res = analyzeEnglishJdMatch(nextJd, nextResume);
    if (!res) {
      setError("Please paste both a resume (20+ chars) and a job description with clear skill requirements.");
      return;
    }
    setReport(res);
    void trackWorkspaceEvent("tool_jd_matched");
  };

  const handlePdfUpload = async (file: File) => {
    setError(null);
    setExtracting(true);
    try {
      const extracted = await extractPdfText(file);
      if (!extracted.trim()) {
        setError("No text layer found in this PDF.");
        return;
      }
      setResumeText(extracted);
      if (jdText.trim().length >= 20) runMatch(extracted, jdText);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to read PDF.");
    } finally {
      setExtracting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-foreground">
            Compare your resume against any target job description
          </span>
          <div className="flex flex-wrap gap-1.5">
            {EN_JD_SAMPLES.map((s) => (
              <Button
                key={s.id}
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2.5 text-xs"
                onClick={() => {
                  setResumeText(s.resume);
                  setJdText(s.jd);
                  runMatch(s.resume, s.jd);
                }}
              >
                {s.label}
              </Button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Your Resume Text
              </label>
              <input
                ref={fileRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handlePdfUpload(file);
                  e.target.value = "";
                }}
              />
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-xs"
                disabled={extracting}
                onClick={() => fileRef.current?.click()}
              >
                {extracting ? <Loader2 className="size-3.5 animate-spin" /> : <FileUp className="size-3.5" />}
                Import Local PDF
              </Button>
            </div>
            <Textarea
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              placeholder="Paste your resume summary, experience, and skills..."
              className="min-h-56 text-sm"
            />
          </div>

          <div className="space-y-2">
            <label className="block py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Target Job Description (JD)
            </label>
            <Textarea
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              placeholder="Paste the full job responsibilities and requirements..."
              className="min-h-56 text-sm"
            />
          </div>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Lock className="size-3.5" /> Runs 100% locally in your browser. Zero uploads or sign-up.
          </p>
          <Button type="button" onClick={() => runMatch(resumeText, jdText)}>
            <Target className="size-4" /> Analyze Keyword Match
          </Button>
        </div>
      </div>

      {report && (
        <div className="space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <div className="text-sm font-semibold text-foreground">
                Keyword Coverage: {report.coveragePercent}% ({report.matched.length} of {report.totalKeywords} matched)
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Add missing skills you genuinely have directly into experience bullets and your Skills section.
              </p>
            </div>
            <Button size="sm" asChild>
              <Link href="/tools/resume-builder">
                Tailor in Free Builder <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="size-4" /> Matched Keywords ({report.matched.length})
              </div>
              <div className="flex flex-wrap gap-2">
                {report.matched.map((item) => (
                  <span
                    key={item.term}
                    className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:text-emerald-200"
                  >
                    {item.term}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <AlertTriangle className="size-4" /> Missing from Resume ({report.missing.length})
              </div>
              <div className="flex flex-wrap gap-2">
                {report.missing.length > 0 ? (
                  report.missing.map((item) => (
                    <span
                      key={item.term}
                      className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-800 dark:text-amber-200"
                    >
                      {item.term}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-muted-foreground">All detected keywords matched.</span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
