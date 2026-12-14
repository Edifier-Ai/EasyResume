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

const REVEAL_MS = 160;

const PLACEHOLDER =
  "粘贴一段你的实习、项目或工作经历…\n例：参与公司平台前端开发，负责多个需求迭代，通过赋能业务和拉齐抓手完成了性能优化，获得好评。";

const PRESET_SNIPPETS = [
  {
    id: "dev",
    label: "研发空话示例",
    text: "参与校园二手交易平台与暑期实习项目的前端开发，负责多个版本迭代需求，与团队拉齐颗粒度、形成业务闭环并落地抓手，显著提升了页面加载速度和用户体验，获得了导师和团队一致好评。",
  },
  {
    id: "pm",
    label: "产品流水账示例",
    text: "负责 B 端后台产品需求规划与文档编写，参与了多次跨部门沟通对齐，跟进研发和测试完成了系统重构与日常功能上线，整体推进节奏良好，取得了明显成效。",
  },
  {
    id: "ops",
    label: "运营缺数据示例",
    text: "负责社群日常维护与线上活动策划执行，协助团队深耕私域流量、赋能业务增长，通过多种组合拳玩法大幅提升了用户活跃度与转化，得到了领导的充分认可。",
  },
] as const;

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
  const [activePreset, setActivePreset] = useState<string | null>(null);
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

  const handleFillPreset = (preset: (typeof PRESET_SNIPPETS)[number]) => {
    setActivePreset(preset.id);
    setText(preset.text);
    runOnText(preset.text);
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
    <section id="try-checkup" className="scroll-mt-16 border-t border-border/80">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-primary">
            <Activity className="size-3.5" aria-hidden />
            免注册 · 本机即时算分
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
            粘贴一段经历，当场体检
          </h2>
        </div>

        <div className="mx-auto mt-10 overflow-hidden rounded-2xl border border-border/80 bg-card/95 shadow-sm lg:grid lg:grid-cols-2 lg:divide-x lg:divide-border/80">
          {/* 左侧输入台 */}
          <div className="flex flex-col p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="try-checkup-input" className="text-sm font-semibold text-foreground">
                输入或选一段常见经历
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {PRESET_SNIPPETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={analyzing}
                    onClick={() => handleFillPreset(preset)}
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
              id="try-checkup-input"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setActivePreset(null);
              }}
              placeholder={PLACEHOLDER}
              rows={7}
              className="mt-3.5 min-h-44 flex-1 resize-none rounded-xl border-border/80 bg-background/70 p-3.5 text-sm leading-relaxed"
            />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              {text.trim().length > 0 && text.trim().length < 10 ? (
                <p className="text-xs font-medium text-foreground/80">
                  再补充一点内容（至少 10 字）
                </p>
              ) : (
                <Link
                  href="/privacy"
                  prefetch={false}
                  className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
                >
                  <Lock className="size-3.5" aria-hidden />
                  纯浏览器本地检测，不上传文本
                </Link>
              )}
              <Button onClick={handleRun} disabled={!canRun || analyzing} className="rounded-xl px-5">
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

          {/* 右侧实时诊断结果 */}
          <div className="border-t border-border/80 bg-muted/20 p-5 sm:p-7 lg:border-t-0">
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
                  <p className="text-sm font-medium">正在逐句检查空话与量化缺失…</p>
                </motion.div>
              )}

              {!analyzing && !report && (
                <motion.div
                  key="idle"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex h-full min-h-64 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-background/60 px-6 py-8 text-center"
                >
                  <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <Activity className="size-5" aria-hidden />
                  </span>
                  <p className="max-w-72 text-sm font-semibold text-foreground">
                    点上方任意示例，或粘贴你的真实经历
                  </p>
                  <p className="max-w-72 text-xs leading-relaxed text-muted-foreground">
                    实时标出空泛动词、黑话堆砌与缺少基线数据的句子，给出明确扣分原因。
                  </p>
                </motion.div>
              )}

              {!analyzing && report && (
                <motion.div
                  key="result"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, ease: "easeOut" }}
                >
                  <div className="flex items-center gap-4">
                    <ScoreRing score={report.total} size={74} numberClassName="text-lg" />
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
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {allActionable.length > 0
                          ? `发现 ${allActionable.length} 处可改写点；进编辑器可查齐全部 7 项（含时间线、网申兼容与篇幅）`
                          : "表达扎实具体；进编辑器可查齐全部 7 项并核对岗位关键词"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 space-y-2.5">
                    {report.dimensions.map((d, i) => (
                      <motion.div
                        key={d.dimension}
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.06 + i * 0.04, duration: 0.22 }}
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
                    <div className="mt-4 space-y-1.5 border-t border-border/80 pt-3.5">
                      {actionable.map((issue, i) => (
                        <motion.div
                          key={issue.id}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.16 + i * 0.05, duration: 0.22 }}
                          className="flex items-start gap-2 rounded-lg bg-background/80 px-2.5 py-2 text-xs ring-1 ring-border/60"
                        >
                          <IssueIcon severity={issue.severity} />
                          <span className="min-w-0 flex-1 leading-relaxed text-foreground/90">
                            {issue.message}
                          </span>
                          {typeof issue.penalty === "number" && issue.penalty > 0 && (
                            <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-destructive">
                              {formatTotalPenaltyLabel(issue.penalty)}
                            </span>
                          )}
                        </motion.div>
                      ))}
                      {hiddenActionableCount > 0 && (
                        <p className="px-1 pt-1 text-[11px] text-muted-foreground">
                          其余 {hiddenActionableCount} 处建议可在编辑器内逐句定位修改
                        </p>
                      )}
                    </div>
                  )}

                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.1 }}
                    className="mt-5"
                  >
                    <Button onClick={handleContinueInEditor} className="w-full rounded-xl">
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
