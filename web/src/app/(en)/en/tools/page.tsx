import Link from "next/link";
import { ArrowRight, FileSearch, FileText, Image as ImageIcon, Sparkles, Target } from "lucide-react";
import { enSeoPage } from "@/lib/seo";

export const metadata = enSeoPage({
  title: "Free Local-First Resume & ATS Tools (No Sign-Up)",
  description:
    "Five 100% free browser-local career tools: ATS Resume Builder (PDF & DOCX), PDF Text-Layer Checker, Instant Resume Scorer, JD Keyword Matcher, and ID Photo Resizer.",
  path: "/tools",
  zhPath: "/tools",
  keywords: [
    "free resume tools",
    "free ats resume checker",
    "free resume builder pdf docx",
    "resume keyword scanner",
    "free id photo resizer",
  ],
});

const TOOL_LIST = [
  {
    href: "/tools/resume-builder",
    icon: FileText,
    title: "Free ATS Resume Builder (PDF & Word)",
    desc: "Write and format single-column ATS-safe resumes with instant watermark-free PDF and Word (.docx) export. Autosaved locally.",
  },
  {
    href: "/tools/ats-pdf-checker",
    icon: FileSearch,
    title: "ATS PDF Text-Layer Checker",
    desc: "Inspect the exact plain-text reading order an ATS extracts from your PDF to catch image scans, garbled fonts, and interleaved columns.",
  },
  {
    href: "/tools/resume-score",
    icon: Sparkles,
    title: "Instant 7-Dimension Resume Scorer",
    desc: "Audit action verbs, quantified outcomes, clichés, scannability, and ATS hygiene locally, plus export a redacted score card PNG.",
  },
  {
    href: "/tools/jd-keyword-match",
    icon: Target,
    title: "Resume & Job Description Keyword Matcher",
    desc: "Compare your resume text or PDF against any target job posting locally to see matched and missing hard skills.",
  },
  {
    href: "/tools/resume-photo",
    icon: ImageIcon,
    title: "Headshot & Passport Photo Resizer",
    desc: "Crop US 2×2 in, EU/UK 35×45 mm, or LinkedIn 1:1 portraits and switch background colors in browser Canvas with zero photo upload.",
  },
] as const;

export default function EnToolsIndexPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">
          100% Free · Browser-Local
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">
          Free Resume &amp; ATS Career Tools
        </h1>
        <p className="mt-3 text-base text-muted-foreground">
          Every tool below runs directly inside your browser. Zero registration, zero watermarks,
          and zero server uploads.
        </p>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {TOOL_LIST.map((tool) => {
          const Icon = tool.icon;
          return (
            <Link
              key={tool.href}
              href={tool.href}
              className="group flex flex-col rounded-2xl border border-border bg-card p-6 transition-all hover:border-primary/50 hover:shadow-sm"
            >
              <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="size-5" />
              </span>
              <h2 className="mt-4 text-lg font-semibold text-foreground group-hover:text-primary">
                {tool.title}
              </h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                {tool.desc}
              </p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary">
                Open tool <ArrowRight className="size-3.5" />
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
