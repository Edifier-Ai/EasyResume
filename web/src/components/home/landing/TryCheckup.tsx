"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CircleAlert,
  Info,
  Loader2,
  Lock,
  Sparkles,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  AnimatedBar,
  ScoreRing,
  scoreTextColor,
} from "@/components/shared/Animated";
import { runCheckup, DIMENSION_LABELS, isPositiveNote } from "@/lib/checkup/engine";
import { formatTotalPenaltyLabel } from "@/lib/copy";
import { createContentItem, createResume, createSection } from "@/lib/schema";
import { cn } from "@/lib/utils";
import type { CheckupIssue, CheckupReport, Resume } from "@/lib/types";

const REVEAL_MS = 300;

const PLACEHOLDER =
  "粘贴一段你的实习、项目或工作经历…\n例：2026 届应届生 · 随时到岗。参与校园平台前端开发，负责多个需求迭代，通过赋能业务和拉齐抓手完成了性能优化，获得好评。";

const SAMPLE_SNIPPET =
  "参与校园二手交易平台与暑期实习项目的前端开发，负责多个版本迭代需求，与团队拉齐颗粒度、形成业务闭环并落地抓手，显著提升了页面加载速度和用户体验，获得了导师和团队一致好评。";

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrapAsResume(raw: string): Resume {
  const resume = createResume("classic");
  const html = raw
    .split(/\n{2,}/)
    .map((para) => `<p>${escapeHtml(para).replace(/\n/g, "<br>")}</p>`)
    .join("");
  resume.sections = [
    createSection("work", {
      items: [createContentItem({ text: html, heading: "粘贴的经历" })],
    }),
  ];
  return resume;
}

function IssueIcon({ severity }: { severity: CheckupIssue["severity"] }) {
  if (severity === "error")
    return <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-destructive" />;
  if (severity === "warn")
    return <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" />;
  return <Info className="mt-0.5 size-3.5 shrink-0 text-primary/70" />;
}

