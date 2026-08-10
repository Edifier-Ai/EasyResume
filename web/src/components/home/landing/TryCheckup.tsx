"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CircleAlert,
  Info,
  Loader2,
  Sparkles,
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
import { createContentItem, createResume, createSection } from "@/lib/schema";
import { cn } from "@/lib/utils";
import type { CheckupIssue, CheckupReport, Resume } from "@/lib/types";

/**
 * 落地页迷你体检 demo（转化钩子，P0 §3 秒出价值）。
 *
 * 粘贴一段工作经历 → 本地规则引擎立刻出分，无需进编辑器。
 * **与编辑器内完整体检完全同源**：直接把文本包装成最小可用 Resume
 * （单个 work 分区 + 单条目），跑真实的 `runCheckup()` ——
 * lexicon / 权重 / 扣分口径零重写。引擎对单段文本自然表现：
 * - aiTaste / quantification：逐条命中 lexicon，真实扣分；
 * - length：字符数估算页数（<120 字给「内容偏少」中性提示）；
 * - ats：包装用的是 classic 单栏模板 → 95 分正向提示（真实输出）；
 * - timeline：无日期 → 100 分（无 error/warn，诚实结果）。
 * 也就是说分数是引擎的诚实输出，但单段经历天然看不到「时间线冲突」
 * 「双栏 ATS」这类完整简历维度的问题 —— 文案里引导用户去编辑器跑完整版。
 */

/** 让结果「长出来」的过渡时长（本地规则本身 <5ms，纯体验节奏） */
const REVEAL_MS = 350;

const PLACEHOLDER =
  "粘贴一段你的工作经历 / 项目描述…\n例：负责公司官网前端开发与维护，参与多个需求迭代，完成了性能优化，获得好评。";

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** 把粘贴的纯文本包装成最小可用 Resume：单 work 分区 + 单条目（Tiptap HTML 形态） */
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
  const [text, setText] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [report, setReport] = useState<CheckupReport | null>(null);

  const canRun = text.trim().length >= 10;

  const actionable = useMemo(() => {
    if (!report) return [];
    return report.dimensions
      .flatMap((d) => d.issues)
      .filter((i) => !isPositiveNote(i))
      .slice(0, 3);
  }, [report]);

  const handleRun = () => {
    if (!canRun || analyzing) return;
    setAnalyzing(true);
    setReport(null);
    // 本地规则引擎同步执行 <5ms；延迟 REVEAL_MS 再展示，让结果有「长出来」的节奏
    const result = runCheckup(wrapAsResume(text.trim()));
    window.setTimeout(() => {
      setReport(result);
      setAnalyzing(false);
    }, REVEAL_MS);
  };

  return (
    <section className="border-t border-border">
      <div className="mx-auto max-w-5xl px-4 py-16 sm:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="secondary">
            <Activity className="size-3" /> 先试后写 · 3 秒出分
          </Badge>
          <h2 className="mt-3 text-3xl font-bold tracking-tight">
            粘贴一段经历，立刻体检
          </h2>
          <p className="mt-3 text-muted-foreground">
            不用注册，不用进编辑器。把一段工作经历粘进来，
            本地规则引擎当场打分——数据不出你的浏览器。
          </p>
        </div>

        <div className="mx-auto mt-10 grid max-w-4xl gap-6 lg:grid-cols-2">
          {/* 输入 */}
          <div className="flex flex-col rounded-xl border border-border bg-card p-5 shadow-sm">
            <label
              htmlFor="try-checkup-input"
              className="text-sm font-semibold"
            >
              你的一段经历
            </label>
            <Textarea
              id="try-checkup-input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={PLACEHOLDER}
              rows={7}
              className="mt-3 min-h-40 flex-1 resize-none"
            />
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                {text.trim().length > 0 && text.trim().length < 10
                  ? "再写一点点（至少 10 字）"
                  : "本地运行，不上传服务器"}
              </p>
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
                  className="flex h-full min-h-64 flex-col items-center justify-center gap-3 text-muted-foreground"
                >
                  <Loader2 className="size-6 animate-spin text-primary" />
                  <p className="text-sm">本地引擎逐条比对规则…</p>
                </motion.div>
              )}

              {!analyzing && !report && (
                <motion.div
                  key="idle"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex h-full min-h-64 flex-col items-center justify-center gap-3 text-center text-muted-foreground"
                >
                  <Activity className="size-8 text-muted-foreground/40" />
                  <p className="max-w-56 text-sm">
                    左边粘贴一段经历，
                    <br />
                    这里立刻出体检报告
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
                        体检总分{" "}
                        <span
                          className="font-mono font-bold"
                          style={{ color: `var(${scoreTextColor(report.total)})` }}
                        >
                          {report.total}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        {actionable.length > 0
                          ? `发现 ${actionable.length} 处可优化，完整简历还能查时间线 / ATS 等更多维度`
                          : "这段写得不错，进编辑器跑完整简历还能查更多维度"}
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
                          transition={{ delay: 0.3 + i * 0.07, duration: 0.25 }}
                          title="进编辑器可一键定位到段落并修改"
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
                            <span className="shrink-0 tabular-nums text-[10px] text-muted-foreground">
                              -{issue.penalty} 分
                            </span>
                          )}
                        </motion.div>
                      ))}
                    </div>
                  )}

                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.5 }}
                    className="mt-4"
                  >
                    <Button asChild className="w-full">
                      <Link href="/dashboard">
                        <Sparkles className="size-4" />
                        用 AI 完整体检 + 5 位 HR 首筛
                        <ArrowRight className="size-4" />
                      </Link>
                    </Button>
                    <p className="mt-2 text-center text-[11px] text-muted-foreground">
                      免费 · 无需注册 · 简历只存你的浏览器
                    </p>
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
