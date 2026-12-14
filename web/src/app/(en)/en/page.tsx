import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Code2,
  FileSearch,
  FileText,
  Image as ImageIcon,
  Lock,
  Sparkles,
  Target,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { JsonLd, faqPageJsonLd } from "@/lib/jsonld";
import { enSeoPage } from "@/lib/seo";
import { GLOBAL_SITE_DESCRIPTION, GLOBAL_SITE_URL, SITE_REPO_URL } from "@/lib/site";

export const metadata = enSeoPage({
  title: "Free Local-First Resume Builder & ATS Checker (No Sign-Up, No Paywall)",
  description: GLOBAL_SITE_DESCRIPTION,
  path: "/",
  zhPath: "/",
  keywords: [
    "free resume builder no sign up",
    "free ats resume checker",
    "open source resume builder",
    "watermark free pdf docx resume",
    "resume keyword matcher",
    "local first resume builder",
  ],
});

const HOME_FAQS = [
  {
    q: "Is Easy Resume really free to download PDF and Word (.docx) without a paywall?",
    a: "Yes. Every tool on en.esaylab.com — including the ATS Resume Builder, PDF/DOCX exports, ATS PDF text-layer checker, 7-dimension scorer, JD keyword matcher, and headshot photo resizer — is 100% free with zero watermarks, zero sign-up walls, and MIT open-source code.",
  },
  {
    q: "Do you upload or store my resume on a server?",
    a: "No. Your resume drafts, PDFs, job descriptions, and portrait photos are processed locally inside your browser using JavaScript, Canvas, and localStorage. Nothing is uploaded to a resume database.",
  },
  {
    q: "Will my exported PDF pass Workday, Greenhouse, and Lever ATS parsers?",
    a: "Yes. Easy Resume generates clean single-column vector PDFs using standard built-in PDF fonts with a real selectable text layer, plus native .docx files. You can also verify any existing PDF in our local ATS PDF Checker.",
  },
  {
    q: "How is Easy Resume different from Zety, Resume.io, or Canva?",
    a: "Zety and Resume.io require paid subscriptions to download finished PDFs or Word files, and Canva designs can break ATS plain-text reading order. Easy Resume is MIT open-source, runs locally in your browser, and never locks downloads behind a trial.",
  },
];

const TOOLS = [
  {
    href: "/tools/resume-builder",
    icon: FileText,
    badge: "PDF + Word (.docx)",
    title: "Free ATS Resume Builder",
    desc: "Build clean single-column resumes with live ATS scoring and instant watermark-free PDF & DOCX exports.",
  },
  {
    href: "/tools/ats-pdf-checker",
    icon: FileSearch,
    badge: "Browser PDF Parser",
    title: "ATS PDF Text-Layer Checker",
    desc: "See the exact plain text an ATS reads from your PDF to catch image scans, garbled glyphs, and column interleaving.",
  },
  {
    href: "/tools/resume-score",
    icon: Sparkles,
    badge: "7-Dimension Checkup",
    title: "Instant Resume Score Checker",
    desc: "Detect weak verbs, clichés, and missing metrics locally — then export a redacted 1080×1350 score card PNG.",
  },
  {
    href: "/tools/jd-keyword-match",
    icon: Target,
    badge: "Job Description Diff",
    title: "Resume Keyword Matcher",
    desc: "Compare your resume against any job description locally to surface missing hard skills before applying.",
  },
  {
    href: "/tools/resume-photo",
    icon: ImageIcon,
    badge: "Zero Photo Upload",
    title: "Headshot & ID Photo Resizer",
    desc: "Crop US 2×2 in, EU/UK 35×45 mm, or LinkedIn 1:1 headshots and switch backgrounds to white, blue, red, or gray in Canvas.",
  },
] as const;

export default function EnHomePage() {
  const softwareAppLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Easy Resume",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: `${GLOBAL_SITE_URL}/`,
    inLanguage: "en",
    isAccessibleForFree: true,
    description: GLOBAL_SITE_DESCRIPTION,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };

  return (
    <div>
      <JsonLd data={{ "@graph": [softwareAppLd, faqPageJsonLd(HOME_FAQS)] }} />

      {/* Hero */}
      <section className="border-b border-border/70 bg-gradient-to-b from-muted/35 to-background">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:py-20">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-xs">
              <Lock className="size-3.5 text-primary" />
              <span>No Sign-Up · 100% Local-First · MIT Open Source</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
              Free Resume Builder &amp; ATS Toolkit — Without Download Paywalls
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Build ATS-safe resumes, export watermark-free PDF &amp; Word (.docx), inspect PDF
              text layers, score bullets, and match job descriptions directly in your browser. Your
              files never leave your device.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Button size="lg" asChild>
                <Link href="/tools/resume-builder">
                  Build Free Resume <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/tools/ats-pdf-checker">Check Existing PDF (ATS)</Link>
              </Button>
              <Button size="lg" variant="ghost" asChild>
                <a href={SITE_REPO_URL} target="_blank" rel="noopener noreferrer">
                  <Code2 className="size-4" /> View Source
                </a>
              </Button>
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="size-3.5 text-emerald-600" /> Watermark-free PDF &amp; DOCX
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="size-3.5 text-emerald-600" /> Zero account or credit card
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="size-3.5 text-emerald-600" /> Zero server-side resume storage
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 5 Free Local Tools */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              Five Free Browser-Local Career Tools
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Open any tool directly — zero login walls, zero cloud uploads.
            </p>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href="/tools">
              All Free Tools <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.href}
                href={tool.href}
                className="group flex flex-col rounded-2xl border border-border bg-card p-5 transition-all hover:border-primary/50 hover:shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="size-5" />
                  </span>
                  <span className="rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                    {tool.badge}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-semibold text-foreground group-hover:text-primary">
                  {tool.title}
                </h3>
                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted-foreground">
                  {tool.desc}
                </p>
                <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary">
                  Launch free tool <ArrowRight className="size-3.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Examples, Guides & Comparisons */}
      <section className="border-y border-border/70 bg-muted/20">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-14 md:grid-cols-3">
          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="text-lg font-semibold text-foreground">15 Role Resume Examples</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Before-and-after bullet rewrites, ATS keywords, and checklists for Software
              Engineers, Product Managers, Data Analysts, Finance, and New Grads.
            </p>
            <Button variant="outline" size="sm" asChild className="mt-4">
              <Link href="/examples">
                Browse Examples <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="text-lg font-semibold text-foreground">10 Practical ATS &amp; Career Guides</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Evidence-based guides on PDF vs Word formats, quantifying bullets without revenue
              numbers, employment gaps, and one-page cut priorities.
            </p>
            <Button variant="outline" size="sm" asChild className="mt-4">
              <Link href="/guides">
                Read Guides <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="text-lg font-semibold text-foreground">Honest Tool Comparisons</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Side-by-side comparison of download paywalls, ATS parsing safety, and data privacy
              across Zety, Resume.io, Canva, Kickresume, and open-source alternatives.
            </p>
            <Button variant="outline" size="sm" asChild className="mt-4">
              <Link href="/compare/zety-resume-io-alternatives">
                Compare Builders <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-4xl px-4 py-14">
        <h2 className="text-center text-2xl font-bold tracking-tight text-foreground">
          Frequently Asked Questions
        </h2>
        <div className="mt-8 space-y-4">
          {HOME_FAQS.map((item) => (
            <div key={item.q} className="rounded-xl border border-border bg-card p-5">
              <h3 className="text-sm font-semibold text-foreground sm:text-base">{item.q}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
