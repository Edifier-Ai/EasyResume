import Link from "next/link";
import { Code2, Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { enSeoPage } from "@/lib/seo";
import { SITE_REPO_URL } from "@/lib/site";

export const metadata = enSeoPage({
  title: "Local-First Privacy Architecture",
  description:
    "How Easy Resume processes resumes, PDFs, job descriptions, and portrait photos 100% locally in your browser with zero server-side resume database and zero third-party ad trackers.",
  path: "/privacy",
  zhPath: "/privacy",
});

export default function EnPrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
        <ShieldCheck className="size-3.5 text-primary" /> Local-First · MIT Open Source
      </div>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground">
        Privacy Architecture (en.esaylab.com)
      </h1>
      <p className="mt-3 text-base leading-relaxed text-muted-foreground">
        Your resume contains sensitive personal data. Easy Resume is built so your career history,
        uploaded PDFs, job descriptions, and face photos never leave your browser.
      </p>

      <div className="mt-8 space-y-5">
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
            <Lock className="size-4 text-primary" /> 1. Zero Server-Side Resume Storage
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Resume drafts save exclusively to your browser&apos;s localStorage. PDF generation
            (@react-pdf/renderer), Word (.docx) generation, PDF text extraction (pdfjs-dist),
            7-dimension scoring, JD keyword matching, and Canvas photo cropping execute entirely
            client-side.
          </p>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-base font-semibold text-foreground">
            2. Minimal, Content-Free Product Analytics
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            en.esaylab.com loads zero ad pixels, zero Google Analytics cookies, zero session
            recording, and zero China third-party analytics scripts. First-party proxied PostHog EU
            analytics (via <code className="rounded bg-muted px-1">/_ph</code> with autocapture and
            session replay disabled) and aggregate counters only log sanitized paths, allowlisted
            feature actions, and visible editor engagement time, never resume text or PII. Browser
            Do Not Track, Global Privacy Control, and the in-app analytics toggle disable reporting
            immediately.
          </p>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-base font-semibold text-foreground">
            3. Independently Auditable Open Source
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            You can inspect every network call in DevTools or audit the complete Next.js codebase on
            GitHub under the MIT License.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button variant="outline" size="sm" asChild>
              <a href={SITE_REPO_URL} target="_blank" rel="noopener noreferrer">
                <Code2 className="size-4" /> Inspect Source on GitHub
              </a>
            </Button>
            <Button size="sm" asChild>
              <Link href="/tools/resume-builder">Back to Free Resume Builder</Link>
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
