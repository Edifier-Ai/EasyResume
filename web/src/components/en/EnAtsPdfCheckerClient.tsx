"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Copy,
  FileSearch,
  FileText,
  Loader2,
  Lock,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { extractPdfTextFromData } from "@/lib/pdfExtract";
import { assertPdfFileSize } from "@/lib/pdfPolicy";
import { trackWorkspaceEvent } from "@/lib/workspaceEvents";

interface EnAtsAnalysis {
  fileName: string;
  pageCount: number;
  pageTexts: string[];
  fullText: string;
  wordCount: number;
  nonSpaceChars: number;
  garbledCount: number;
  wideGapLineCount: number;
  isScanLikely: boolean;
  warnings: string[];
}

function analyzeEnPdf(
  fileName: string,
  pageCount: number,
  pageTexts: string[],
  fullText: string
): EnAtsAnalysis {
  const nonSpaceChars = fullText.replace(/\s+/g, "").length;
  const wordCount = fullText.trim().split(/\s+/).filter(Boolean).length;
  const garbledCount = (fullText.match(/[\uFFFD\uE000-\uF8FF]/g) ?? []).length;
  const lines = fullText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const wideGapLineCount = lines.filter((line) => /\S {3,}\S/.test(line)).length;
  const isScanLikely = nonSpaceChars < 60;

  const warnings: string[] = [];
  if (isScanLikely) {
    warnings.push(
      "Fewer than 60 characters extracted. This PDF is likely an image-only export or scan that ATS parsers cannot read."
    );
  }
  if (garbledCount > 0) {
    warnings.push(
      `Detected ${garbledCount} garbled or private-use glyph(s). This typically happens with custom icon fonts or broken font subsets.`
    );
  }
  if (wideGapLineCount >= 4) {
    warnings.push(
      `Detected ${wideGapLineCount} lines with wide mid-line gaps, a strong signal of multi-column text interleaving in ATS parsers.`
    );
  }
  if (pageCount > 2) {
    warnings.push(
      `Resume spans ${pageCount} pages. Most US/EU recruiters prefer 1 page for under 7 years of experience and 2 pages max for senior roles.`
    );
  }

  return {
    fileName,
    pageCount,
    pageTexts,
    fullText,
    wordCount,
    nonSpaceChars,
    garbledCount,
    wideGapLineCount,
    isScanLikely,
    warnings,
  };
}

export function EnAtsPdfCheckerClient() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [progressText, setProgressText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<EnAtsAnalysis | null>(null);
  const [copied, setCopied] = useState(false);

  const handleFile = async (file: File) => {
    setError(null);
    setCopied(false);
    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      setError("Please select a PDF resume file (.pdf).");
      return;
    }
    try {
      assertPdfFileSize(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF file exceeds size limit.");
      return;
    }

    setLoading(true);
    setProgressText("Reading local PDF text layer...");
    try {
      const buffer = await file.arrayBuffer();
      const extracted = await extractPdfTextFromData(buffer, (p) => {
        setProgressText(`Extracting page ${p.completedPages}/${p.totalPages}...`);
      });
      setAnalysis(
        analyzeEnPdf(file.name, extracted.pageCount, extracted.pageTexts, extracted.text)
      );
      void trackWorkspaceEvent("tool_ats_checked");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to parse this PDF. Make sure it is not password-protected."
      );
    } finally {
      setLoading(false);
      setProgressText("");
    }
  };

  const handleCopy = async () => {
    if (!analysis?.fullText) return;
    try {
      await navigator.clipboard.writeText(analysis.fullText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-6">
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer.files?.[0];
          if (file) void handleFile(file);
        }}
        className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-card p-8 text-center transition-colors hover:border-primary/50"
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
            e.target.value = "";
          }}
        />
        <div className="mb-3 flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
          {loading ? <Loader2 className="size-6 animate-spin" /> : <FileSearch className="size-6" />}
        </div>
        <h2 className="text-base font-semibold text-foreground">
          Drop your PDF resume here to inspect its real ATS text layer
        </h2>
        <p className="mt-1 max-w-lg text-sm text-muted-foreground">
          Runs 100% locally in your browser. Your resume file never leaves your device.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Button type="button" onClick={() => inputRef.current?.click()} disabled={loading}>
            <Upload className="size-4" />
            {loading ? progressText || "Inspecting..." : "Choose Local PDF"}
          </Button>
          <Button variant="outline" asChild>
            <Link href="/tools/resume-builder">
              Build ATS-Safe Resume <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="size-3.5" /> Unencrypted PDF files only · Zero server upload
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {analysis && (
        <div className="space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-2.5">
              <FileText className="size-5 text-primary" />
              <div>
                <div className="text-sm font-semibold text-foreground">{analysis.fileName}</div>
                <div className="text-xs text-muted-foreground">
                  {analysis.pageCount} page(s) · {analysis.wordCount} words · {analysis.nonSpaceChars} chars
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {analysis.warnings.length === 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="size-3.5" /> Clean ATS Text Layer
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="size-3.5" /> {analysis.warnings.length} Parsing Issue(s)
                </span>
              )}
              <Button type="button" size="sm" variant="outline" onClick={() => void handleCopy()}>
                <Copy className="size-3.5" />
                {copied ? "Copied" : "Copy Extracted Text"}
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-border bg-muted/25 p-3">
              <div className="text-xs text-muted-foreground">Pages</div>
              <div className="mt-1 text-xl font-bold text-foreground">{analysis.pageCount}</div>
            </div>
            <div className="rounded-xl border border-border bg-muted/25 p-3">
              <div className="text-xs text-muted-foreground">Extracted Words</div>
              <div className="mt-1 text-xl font-bold text-foreground">{analysis.wordCount}</div>
            </div>
            <div className="rounded-xl border border-border bg-muted/25 p-3">
              <div className="text-xs text-muted-foreground">Garbled Glyphs</div>
              <div className="mt-1 text-xl font-bold text-foreground">{analysis.garbledCount}</div>
            </div>
            <div className="rounded-xl border border-border bg-muted/25 p-3">
              <div className="text-xs text-muted-foreground">Multi-Column Lines</div>
              <div className="mt-1 text-xl font-bold text-foreground">
                {analysis.wideGapLineCount}
              </div>
            </div>
          </div>

          {analysis.warnings.length > 0 && (
            <ul className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-foreground">
              {analysis.warnings.map((w, i) => (
                <li key={i} className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>{w}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Exact Plain-Text Order Seen by ATS Parsers
            </div>
            <pre className="max-h-96 overflow-auto rounded-xl border border-border bg-muted/30 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-foreground">
              {analysis.fullText.trim() || "(Empty text layer — this PDF contains no selectable text.)"}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
