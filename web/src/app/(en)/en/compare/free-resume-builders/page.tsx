import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { JsonLd, faqPageJsonLd } from "@/lib/jsonld";
import { enSeoPage } from "@/lib/seo";

export const metadata = enSeoPage({
  title: "Free Resume Builders Compared (2026): No Paywall, ATS & Privacy Matrix",
  description:
    "Objective side-by-side comparison of free and paid resume builders across PDF/Word download paywalls, sign-up requirements, ATS parsing safety, and open-source local privacy.",
  path: "/compare/free-resume-builders",
  zhPath: "/compare/free-resume-builders",
  keywords: [
    "free resume builders compared",
    "best free resume builder without paywall",
    "open source resume builder comparison",
    "ats friendly resume builder",
  ],
});

const ROWS = [
  {
    tool: "Easy Resume (en.esaylab.com)",
    account: "No sign-up",
    pdfDocx: "$0 forever (PDF + Word .docx, no watermark)",
    storage: "100% browser local",
    ats: "Single-column selectable text + built-in ATS checker",
    license: "MIT Open Source",
  },
  {
    tool: "Zety / ResumeNow",
    account: "Email required",
    pdfDocx: "Paid trial / subscription to download PDF or DOCX",
    storage: "Cloud account",
    ats: "Mixed (depends on template)",
    license: "Proprietary",
  },
  {
    tool: "Resume.io",
    account: "Email required",
    pdfDocx: "Free TXT only; PDF/DOCX requires paid plan",
    storage: "Cloud account",
    ats: "Mixed",
    license: "Proprietary",
  },
  {
    tool: "Canva",
    account: "Account required",
    pdfDocx: "Free PDF (some Pro assets); no native clean DOCX",
    storage: "Cloud account",
    ats: "High risk on multi-column graphic templates",
    license: "Proprietary",
  },
  {
    tool: "Reactive Resume",
    account: "Account or self-host",
    pdfDocx: "Free PDF; no native Word (.docx) export",
    storage: "Cloud or self-hosted DB",
    ats: "Good on single-column templates",
    license: "MIT Open Source",
  },
  {
    tool: "Google Docs / LibreOffice",
    account: "Google account / local install",
    pdfDocx: "Free PDF & DOCX",
    storage: "Google Drive / local disk",
    ats: "High (manual formatting effort)",
    license: "Proprietary / MPL",
  },
] as const;

const FAQS = [
  {
    q: "Which resume builders let you download both PDF and Word (.docx) without paying?",
    a: "Easy Resume and desktop/cloud office suites (Google Docs, LibreOffice) export both PDF and .docx at $0 with no watermark. Most commercial web resume builders gate PDF or DOCX behind a recurring trial.",
  },
  {
    q: "Why does local-first storage matter for a resume?",
    a: "Resumes contain your full legal name, phone number, email, home city, and work history. Browser-local processing eliminates the risk of third-party resume database leaks or recruitment spam.",
  },
];

export default function EnCompareFreeBuildersPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <JsonLd data={faqPageJsonLd(FAQS)} />

      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">
          2026 Objective Comparison
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">
          Free Resume Builders Compared: Paywalls, ATS Safety &amp; Privacy
        </h1>
        <p className="mt-3 text-base text-muted-foreground">
          Many resume websites advertise free editing and then charge when you click Download.
          Here is a factual breakdown of account gates, export formats, ATS reliability, and data
          storage across popular options.
        </p>
      </div>

      <div className="mt-8 overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[760px] text-left text-xs sm:text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-semibold">Tool</th>
              <th className="px-4 py-3 font-semibold">Sign-Up</th>
              <th className="px-4 py-3 font-semibold">PDF &amp; Word Export</th>
              <th className="px-4 py-3 font-semibold">Data Storage</th>
              <th className="px-4 py-3 font-semibold">ATS Safety</th>
              <th className="px-4 py-3 font-semibold">License</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {ROWS.map((row) => (
              <tr key={row.tool} className="align-top">
                <td className="px-4 py-3 font-semibold text-foreground">{row.tool}</td>
                <td className="px-4 py-3 text-muted-foreground">{row.account}</td>
                <td className="px-4 py-3 text-foreground">{row.pdfDocx}</td>
                <td className="px-4 py-3 text-muted-foreground">{row.storage}</td>
                <td className="px-4 py-3 text-muted-foreground">{row.ats}</td>
                <td className="px-4 py-3 text-muted-foreground">{row.license}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/tools/resume-builder">
            Try Easy Resume Builder Free <ArrowRight className="size-4" />
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/compare/zety-resume-io-alternatives">
            See Zety &amp; Resume.io Alternatives
          </Link>
        </Button>
      </div>

      <section className="mt-12 space-y-3">
        <h2 className="text-xl font-semibold text-foreground">Frequently Asked Questions</h2>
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
