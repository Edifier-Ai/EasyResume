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

interface AtsAnalysis {
  fileName: string;
  pageCount: number;
  pageTexts: string[];
  fullText: string;
  charCount: number;
  nonSpaceChars: number;
  garbledCount: number;
  wideGapLineCount: number;
  isScanLikely: boolean;
  warnings: string[];
}

function analyzeExtractedPages(
  fileName: string,
  pageCount: number,
  pageTexts: string[],
  fullText: string
): AtsAnalysis {
  const nonSpaceChars = fullText.replace(/\s+/g, "").length;
  const garbledMatches = fullText.match(/[\uFFFD\uE000-\uF8FF]/g);
  const garbledCount = garbledMatches?.length ?? 0;
  const lines = fullText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  // 同行存在多个大段空白通常意味着双栏布局在纯文本提取中被横向拼接
  const wideGapLineCount = lines.filter((line) => /\S {3,}\S/.test(line)).length;
  const isScanLikely = nonSpaceChars < 60;

  const warnings: string[] = [];
  if (isScanLikely) {
    warnings.push(
      "提取到的有效文字不足 60 字，这份 PDF 很可能是图片导出或扫描件，网申系统通常无法检索其中内容。"
    );
  }
  if (garbledCount > 0) {
    warnings.push(
      `检测到 ${garbledCount} 处乱码或私用区符号，常见于特殊图标字体或未正确嵌入字体子集，建议换标准黑体或宋体重新导出。`
    );
  }
  if (wideGapLineCount >= 4) {
    warnings.push(
      `发现 ${wideGapLineCount} 行包含明显分栏间隔，存在双栏文字横向串行风险，官网网申建议改用自上而下单栏模板。`
    );
  }
  if (pageCount > 2) {
    warnings.push(`当前简历共 ${pageCount} 页，校招及 5 年内社招建议控制在 1 页，突出高相关经历。`);
  }

  return {
    fileName,
    pageCount,
    pageTexts,
    fullText,
    charCount: fullText.length,
    nonSpaceChars,
    garbledCount,
    wideGapLineCount,
    isScanLikely,
    warnings,
  };
}

export function AtsPdfCheckerClient() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [progressText, setProgressText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AtsAnalysis | null>(null);
  const [copied, setCopied] = useState(false);

  const handleFile = async (file: File) => {
    setError(null);
    setCopied(false);
    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      setError("请选择 PDF 格式的简历文件。");
      return;
    }
    try {
      assertPdfFileSize(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF 文件大小超出限制。");
      return;
    }

    setLoading(true);
    setProgressText("正在读取本地 PDF 文字层…");
    try {
      const buffer = await file.arrayBuffer();
      const extracted = await extractPdfTextFromData(buffer, (p) => {
        setProgressText(`正在提取第 ${p.completedPages}/${p.totalPages} 页文字层…`);
      });
      setAnalysis(
        analyzeExtractedPages(
          file.name,
          extracted.pageCount,
          extracted.pageTexts,
          extracted.text
        )
      );
      void trackWorkspaceEvent("tool_ats_checked");
    } catch (err) {
      setError(
        err instanceof Error
          ? `无法读取该 PDF（${err.message}），请确认文件未加密且未损坏。`
          : "无法读取该 PDF，请确认文件未加密且未损坏。"
      );
    } finally {
      setLoading(false);
      setProgressText("");
    }
  };

  const handleCopyText = async () => {
    if (!analysis?.fullText) return;
    try {
      await navigator.clipboard.writeText(analysis.fullText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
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
        className="rounded-2xl border-2 border-dashed border-border bg-card p-6 text-center transition-colors hover:border-primary/50 sm:p-8"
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
        <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          {loading ? (
            <Loader2 className="size-6 animate-spin" />
          ) : (
            <FileSearch className="size-6" />
          )}
        </span>
        <h2 className="mt-4 text-lg font-semibold">拖入或选择简历 PDF，查看网申解析文字顺序</h2>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {loading
            ? progressText
            : "全程在当前浏览器本地提取，不上传原文件至服务器"}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Button
            type="button"
            disabled={loading}
            onClick={() => inputRef.current?.click()}
            className="h-10 px-6"
          >
            <Upload className="size-4" /> 选择本地 PDF 简历
          </Button>
          <Button type="button" variant="outline" asChild className="h-10">
            <Link href="/dashboard">
              直接用 ATS 低风险模板新建 <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
        <p className="mt-4 inline-flex items-center gap-1 text-xs text-muted-foreground">
          <Lock className="size-3" aria-hidden />
          仅支持未加密 PDF；隐私处理规则见{" "}
          <Link href="/privacy" className="text-primary hover:underline">
            隐私与本地保存说明
          </Link>
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {analysis && (
        <div className="space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <FileText className="size-4 text-primary" />
              <span className="break-all">{analysis.fileName}</span>
            </div>
            <span
              className={
                analysis.warnings.length === 0
                  ? "inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                  : "inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300"
              }
            >
              {analysis.warnings.length === 0 ? (
                <>
                  <CheckCircle2 className="size-3.5" /> 未检出明显解析异常
                </>
              ) : (
                <>
                  <AlertTriangle className="size-3.5" /> 发现 {analysis.warnings.length} 项网申风险提示
                </>
              )}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-border bg-muted/30 p-3 text-center">
              <p className="text-xs text-muted-foreground">总页数</p>
              <p className="mt-1 font-mono text-xl font-bold">{analysis.pageCount}</p>
            </div>
            <div className="rounded-xl border border-border bg-muted/30 p-3 text-center">
              <p className="text-xs text-muted-foreground">有效字符数</p>
              <p className="mt-1 font-mono text-xl font-bold">{analysis.nonSpaceChars}</p>
            </div>
            <div className="rounded-xl border border-border bg-muted/30 p-3 text-center">
              <p className="text-xs text-muted-foreground">可疑乱码符号</p>
              <p className="mt-1 font-mono text-xl font-bold">{analysis.garbledCount}</p>
            </div>
            <div className="rounded-xl border border-border bg-muted/30 p-3 text-center">
              <p className="text-xs text-muted-foreground">分栏间隔行数</p>
              <p className="mt-1 font-mono text-xl font-bold">{analysis.wideGapLineCount}</p>
            </div>
          </div>

          {analysis.warnings.length > 0 && (
            <ul className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-foreground/90">
              {analysis.warnings.map((w) => (
                <li key={w} className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>{w}</span>
                </li>
              ))}
            </ul>
          )}

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-sm font-semibold">网申系统（ATS）提取出的实际阅读顺序</p>
              {analysis.fullText && (
                <Button type="button" variant="outline" size="sm" onClick={handleCopyText}>
                  <Copy className="size-3.5" /> {copied ? "已复制文本" : "复制提取结果"}
                </Button>
              )}
            </div>
            <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-xl border border-border bg-muted/35 p-4 font-mono text-xs leading-relaxed text-foreground/90">
              {analysis.fullText || "（未提取到可复制文字层，该文件可能为纯图片或扫描件）"}
            </pre>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 p-4">
            <p className="text-sm text-foreground/90">
              需要重排为清晰单栏并无水印导出 PDF / Word？可一键载入经典单栏模板。
            </p>
            <Button size="sm" asChild>
              <Link href="/dashboard?template=classic">
                使用经典单栏重排 <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
