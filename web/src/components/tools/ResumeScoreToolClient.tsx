"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CircleAlert,
  Download,
  FileUp,
  Info,
  Loader2,
  Lock,
  Sparkles,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AnimatedBar, ScoreRing, scoreTextColor } from "@/components/shared/Animated";
import { DIMENSION_LABELS, isPositiveNote, runCheckup } from "@/lib/checkup/engine";
import { formatTotalPenaltyLabel } from "@/lib/copy";
import { extractPdfText } from "@/lib/pdfExtract";
import { createContentItem, createResume, createSection } from "@/lib/schema";
import { generateScreeningCard } from "@/lib/screening-card";
import { buildCheckupShareSnapshot } from "@/lib/share";
import { SITE_URL } from "@/lib/site";
import { trackWorkspaceEvent } from "@/lib/workspaceEvents";
import type { CheckupIssue, CheckupReport, Resume } from "@/lib/types";
import { cn } from "@/lib/utils";

const PRESETS = [
  {
    id: "dev",
    label: "研发经历示例",
    text: "参与公司交易后台与前端页面迭代开发，负责多个版本需求上线，与团队拉齐颗粒度并落地业务闭环，显著提升了页面加载速度与稳定性，获得团队一致好评。",
  },
  {
    id: "pm",
    label: "产品经理示例",
    text: "负责 B 端数据看板需求规划与原型文档编写，多次参与跨部门沟通对齐，跟进研发与测试完成了版本重构与功能上线，推进节奏顺畅，取得了良好成效。",
  },
  {
    id: "grad",
    label: "应届生实习示例",
    text: "在暑期实习期间协助部门完成了日常活动运营和公众号排期整理，参与了多次线下宣讲执行，积累了丰富的跨团队协作经验，提升了抗压与学习能力。",
  },
] as const;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function textToDraftResume(raw: string): Resume {
  const resume = createResume("classic");
  const blocks = raw
    .trim()
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br>")}</p>`)
    .join("");
  resume.sections = [
    createSection("work", {
      items: [createContentItem({ heading: "待体检经历", text: blocks })],
    }),
  ];
  return resume;
}

function IssueIcon({ severity }: { severity: CheckupIssue["severity"] }) {
  if (severity === "error") {
    return <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-destructive" />;
  }
  if (severity === "warn") {
    return <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-500" />;
  }
  return <Info className="mt-0.5 size-3.5 shrink-0 text-primary/70" />;
}

