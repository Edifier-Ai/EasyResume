import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { EnAtsPdfCheckerClient } from "@/components/en/EnAtsPdfCheckerClient";
import { enSeoPage } from "@/lib/seo";

export const metadata = enSeoPage({
  title: "Free ATS Resume PDF Text-Layer Checker (100% Local)",
  description:
    "Check how Applicant Tracking Systems parse your PDF resume locally in your browser. Detect image-only scans, garbled fonts, and multi-column reading order bugs with zero upload.",
  path: "/tools/ats-pdf-checker",
  zhPath: "/tools/ats-pdf-checker",
  keywords: [
    "free ats resume checker",
    "pdf resume text extractor",
    "check if resume pdf is ats friendly",
    "local ats parser test",
  ],
});

export default function EnAtsPdfCheckerPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Link
        href="/tools"
        className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" /> All Free Tools
      </Link>
      <div className="mt-3 mb-6 max-w-2xl">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Free ATS Resume PDF Text-Layer Checker
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Drop your PDF to inspect the exact plain text an ATS parser reads — catch image-only
          exports, garbled glyphs, and multi-column text interleaving locally without uploading.
        </p>
      </div>
      <EnAtsPdfCheckerClient />
    </div>
  );
}
