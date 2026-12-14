"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileUp,
  Loader2,
  Lock,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { evaluateEnglishResume, type EnResumeScoreReport } from "@/lib/checkup/enEngine";
import { extractPdfText } from "@/lib/pdfExtract";
import { trackWorkspaceEvent } from "@/lib/workspaceEvents";
import { cn } from "@/lib/utils";

const SCORE_SAMPLES = [
  {
    id: "weak",
    label: "Weak Software Engineer",
    text: `Hardworking team player who is passionate about software engineering and detail-oriented.
Experience
Software Engineer, Acme Tech (2023 - Present)
- Responsible for building frontend pages and maintaining internal tools.
- Worked on backend API fixes and assisted in weekly sprint planning meetings.
- Helped with database updates and resolved customer tickets with strong communication skills.
Skills: JavaScript, React, Node.js`,
  },
  {
    id: "strong",
    label: "Strong Staff Engineer",
    text: `Alex Rivera | alex@example.com
Experience
Senior Software Engineer, Northstar Commerce (2022 - Present)
- Architected a Next.js and TypeScript checkout pipeline serving 1.4M monthly users, reducing p95 load latency from 480ms to 135ms.
- Automated Playwright end-to-end checks in GitHub Actions, cutting production regressions by 62% and saving 14 engineering hours weekly.
- Led migration of 18 legacy REST endpoints to GraphQL, lifting checkout conversion by 6.8% ($390K annualized revenue).
Education: B.S. Computer Science, University of Washington
Skills: TypeScript, React, Next.js, Node.js, PostgreSQL, Redis, AWS, Docker`,
  },
  {
    id: "newgrad",
    label: "CS New Grad",
    text: `Daniel Chen | daniel.chen@example.com
Education
B.S. in Computer Science, UC San Diego (2022 - 2026) · GPA 3.85
Experience
Software Engineering Intern, SignalBridge Labs (Summer 2025)
- Engineered a Go webhook retry worker handling 40,000 daily events, reducing failed deliveries by 81%.
- Built integration tests across 14 payment flows, shrinking release verification from 4 hours to 45 minutes.
Projects
- Shipped a local-first PDF search utility in Python and React indexing 2,500 files in under 9 seconds.
Skills: Python, Go, TypeScript, React, PostgreSQL, Docker, Linux`,
  },
] as const;

function drawScoreCardPng(report: EnResumeScoreReport): string | null {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, canvas.width, 280);

  ctx.fillStyle = "#93c5fd";
  ctx.font = "600 26px system-ui, -apple-system, sans-serif";
  ctx.fillText("EASY RESUME · LOCAL 7-DIMENSION SCORE CARD", 72, 92);

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 92px system-ui, -apple-system, sans-serif";
  ctx.fillText(`${report.totalScore}`, 72, 206);
  ctx.font = "600 34px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#cbd5e1";
  ctx.fillText("/ 100", 225, 204);

  ctx.fillStyle = "#e2e8f0";
  ctx.font = "500 24px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    `${report.wordCount} words · ${report.quantifiedLineCount}/${report.bulletCount} quantified lines · Redacted`,
    72,
    248
  );

  let y = 350;
  ctx.fillStyle = "#0f172a";
  ctx.font = "700 30px system-ui, -apple-system, sans-serif";
  ctx.fillText("Dimension Breakdown", 72, y);
  y += 44;

  for (const dim of report.dimensions) {
    ctx.fillStyle = "#334155";
    ctx.font = "600 24px system-ui, -apple-system, sans-serif";
    ctx.fillText(dim.label, 72, y);
    ctx.fillText(`${dim.score}`, 960, y);

    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(72, y + 14, 936, 16);
    ctx.fillStyle = dim.score >= 80 ? "#059669" : dim.score >= 60 ? "#2563eb" : "#d97706";
    ctx.fillRect(72, y + 14, Math.round((936 * dim.score) / 100), 16);
    y += 66;
  }

  y += 28;
  ctx.fillStyle = "#0f172a";
  ctx.font = "700 30px system-ui, -apple-system, sans-serif";
  ctx.fillText("Top Findings", 72, y);
  y += 42;

  const linesToDraw =
    report.issues.length > 0
      ? report.issues.slice(0, 4).map((i) => `• ${i.message} (-${i.pointsLost} pts)`)
      : ["• Clean ATS structure with strong verbs and measurable outcomes."];

  ctx.fillStyle = "#334155";
  ctx.font = "500 23px system-ui, -apple-system, sans-serif";
  for (const line of linesToDraw) {
    ctx.fillText(line.slice(0, 72), 72, y);
    y += 44;
  }

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 1246, canvas.width, 104);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "600 25px system-ui, -apple-system, sans-serif";
  ctx.fillText("Free Local-First Resume Checker · en.esaylab.com", 72, 1308);

  return canvas.toDataURL("image/png");
}