export function TryCheckup() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [report, setReport] = useState<CheckupReport | null>(null);
  const revealTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (revealTimerRef.current !== null) {
        window.clearTimeout(revealTimerRef.current);
      }
    };
  }, []);

  const canRun = text.trim().length >= 10;

  const allActionable = useMemo(() => {
    if (!report) return [];
    return report.dimensions
      .flatMap((d) => d.issues)
      .filter((i) => !isPositiveNote(i));
  }, [report]);
  const actionable = useMemo(() => allActionable.slice(0, 4), [allActionable]);
  const hiddenActionableCount = Math.max(0, allActionable.length - actionable.length);

  const runOnText = (raw: string) => {
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
    }
    setAnalyzing(true);
    setReport(null);
    // 单段文本模式：只评表达可信度、成果证据与段落可读性，过滤依赖完整简历的字段/时间线/ATS 报错
    const result = runCheckup(wrapAsResume(raw.trim()), { singleSnippetMode: true });
    revealTimerRef.current = window.setTimeout(() => {
      revealTimerRef.current = null;
      setReport(result);
      setAnalyzing(false);
    }, REVEAL_MS);
  };

  const handleRun = () => {
    if (!canRun || analyzing) return;
    runOnText(text);
  };

  const handleFillSample = () => {
    setText(SAMPLE_SNIPPET);
    runOnText(SAMPLE_SNIPPET);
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
    <section id="try-checkup" className="scroll-mt-16 border-t border-border">
      <div className="mx-auto max-w-5xl px-4 py-16 sm:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="secondary">
            <Activity className="size-3" /> 免注册 · 当场试测
          </Badge>
          <h2 className="mt-3 text-3xl font-bold tracking-tight">
            粘贴一段经历，当场体检
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            即时挑出空话套话与缺失数据
          </p>
        </div>

        <div className="mx-auto mt-10 grid max-w-4xl gap-6 lg:grid-cols-2">
          {/* 输入 */}
          <div className="flex flex-col rounded-xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="try-checkup-input" className="text-sm font-semibold">
                你的一段经历
              </label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-primary"
                onClick={handleFillSample}
                disabled={analyzing}
              >
                <Wand2 className="size-3.5" /> 填入示例试测
              </Button>
            </div>
            <Textarea
              id="try-checkup-input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={PLACEHOLDER}
              rows={7}
              className="mt-3 min-h-40 flex-1 resize-none"
            />
            <div className="mt-3 flex items-center justify-between gap-3">
              {text.trim().length > 0 && text.trim().length < 10 ? (
                <p className="text-xs font-medium text-foreground/80">
                  再写一点点（至少 10 字）
                </p>
              ) : (
                <Link
                  href="/privacy"
                  prefetch={false}
                  className="inline-flex items-center gap-1 text-xs text-foreground/75 transition-colors hover:text-foreground"
                >
                  <Lock className="size-3.5" aria-hidden />
                  本地检测不上传 · 隐私说明
                </Link>
              )}
              <Button onClick={handleRun} disabled={!canRun || analyzing}>
                {analyzing ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> 体检中…
                  </>
                ) : (
                  <>
                    立即体检 <ArrowRight className="size-4" />
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* 结果 */}
          <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <AnimatePresence mode="wait">
              {analyzing && (
                <motion.div
                  key="loading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex h-full min-h-64 flex-col items-center justify-center gap-3 text-foreground/85"
                >
                  <Loader2 className="size-6 animate-spin text-primary" />
                  <p className="text-sm font-medium">正在逐句检查…</p>
                </motion.div>
              )}

              {!analyzing && !report && (
                <motion.div
                  key="idle"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex h-full min-h-64 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-muted/30 px-6 py-8 text-center"
                >
                  <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Activity className="size-5" aria-hidden />
                  </span>
                  <p className="max-w-64 text-sm font-medium text-foreground">
                    在左侧粘贴一段经历，点击「立即体检」
                  </p>
                  <p className="max-w-64 text-xs text-foreground/80">
                    也可点击「填入示例试测」立即查看检查效果
                  </p>
                </motion.div>
              )}

              {!analyzing && report && (
                <motion.div
                  key="result"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, ease: "easeOut" }}
                >
                  <div className="flex items-center gap-4">
                    <ScoreRing score={report.total} size={72} numberClassName="text-lg" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">
                        单段体检分{" "}
                        <span
                          className="font-mono font-bold"
                          style={{ color: `var(${scoreTextColor(report.total)})` }}
                        >
                          {report.total}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        {allActionable.length > 0
                          ? `有 ${allActionable.length} 处表达或成果可改进；进编辑器可查齐全部 7 项（含时间线、网申兼容与篇幅）`
                          : "表达清楚实在；进编辑器可查齐全部 7 项并核对岗位关键词"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2">
                    {report.dimensions.map((d, i) => (
                      <motion.div
                        key={d.dimension}
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.08 + i * 0.05, duration: 0.25 }}
                        className="grid grid-cols-[76px_1fr_28px] items-center gap-2 text-xs"
                      >
                        <span className="text-muted-foreground">
                          {DIMENSION_LABELS[d.dimension]}
                        </span>
                        <AnimatedBar value={d.score} />
                        <span className="text-right font-mono tabular-nums">{d.score}</span>
                      </motion.div>
                    ))}
                  </div>

                  {actionable.length > 0 && (
                    <div className="mt-4 space-y-1 border-t border-border pt-3">
                      {actionable.map((issue, i) => (
                        <motion.div
                          key={issue.id}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.2 + i * 0.06, duration: 0.25 }}
                          className={cn(
                            "flex items-start gap-1.5 rounded-md px-1.5 py-1 text-xs",
                            "hover:bg-muted"
                          )}
                        >
                          <IssueIcon severity={issue.severity} />
                          <span className="min-w-0 flex-1 leading-relaxed text-foreground/90">
                            {issue.message}
                          </span>
                          {typeof issue.penalty === "number" && issue.penalty > 0 && (
                            <span className="shrink-0 text-xs font-medium tabular-nums text-foreground/80">
                              {formatTotalPenaltyLabel(issue.penalty)}
                            </span>
                          )}
                        </motion.div>
                      ))}
                      {hiddenActionableCount > 0 && (
                        <p className="px-1.5 pt-1 text-[11px] text-muted-foreground">
                          其余 {hiddenActionableCount} 处建议可在编辑器内查看并逐条定位修改
                        </p>
                      )}
                    </div>
                  )}

                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.35 }}
                    className="mt-4"
                  >
                    <Button onClick={handleContinueInEditor} className="w-full">
                      <Sparkles className="size-4" />
                      带这段内容进编辑器，做完整七维体检
                      <ArrowRight className="size-4" />
                    </Button>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