export function ResumeScoreToolClient() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [text, setText] = useState("");
  const [activePreset, setActivePreset] = useState<string | null>(null);
  const [extractingPdf, setExtractingPdf] = useState(false);
  const [downloadingCard, setDownloadingCard] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<CheckupReport | null>(null);
  const [resumeDraft, setResumeDraft] = useState<Resume | null>(null);
  const [usedPreset, setUsedPreset] = useState(false);

  const canRun = text.trim().length >= 10;

  const actionable = useMemo(() => {
    if (!report) return [];
    return report.dimensions.flatMap((d) => d.issues).filter((i) => !isPositiveNote(i));
  }, [report]);

  const executeCheckup = (raw: string, isSample: boolean) => {
    setError(null);
    const trimmed = raw.trim();
    if (trimmed.length < 10) {
      setError("请至少输入 10 个字的工作或项目经历。");
      return;
    }
    const draft = textToDraftResume(trimmed);
    const singleSnippetMode = trimmed.length < 420;
    const result = runCheckup(draft, { singleSnippetMode });
    setResumeDraft(draft);
    setReport(result);
    setUsedPreset(isSample);
    void trackWorkspaceEvent("tool_score_checked");
  };

  const handleUploadPdf = async (file: File) => {
    setError(null);
    setExtractingPdf(true);
    try {
      const extracted = await extractPdfText(file);
      if (extracted.replace(/\s+/g, "").length < 20) {
        setError("未能从该 PDF 读取到足够文字，可能是图片扫描件；可进入工作台使用本地 OCR 导入。");
        return;
      }
      setActivePreset(null);
      setText(extracted);
      executeCheckup(extracted, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "读取 PDF 失败，请改用粘贴文本。");
    } finally {
      setExtractingPdf(false);
    }
  };

  const handleDownloadCard = async () => {
    if (!report) return;
    setDownloadingCard(true);
    setError(null);
    try {
      const snapshot = buildCheckupShareSnapshot(report, resumeDraft ?? undefined, {
        isPreview: usedPreset,
        hideContact: true,
      });
      const blob = await generateScreeningCard(snapshot, {
        url: `${SITE_URL}/tools/resume-score`,
      });
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `easy-resume-checkup-${Math.round(report.total)}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
      void trackWorkspaceEvent("tool_card_downloaded");
    } catch {
      setError("生成成绩单图片失败，请稍后重试。");
    } finally {
      setDownloadingCard(false);
    }
  };

  const handleContinueInEditor = () => {
    const trimmed = text.trim();
    if (trimmed) {
      try {
        window.sessionStorage.setItem("er:pending-try-text", trimmed);
      } catch {
        // ignore
      }
      router.push("/dashboard?from=try");
      return;
    }
    router.push("/dashboard");
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs lg:grid lg:grid-cols-2 lg:divide-x lg:divide-border">
      {/* 左侧输入 */}
      <div className="flex flex-col p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="score-tool-textarea" className="text-sm font-semibold">
            粘贴经历文本，或直接上传本地 PDF
          </label>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setActivePreset(preset.id);
                  setText(preset.text);
                  executeCheckup(preset.text, true);
                }}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors",
                  activePreset === preset.id
                    ? "border-primary/50 bg-primary/10 text-primary"
                    : "border-border bg-background text-muted-foreground hover:border-primary/35 hover:text-foreground"
                )}
              >
                <Wand2 className="size-3" aria-hidden />
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <Textarea
          id="score-tool-textarea"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setActivePreset(null);
          }}
          rows={9}
          placeholder="粘贴你的工作经历、项目经历或整份简历文字；也可以点击下方按钮直接上传本地 PDF 简历…"
          className="mt-3.5 min-h-52 flex-1 resize-y rounded-xl border-border/80 bg-background/70 p-3.5 text-sm leading-relaxed"
        />

        {error && <p className="mt-2.5 text-xs text-destructive">{error}</p>}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleUploadPdf(file);
              e.target.value = "";
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={extractingPdf}
            onClick={() => fileInputRef.current?.click()}
          >
            {extractingPdf ? (
              <>
                <Loader2 className="size-3.5 animate-spin" /> 读取 PDF 中…
              </>
            ) : (
              <>
                <FileUp className="size-3.5" /> 上传本地 PDF 体检
              </>
            )}
          </Button>
          <Button
            type="button"
            disabled={!canRun || extractingPdf}
            onClick={() => executeCheckup(text, false)}
            className="px-5"
          >
            立即体检打分 <ArrowRight className="size-4" />
          </Button>
        </div>

        <p className="mt-3 inline-flex items-center gap-1 text-xs text-muted-foreground">
          <Lock className="size-3" aria-hidden />
          纯本地浏览器算分，不上传简历正文；规则详见{" "}
          <Link href="/methodology/resume-checkup" className="text-primary hover:underline">
            七维评分标准
          </Link>
        </p>
      </div>

      {/* 右侧诊断结果 */}
      <div className="border-t border-border bg-muted/20 p-5 sm:p-6 lg:border-t-0">
        {!report ? (
          <div className="flex h-full min-h-64 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-background/60 px-6 py-8 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Activity className="size-5" aria-hidden />
            </span>
            <p className="text-sm font-semibold">粘贴经历或上传 PDF 后即刻出分</p>
            <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
              自动排查模糊开头词、空泛黑话、缺少量化基线与篇幅问题，支持一键导出脱敏成绩单图片。
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <ScoreRing score={report.total} size={74} numberClassName="text-lg" />
              <div className="min-w-0">
                <p className="text-sm font-semibold">
                  本地体检总分{" "}
                  <span
                    className="font-mono font-bold"
                    style={{ color: `var(${scoreTextColor(report.total)})` }}
                  >
                    {report.total}
                  </span>{" "}
                  / 100
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {actionable.length > 0
                    ? `共检出 ${actionable.length} 项具体改写建议，按扣分权重从高到低排列`
                    : "表达扎实具体，未检出明显空话或量化缺失"}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {report.dimensions.map((d) => (
                <div
                  key={d.dimension}
                  className="grid grid-cols-[76px_1fr_32px] items-center gap-2 text-xs"
                >
                  <span className="text-muted-foreground">{DIMENSION_LABELS[d.dimension]}</span>
                  <AnimatedBar value={d.score} />
                  <span className="text-right font-mono tabular-nums">{d.score}</span>
                </div>
              ))}
            </div>

            {actionable.length > 0 && (
              <div className="max-h-52 space-y-1.5 overflow-y-auto border-t border-border pt-3">
                {actionable.slice(0, 6).map((issue) => (
                  <div
                    key={issue.id}
                    className="flex items-start gap-2 rounded-lg bg-background/85 px-2.5 py-2 text-xs ring-1 ring-border/70"
                  >
                    <IssueIcon severity={issue.severity} />
                    <span className="min-w-0 flex-1 leading-relaxed text-foreground/90">
                      {issue.message}
                    </span>
                    {typeof issue.penalty === "number" && issue.penalty > 0 && (
                      <span className="shrink-0 font-mono text-[11px] font-semibold text-destructive">
                        {formatTotalPenaltyLabel(issue.penalty)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="grid gap-2 pt-2 sm:grid-cols-2">
              <Button
                type="button"
                variant="outline"
                disabled={downloadingCard}
                onClick={handleDownloadCard}
              >
                {downloadingCard ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> 生成长图中…
                  </>
                ) : (
                  <>
                    <Download className="size-4" /> 保存脱敏体检长图
                  </>
                )}
              </Button>
              <Button type="button" onClick={handleContinueInEditor}>
                <Sparkles className="size-4" /> 进编辑器逐句改写
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
