import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { EnResumeBuilderClient } from "@/components/en/EnResumeBuilderClient";
import { enSeoPage } from "@/lib/seo";

export const metadata = enSeoPage({
  title: "Free ATS Resume Builder — Export Watermark-Free PDF & Word (.docx)",
  description:
    "Build an ATS-friendly single-column resume directly in your browser with zero sign-up and zero download paywall. Export selectable-text PDF, editable Word (.docx), and JSON backup for free.",
  path: "/tools/resume-builder",
  zhPath: "/tools/word-resume",
  keywords: [
    "free resume builder no sign up",
    "free ats resume builder",
    "export resume to word docx free",
    "free pdf resume builder without watermark",
  ],
});

export default function EnResumeBuilderPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Link
        href="/tools"
        className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" /> All Free Tools
      </Link>
      <div className="mt-3 mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Free ATS Resume Builder (PDF &amp; Word .docx)
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Edit directly in your browser with live ATS scoring and instant watermark-free PDF and
          Word (.docx) downloads. Drafts autosave locally on your device.
        </p>
      </div>
      <EnResumeBuilderClient />
    </div>
  );
}