export function EnResumeScoreClient() {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [text, setText] = useState<string>(SCORE_SAMPLES[0].text);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<EnResumeScoreReport>(() =>
    evaluateEnglishResume(SCORE_SAMPLES[0].text)
  );

  const runScore = (source: string) => {
    setError(null);
    if (source.trim().length < 25) {
      setError("Please paste at least 25 characters of resume text or upload a local PDF.");
      return;
    }
    setReport(evaluateEnglishResume(source));
    void trackWorkspaceEvent("tool_score_checked");
  };

  const handlePdfUpload = async (file: File) => {
    setError(null);
    setExtracting(true);
    try {
      const extracted = await extractPdfText(file);
      if (!extracted.trim()) {
        setError("No selectable text found in this PDF. Try the ATS PDF Checker first.");
        return;
      }
      setText(extracted);
      runScore(extracted);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to extract text from PDF.");
    } finally {
      setExtracting(false);
    }
  };

  const handleDownloadCard = () => {
    const dataUrl = drawScoreCardPng(report);
    if (!dataUrl) return;
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `resume-score-${report.totalScore}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    void trackWorkspaceEvent("tool_card_downloaded");
  };

  return (
    <div className="grid gap-6 rounded-2xl border border-border bg-card p-5 sm:p-6 lg:grid-cols-[1.05fr_1fr]">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-foreground">
            Paste resume text or upload a local PDF
          </span>
          <div className="flex flex-wrap gap-1.5">
            {SCORE_SAMPLES.map((sample) => (
              <Button
                key={sample.id}
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2.5 text-xs"
                onClick={() => {
                  setText(sample.text);
                  runScore(sample.text);
                }}
              >
                {sample.label}
              </Button>
            ))}
          </div>
        </div>

        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste your work experience bullets, summary, skills, and education..."
          className="min-h-72 text-sm leading-relaxed"
        />

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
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
              variant="outline"
              size="sm"
              disabled={extracting}
              onClick={() => fileRef.current?.click()}
            >
              {extracting ? <Loader2 className="size-4 animate-spin" /> : <FileUp className="size-4" />}
              Upload Local PDF
            </Button>
          </div>
          <Button type="button" onClick={() => runScore(text)}>
            <Sparkles className="size-4" /> Score Resume
          </Button>
        </div>

        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="size-3.5" /> Deterministic 7-dimension engine runs 100% locally in your browser.
        </p>
      </div>

      <div className="space-y-5 rounded-xl border border-border bg-muted/20 p-5">
        <div className="flex items-center justify-between gap-4 border-b border-border pb-4">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                "flex size-16 flex-col items-center justify-center rounded-full border-4 font-bold",
                report.totalScore >= 80
                  ? "border-emerald-500 text-emerald-700 dark:text-emerald-300"
                  : report.totalScore >= 60
                    ? "border-primary text-primary"
                    : "border-amber-500 text-amber-700 dark:text-amber-300"
              )}
            >
              <span className="text-xl leading-none">{report.totalScore}</span>
              <span className="text-[10px] font-medium text-muted-foreground">/100</span>
            </div>
            <div>
              <div className="text-sm font-semibold text-foreground">
                Local Resume Score {report.totalScore} / 100
              </div>
              <div className="text-xs text-muted-foreground">
                {report.wordCount} words · {report.quantifiedLineCount}/{report.bulletCount} quantified lines
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          {report.dimensions.map((dim) => (
            <div key={dim.key} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-foreground">{dim.label}</span>
                <span className="tabular-nums text-muted-foreground">{dim.score}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    "h-full rounded-full transition-all",
                    dim.score >= 80
                      ? "bg-emerald-500"
                      : dim.score >= 60
                        ? "bg-primary"
                        : "bg-amber-500"
                  )}
                  style={{ width: `${dim.score}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        {report.issues.length > 0 ? (
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Actionable Fixes
            </div>
            {report.issues.slice(0, 4).map((issue) => (
              <div
                key={issue.id}
                className="rounded-lg border border-border bg-card p-3 text-xs leading-relaxed"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-foreground">{issue.message}</span>
                  <span className="shrink-0 font-semibold text-amber-600 dark:text-amber-400">
                    -{issue.pointsLost} pts
                  </span>
                </div>
                <p className="mt-1 text-muted-foreground">{issue.suggestion}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="size-4 shrink-0" />
            <span>Strong metrics, clear action verbs, and zero resume clichés detected.</span>
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          <Button type="button" variant="outline" size="sm" onClick={handleDownloadCard}>
            <Download className="size-4" /> Download Redacted Score Card (PNG)
          </Button>
          <Button size="sm" asChild>
            <Link href="/tools/resume-builder">
              Fix in Free Builder <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
