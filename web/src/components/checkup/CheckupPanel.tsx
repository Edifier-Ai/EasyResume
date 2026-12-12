"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "motion/react";
import {
  ChevronDown,
  ChevronUp,
  Sparkles,
  AlertTriangle,
  CircleAlert,
  Info,
  ShieldCheck,
  Lock,
  MapPin,
  CheckCircle2,
  Crosshair,
  Copy,
  KeyRound,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useEditor } from "@/lib/store";
import { useSettings } from "@/lib/settings";
import {
  runCheckup,
  DIMENSION_LABELS,
  SCREENING_GATE_MIN_TOTAL,
  isPositiveNote,
} from "@/lib/checkup/engine";
import { analyzeJdMatch, type JdMatchResult } from "@/lib/checkup/jdMatch";
import {
  isResumeReadyForScreening,
  useScreening,
  isReportStale,
} from "@/lib/screening";
import { AGENTS } from "@/lib/agents";
import { locateResumeTarget } from "@/lib/locate";
import { RewriteButton } from "./RewriteButton";
import { saveCheckupSnapshot } from "@/lib/db";
import { hashResumeContent } from "@/lib/schema";
import { htmlToText } from "@/lib/richtext";
import { useReviewSuggestions } from "@/lib/reviewSuggestions";
import { cn } from "@/lib/utils";
import {
  AgentAvatarGroup,
  ScoreRing,
} from "@/components/shared/Animated";
import { QuickAiConfigDialog } from "@/components/settings/QuickAiConfigDialog";
import type {
  CheckupDimensionId,
  CheckupIssue,
  CheckupReport,
  Resume,
} from "@/lib/types";
import { AnalysisProfileCard } from "./AnalysisProfileCard";

const ScreeningDialog = dynamic(
  () =>
    import("@/components/screening/ScreeningDialog").then(
      (m) => m.ScreeningDialog
    ),
  { ssr: false }
);

const AiCoachDialog = dynamic(
  () => import("./AiCoachDialog").then((m) => m.AiCoachDialog),
  { ssr: false }
);

/** I7-4：error 用红色 CircleAlert，与 warn 的三角拉开层级 */
function IssueIcon({ severity }: { severity: CheckupIssue["severity"] }) {
  if (severity === "error")
    return <CircleAlert className="size-3.5 shrink-0 text-destructive" />;
  if (severity === "warn")
    return <AlertTriangle className="size-3.5 shrink-0 text-warning" />;
  return <Info className="size-3.5 shrink-0 text-primary/70" />;
}

/**
 * F3-2 快照节流：分数/问题数变化立即写；仅内容哈希变化（分数未变）
 * 则等编辑停顿满 4s 再写，避免每次停笔都触发 idb-keyval。
 */
const SNAPSHOT_IDLE_MS = 4000;
/** I7-5：里程碑庆祝阈值（编辑过程中上穿才触发） */
const MILESTONE_GOOD = 60;
const MILESTONE_GREAT = 80;

export function CheckupPanel() {
  const resume = useEditor((s) => s.resume);
  const setLayout = useEditor((s) => s.setLayout);
  const collapsed = useSettings((s) => s.checkupCollapsed);
  const setCollapsed = useSettings((s) => s.setCheckupCollapsed);
  const byokEnabled = useSettings((s) => s.byokEnabled);
  const apiKey = useSettings((s) => s.apiKey);
  const startScreening = useScreening((s) => s.startScreening);
  const screeningStatus = useScreening((s) => s.status);
  const screeningReport = useScreening((s) => s.report);
  const replaceReviewSource = useReviewSuggestions((s) => s.replaceSource);

  const [report, setReport] = useState<CheckupReport | null>(null);
  /** 当前 report 是基于哪份 resume 计算的；reviewing 由引用对比派生（resume 一变即"复核中"） */
  const [computedFor, setComputedFor] = useState<Resume | null>(null);
  const [screeningOpen, setScreeningOpen] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const [aiCoachOpen, setAiCoachOpen] = useState(false);
  const [coachInitialPrompt, setCoachInitialPrompt] = useState<string | null>(null);
  const [quickConfigOpen, setQuickConfigOpen] = useState(false);
  const [delta, setDelta] = useState<number | null>(null);
  const [focusedDimension, setFocusedDimension] =
    useState<CheckupDimensionId | null>(null);
  const [issuesExpanded, setIssuesExpanded] = useState(false);
  const [aiExpanded, setAiExpanded] = useState(false);
  const [jdExpanded, setJdExpanded] = useState(false);
  const [jdText, setJdText] = useState("");
  const [jdResult, setJdResult] = useState<JdMatchResult | null>(null);
  const [jdError, setJdError] = useState<string | null>(null);
  const jdResumeIdRef = useRef<string | null>(null);
  const jdActiveRef = useRef(false);

  const prevReportRef = useRef<CheckupReport | null>(null);
  const lastResumeIdRef = useRef<string | null>(null);
  const deltaTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapMetaRef = useRef<{
    total: number;
    issueCount: number;
    contentHash: string;
  } | null>(null);
  const snapLastWriteRef = useRef(0);
  const snapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resumeId = resume?.id ?? null;

  // 切换简历时清空 JD 匹配状态，避免 A 简历的 JD 结果残留到 B 简历
  useEffect(() => {
    if (!resumeId) return;
    const prevId = jdResumeIdRef.current;
    jdResumeIdRef.current = resumeId;
    if (prevId !== null && prevId !== resumeId) {
      const timer = window.setTimeout(() => {
        setJdText("");
        setJdResult(null);
        setJdError(null);
        jdActiveRef.current = false;
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [resumeId]);

  // 已激活 JD 匹配后，修改简历正文自动防抖重算匹配度
  useEffect(() => {
    if (!resume || !jdActiveRef.current) return;
    const trimmed = jdText.trim();
    if (trimmed.replace(/\s+/g, "").length < 30) return;
    const timer = window.setTimeout(() => {
      const updated = analyzeJdMatch(trimmed, resume);
      if (updated && updated.jdKeywords.length > 0) {
        setJdResult(updated);
      }
    }, 600);
    return () => window.clearTimeout(timer);
  }, [resume, jdText]);

  const writeSnapshot = useCallback((target: Resume, rep: CheckupReport) => {
    const contentHash = hashResumeContent(target);
    const dims: Record<string, number> = {};
    // 口径与快照契约一致（F-B）：warn/error 计为可优化问题数
    let issueCount = 0;
    for (const d of rep.dimensions) {
      dims[d.dimension] = d.score;
      issueCount += d.issues.filter((i) => i.severity !== "info").length;
    }
    snapMetaRef.current = { total: rep.total, issueCount, contentHash };
    snapLastWriteRef.current = Date.now();
    // 写入可能以 DbError 拒绝（库不可用等）：快照只是回流钩子，绝不影响编辑
    saveCheckupSnapshot(target.id, {
      total: rep.total,
      dims,
      issueCount,
      computedAt: Date.now(),
      contentHash,
      methodologyVersion: rep.methodologyVersion,
    }).catch(() => {});
  }, []);

  // E2.8：编辑停止 800ms 内刷新；刷新期间头像群脉冲，体现"HR 复核中"
  useEffect(() => {
    if (!resume) return;
    const timer = setTimeout(() => {
      if (typeof window === "undefined") return;
      // 切换简历时重置基线：不拿旧简历的分数庆祝，也不沿用旧快照元信息
      if (lastResumeIdRef.current !== resume.id) {
        lastResumeIdRef.current = resume.id;
        prevReportRef.current = null;
        setFocusedDimension(null);
        snapMetaRef.current = null;
        snapLastWriteRef.current = 0;
      }
      const next = runCheckup(resume);
      setReport(next);
      setComputedFor(resume);

      // I7-5：仅总分上升时浮「+N ↑」；里程碑只在编辑过程中上穿 60/80 触发，
      // 首次加载（prev 为空）即高分不庆祝
      const prev = prevReportRef.current;
      const comparable =
        prev && prev.methodologyVersion === next.methodologyVersion;
      if (comparable && next.total > prev.total) {
        setDelta(next.total - prev.total);
        if (deltaTimerRef.current) clearTimeout(deltaTimerRef.current);
        deltaTimerRef.current = setTimeout(() => setDelta(null), 2500);
        if (prev.total < MILESTONE_GOOD && next.total >= MILESTONE_GOOD) {
          toast.success("体检分冲上 60：简历站稳了，继续磨");
        }
        if (prev.total < MILESTONE_GREAT && next.total >= MILESTONE_GREAT) {
          toast.success("体检分冲上 80：可以放心送去首筛了");
        }
      } else if (prev && !comparable) {
        setDelta(null);
        if (deltaTimerRef.current) clearTimeout(deltaTimerRef.current);
      }
      prevReportRef.current = next;

      // F3-2：快照节流写入
      const contentHash = hashResumeContent(resume);
      const issueCount = next.dimensions.reduce(
        (acc, d) => acc + d.issues.filter((i) => i.severity !== "info").length,
        0
      );
      const meta = snapMetaRef.current;
      const scoreChanged =
        !meta || meta.total !== next.total || meta.issueCount !== issueCount;
      const hashStale = !meta || meta.contentHash !== contentHash;
      if (snapTimerRef.current) {
        clearTimeout(snapTimerRef.current);
        snapTimerRef.current = null;
      }
      if (scoreChanged) {
        writeSnapshot(resume, next);
      } else if (hashStale) {
        const wait = Math.max(
          0,
          SNAPSHOT_IDLE_MS - (Date.now() - snapLastWriteRef.current)
        );
        if (wait === 0) {
          writeSnapshot(resume, next);
        } else {
          const target = resume;
          const rep = next;
          snapTimerRef.current = setTimeout(
            () => writeSnapshot(target, rep),
            wait
          );
        }
      }
    }, 800);
    return () => {
      clearTimeout(timer);
      if (snapTimerRef.current) {
        clearTimeout(snapTimerRef.current);
        snapTimerRef.current = null;
      }
    };
  }, [resume, writeSnapshot]);

  useEffect(
    () => () => {
      if (deltaTimerRef.current) clearTimeout(deltaTimerRef.current);
    },
    []
  );

  // 体检结论同步标到对应原文；这里只挂瞬时建议与证据，绝不修改简历内容。
  useEffect(() => {
    if (!computedFor || !report) return;
    const suggestions = report.dimensions.flatMap((dimension) =>
      dimension.issues.flatMap((issue) => {
        if (isPositiveNote(issue) || !issue.targetSectionId) return [];
        const item = issue.targetItemId
          ? computedFor.sections
              .find((section) => section.id === issue.targetSectionId)
              ?.items.find((candidate) => candidate.id === issue.targetItemId)
          : undefined;
        return [
          {
            id: issue.id,
            sectionId: issue.targetSectionId,
            itemId: issue.targetItemId,
            evidence: issue.highlight ?? "",
            message: issue.message,
            warnings: [],
            isPreview: false,
            baseItemText: item
              ? htmlToText(item.text).replace(/\s+/g, " ").trim()
              : "",
            issue,
          },
        ];
      })
    );
    replaceReviewSource(computedFor.id, "checkup", suggestions);
  }, [computedFor, report, replaceReviewSource]);

  if (!resume) return null;

  // resume 引用新于上次计算即视为"复核中"（含首次计算前），无需 effect 内同步 setState
  const reviewing = resume !== computedFor;
  const gate = isResumeReadyForScreening(resume);
  const running = screeningStatus === "running";
  const busy = reviewing || running;
  // 与 screening.ts 的执行条件同口径（Q6：Key 为空不算 BYOK）
  const byokActive = byokEnabled && apiKey.trim().length > 0;

  // F1-2（首筛包 crossNeeds 集成）：已完成且内容未变化 → 入口转完成态状态条，
  // 点击只打开报告弹窗，不再发起 startScreening（避免缓存复用流程的视觉跳变）；
  // 内容一改 isReportStale 即 true，自动回退默认文案
  const doneReport =
    screeningStatus === "done" &&
    screeningReport &&
    !isReportStale(screeningReport, resume)
      ? screeningReport
      : null;
  const screeningPassCount = doneReport
    ? doneReport.results.filter((r) => r.passed).length
    : 0;

  const allIssues = report ? report.dimensions.flatMap((d) => d.issues) : [];
  // I7-3：正向/中性提示（「经典单栏对 ATS 最友好」「内容偏少」）单独一行，不凑数
  const positiveNotes = allIssues.filter(isPositiveNote);
  const actionableIssues = allIssues.filter((i) => !isPositiveNote(i));
  const visibleActionableIssues = focusedDimension
    ? actionableIssues.filter((issue) => issue.dimension === focusedDimension)
    : actionableIssues;
  const errorIssues = actionableIssues.filter((i) => i.severity === "error");
  const allGreen = Boolean(report) && actionableIssues.length === 0;

  // F1-1 软门槛：error 级问题存在或总分低于建议线时，列出最值得修的条目
  const gateIssues: CheckupIssue[] =
    errorIssues.length > 0
      ? errorIssues
      : actionableIssues
          .filter((i) => i.severity === "warn")
          .sort((a, b) => (b.penalty ?? 0) - (a.penalty ?? 0))
          .slice(0, 3);
  const belowGate = report ? report.total < SCREENING_GATE_MIN_TOTAL : false;
  const shouldSoftGate = gate.ready && (errorIssues.length > 0 || belowGate);

  const locateIssue = (issue: CheckupIssue) => {
    const sid = issue.targetSectionId;
    const sec = resume.sections.find((s) => s.id === sid);
    const itm = sec?.items.find((i) => i.id === issue.targetItemId);
    const secHidden = sec && (sec.visible ?? true) === false;
    const itmHidden = itm && (itm.visible ?? true) === false;
    if (secHidden || itmHidden) {
      toast.info(
        secHidden
          ? `「${sec?.title ?? "该模块"}」当前隐藏，已为你定位到编辑区`
          : "该条目当前隐藏，已为你定位到编辑区"
      );
    }
    locateResumeTarget(issue.targetSectionId, issue.targetItemId);
  };

  const launchScreening = () => {
    setScreeningOpen(true);
    void startScreening(resume);
  };

  const runJdMatch = () => {
    if (!resume) return;
    const trimmed = jdText.trim();
    if (!trimmed) {
      setJdError("先粘贴一段岗位 JD 再分析");
      setJdResult(null);
      jdActiveRef.current = false;
      return;
    }
    if (trimmed.replace(/\s+/g, "").length < 30) {
      setJdError("JD 太短（不足 30 字），关键词提取不可靠，多贴几行职责/要求");
      setJdResult(null);
      jdActiveRef.current = false;
      return;
    }
    const result = analyzeJdMatch(trimmed, resume);
    if (!result || result.jdKeywords.length === 0) {
      setJdError("没能从这段 JD 提取到有效关键词，换一段包含职责/任职要求的文本试试");
      setJdResult(null);
      jdActiveRef.current = false;
      return;
    }
    setJdError(null);
    setJdResult(result);
    jdActiveRef.current = true;
    if (result.jdKeywords.length < 3) {
      setJdError("只提取到很少关键词，匹配度仅供参考；建议贴完整的 JD（含任职要求）");
    }
  };

  const copyMissing = () => {
    if (!jdResult || jdResult.missing.length === 0) return;
    void navigator.clipboard
      .writeText(jdResult.missing.join("、"))
      .then(() => toast.success(`已复制 ${jdResult.missing.length} 个缺失关键词`))
      .catch(() => toast.error("复制失败，请手动选择"));
  };

  const handleScreen = () => {
    if (shouldSoftGate) {
      setGateOpen(true);
      return;
    }
    launchScreening();
  };

  const applyQuickFix = (issue: CheckupIssue) => {
    if (!issue.quickFix || issue.quickFix.kind !== "layout") return;
    setLayout(issue.quickFix.patch);
    toast.success(`${issue.quickFix.label}，正在重新体检…`);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card/60">
      {/* Header */}
      <button
        type="button"
        onClick={() => setCollapsed(!collapsed)}
        className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left"
      >
        <ShieldCheck className="size-4 text-primary" />
        <span className="text-sm font-semibold">简历体检</span>
        <Badge variant="outline" className="h-5 px-1.5 text-[9px] text-muted-foreground">
          {reviewing ? "本地复核中…" : "本地实时"}
        </Badge>
        <span className="flex-1" />
        {report && (
          <>
            {/* I7-5：总分上升时的「+N ↑」回血浮标 */}
            <AnimatePresence>
              {delta !== null && (
                <motion.span
                  key={`delta-${report.computedAt}`}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="text-[11px] font-semibold tabular-nums"
                  style={{ color: "var(--score-text-high)" }}
                >
                  +{delta} ↑
                </motion.span>
              )}
            </AnimatePresence>
            {/* I7-1：总分换 ScoreRing（自 Features 提取共享） */}
            <ScoreRing
              score={report.total}
              size={40}
              label={null}
              numberClassName="text-xs"
            />
          </>
        )}
        {collapsed ? (
          <ChevronDown className="size-4 text-muted-foreground" />
        ) : (
          <ChevronUp className="size-4 text-muted-foreground" />
        )}
      </button>

      {/* 体检内容：纯 CSS 淡入（compositor 驱动，无焦点/后台也能播），绕开 Motion v13 进入动画延迟 bug */}
      {!collapsed && (
        <div className="animate-enter-fade">
          <div className="overflow-hidden">
            {/* 紧凑化：体检结果（本地/即时/高频）为主，AI 首筛收成可展开小卡置底 */}
            <div className="space-y-2 border-t border-border/60 px-3 py-2.5">
              {report && (
                <AnalysisProfileCard
                  report={report}
                  focusedDimension={focusedDimension}
                  onFocusDimension={(dimension) => {
                    setFocusedDimension(dimension);
                    if (dimension) setIssuesExpanded(true);
                  }}
                  onLocateIssue={locateIssue}
                  onApplyQuickFix={applyQuickFix}
                />
              )}

              {/* 问题清单：默认只露摘要条，点击就地展开；正向提示/全绿态一并归入展开区 */}
              {report && actionableIssues.length > 0 && (
                <div className="border-t border-border/60 pt-1.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setIssuesExpanded((v) => !v)}
                      aria-expanded={issuesExpanded}
                      className="flex min-h-7 min-w-0 flex-1 items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <AlertTriangle className="size-3.5 text-warning" />
                      {focusedDimension
                        ? `${DIMENSION_LABELS[focusedDimension]} · ${visibleActionableIssues.length} 处建议`
                        : `全部 ${actionableIssues.length} 处可优化`}
                      {issuesExpanded ? (
                        <ChevronUp className="ml-auto size-3.5" />
                      ) : (
                        <ChevronDown className="ml-auto size-3.5" />
                      )}
                    </button>
                    {focusedDimension && (
                      <button
                        type="button"
                        onClick={() => setFocusedDimension(null)}
                        className="min-h-7 shrink-0 rounded px-1.5 text-[9px] text-primary hover:bg-primary/10"
                      >
                        清除筛选
                      </button>
                    )}
                  </div>
                  {issuesExpanded && (
                    <div className="animate-enter-fade mt-1.5 max-h-48 space-y-1 overflow-y-auto pr-1">
                      <AnimatePresence initial={false}>
                        {visibleActionableIssues.map((issue, i) => (
                          <motion.div
                            key={issue.id}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ delay: i * 0.04, duration: 0.25, ease: "easeOut" }}
                            className="flex w-full items-start gap-1.5 rounded-md px-1.5 py-1 text-xs hover:bg-muted"
                          >
                            <button
                              type="button"
                              onClick={() => locateIssue(issue)}
                              title="点击定位到对应段落，去修改"
                              className="flex min-w-0 flex-1 items-start gap-1.5 text-left"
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
                              {(issue.targetSectionId || issue.targetItemId) && (
                                <MapPin className="mt-0.5 size-3 shrink-0 text-primary/70" />
                              )}
                            </button>
                            {issue.quickFix ? (
                              <button
                                type="button"
                                onClick={() => applyQuickFix(issue)}
                                className="inline-flex min-h-7 shrink-0 items-center gap-1 rounded-md bg-primary px-2 text-[9px] font-medium text-primary-foreground"
                              >
                                <CheckCircle2 className="size-3" />
                                {issue.quickFix.label}
                              </button>
                            ) : issue.rewriteKind ? (
                              <RewriteButton
                                issue={issue}
                                onOpenQuickConfig={() => setQuickConfigOpen(true)}
                              />
                            ) : null}
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>
                  )}
                </div>
              )}

              {/* 正向/中性提示 + 全绿态横幅：随问题区一起展开（无问题时单独一条摘要即可展开看） */}
              {report && (positiveNotes.length > 0 || actionableIssues.length === 0) && (
                <div className={cn(actionableIssues.length > 0 && issuesExpanded && "border-t border-border/60 pt-2")}>
                  {actionableIssues.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setIssuesExpanded((v) => !v)}
                      aria-expanded={issuesExpanded}
                      className="flex w-full items-center gap-1.5 text-xs font-medium text-success transition-colors hover:opacity-80"
                    >
                      <CheckCircle2 className="size-3.5" />
                      体检全绿，可以送去首筛了
                      {issuesExpanded ? (
                        <ChevronUp className="ml-auto size-3.5" />
                      ) : (
                        <ChevronDown className="ml-auto size-3.5" />
                      )}
                    </button>
                  )}
                  {issuesExpanded && positiveNotes.length > 0 && (
                    <div className="animate-enter-fade mt-1 space-y-1">
                      {positiveNotes.map((n) => (
                        <p
                          key={n.id}
                          className="flex items-start gap-1.5 text-xs text-muted-foreground"
                        >
                          <Info className="mt-0.5 size-3.5 shrink-0 text-primary/50" />
                          <span className="leading-relaxed">{n.message}</span>
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* AI 首筛卡（高阶诉求）：默认收成一行召唤条，点击展开完整卡。
                  发光仅当「可首筛且未首筛」时点亮，完成/运行/未就绪即熄灭（动效即状态信号） */}
              <div
                className={cn(
                  "animate-enter-fade-up rounded-xl border border-primary/30 bg-primary/[0.04]",
                  aiExpanded ? "p-2.5" : "px-2.5 py-1.5",
                  !doneReport && gate.ready && !running && "animate-card-glow"
                )}
                style={{ animationDelay: "120ms" }}
              >
                {/* 折叠态：一行召唤条 */}
                <button
                  type="button"
                  onClick={() => setAiExpanded((v) => !v)}
                  aria-expanded={aiExpanded}
                  className="flex w-full items-center gap-1.5 text-left"
                >
                  <Sparkles
                    className={cn(
                      "size-3.5 text-primary",
                      allGreen && !running && "animate-sparkle-breathe"
                    )}
                  />
                  <span className="text-xs font-medium">5 种招聘视角首筛</span>
                  {!aiExpanded && !doneReport && (
                    <span className="text-[11px] text-muted-foreground">· 一键初筛</span>
                  )}
                  {!aiExpanded && doneReport && (
                    <span className="text-[11px] font-medium text-success">
                      {screeningPassCount}/{AGENTS.length} 通过
                    </span>
                  )}
                  <span className="flex-1" />
                  <AgentAvatarGroup active={busy} size={16} />
                  {aiExpanded ? (
                    <ChevronUp className="size-3.5 shrink-0 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
                  )}
                </button>

                {/* 展开态：CTA + 元信息 */}
                {aiExpanded && (
                  <div className="animate-enter-fade mt-2">
                    {doneReport ? (
                      <button
                        type="button"
                        onClick={() => setScreeningOpen(true)}
                        title="打开本轮首筛报告"
                        className="flex w-full items-center justify-center gap-2 rounded-md bg-success/15 px-3 py-2 text-xs font-medium text-success ring-1 ring-success/30 transition-colors hover:bg-success/25"
                      >
                        <CheckCircle2 className="size-3.5" />
                        {screeningPassCount}/{AGENTS.length} 通过 · 查看报告
                      </button>
                    ) : (
                      <Button
                        size="sm"
                        className="w-full"
                        onClick={handleScreen}
                        disabled={!gate.ready || running}
                        title={gate.ready ? undefined : gate.reason}
                      >
                        <Sparkles className="size-3.5" />
                        {running
                          ? "5 种招聘视角正在初筛…"
                          : byokActive
                            ? "开始真实首筛"
                            : "查看首筛效果预览"}
                      </Button>
                    )}
                    {!gate.ready && (
                      <p className="mt-1 text-[11px] text-warning">{gate.reason}</p>
                    )}
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[11px] text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Lock className="size-3 shrink-0" />
                        {byokActive
                          ? `真实模型（${useSettings.getState().model}）· 发送前自动脱敏`
                          : "未配置 API · 仅效果预览，数据不出本地"}
                      </span>
                      {!byokActive && (
                        <button
                          type="button"
                          onClick={() => setQuickConfigOpen(true)}
                          className="inline-flex items-center gap-0.5 font-medium text-primary hover:underline"
                        >
                          <KeyRound className="size-3" /> 快捷配置
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setAiCoachOpen(true)}
                disabled={!report}
                className="animate-enter-fade-up flex w-full items-center gap-2 rounded-xl border border-primary/25 bg-primary/[0.04] px-2.5 py-2 text-left transition-colors hover:bg-primary/[0.08] disabled:opacity-50"
                style={{ animationDelay: "140ms" }}
              >
                <Sparkles className="size-3.5 text-primary" />
                <span className="text-xs font-medium">AI 深度陪练</span>
                <span className="text-[11px] text-muted-foreground">· 深度体检 / 多轮改写 / JD 语义</span>
                <span className="flex-1" />
                <ChevronDown className="size-3.5 -rotate-90 text-muted-foreground" />
              </button>

              {/* JD 关键词匹配：本地确定性分析；默认收成一行，展开后粘贴 JD */}
              <div
                className={cn(
                  "animate-enter-fade-up rounded-xl border border-border/80 bg-muted/30",
                  jdExpanded ? "p-2.5" : "px-2.5 py-1.5"
                )}
                style={{ animationDelay: "160ms" }}
              >
                <button
                  type="button"
                  onClick={() => setJdExpanded((v) => !v)}
                  aria-expanded={jdExpanded}
                  className="flex w-full items-center gap-1.5 text-left"
                >
                  <Crosshair className="size-3.5 text-primary" />
                  <span className="text-xs font-medium">按 JD 匹配</span>
                  {!jdExpanded && (
                    <span className="text-[11px] text-muted-foreground">
                      {jdResult ? `· 匹配度 ${jdResult.score}%` : "· 粘贴岗位 JD 看关键词覆盖"}
                    </span>
                  )}
                  <span className="flex-1" />
                  {jdExpanded ? (
                    <ChevronUp className="size-3.5 shrink-0 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
                  )}
                </button>

                {jdExpanded && (
                  <div className="animate-enter-fade mt-2 space-y-2">
                    <textarea
                      value={jdText}
                      onChange={(e) => setJdText(e.target.value)}
                      placeholder="粘贴岗位 JD（岗位职责 + 任职要求），分析简历的关键词覆盖度。纯本地分析，不上传。"
                      rows={4}
                      className="w-full resize-y rounded-md border border-input bg-background px-2 py-1.5 text-xs leading-relaxed placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                    {jdError && (
                      <p className="flex items-start gap-1 text-[11px] text-warning">
                        <AlertTriangle className="mt-0.5 size-3 shrink-0" />
                        {jdError}
                      </p>
                    )}
                    <Button
                      size="sm"
                      variant="secondary"
                      className="w-full"
                      onClick={runJdMatch}
                    >
                      <Crosshair className="size-3.5" />
                      分析匹配度
                    </Button>

                    {jdResult && (
                      <div className="animate-enter-fade space-y-2 border-t border-border/60 pt-2">
                        {/* 匹配度大数字，复用体检分数色阶 */}
                        <div className="flex items-center gap-3">
                          <ScoreRing
                            score={jdResult.score}
                            size={56}
                            label={null}
                            numberClassName="text-base"
                          />
                          <div className="min-w-0 flex-1 text-[11px] leading-relaxed text-muted-foreground">
                            <p>
                              覆盖{" "}
                              <span className="font-semibold text-foreground">
                                {jdResult.matched.length}/{jdResult.jdKeywords.length}
                              </span>{" "}
                              个 JD 关键词
                            </p>
                            <p className="mt-0.5">
                              {jdResult.score >= 70
                                ? "覆盖不错，投递有底气"
                                : jdResult.score >= 40
                                  ? "还有缺口，把缺失关键词自然补进经历"
                                  : "覆盖偏低，核对岗位方向或补充相关经历"}
                            </p>
                          </div>
                        </div>

                        {jdResult.matched.length > 0 && (
                          <div>
                            <p className="mb-1 text-[11px] font-medium text-success">
                              已覆盖 {jdResult.matched.length}
                            </p>
                            <div className="flex flex-wrap gap-1">
                              {jdResult.matched.map((kw) => (
                                <span
                                  key={`m-${kw}`}
                                  className="rounded-full bg-success/10 px-2 py-0.5 text-[11px] text-success ring-1 ring-success/25"
                                >
                                  {kw}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {jdResult.missing.length > 0 && (
                          <div>
                            <div className="mb-1 flex items-center gap-1.5">
                              <p className="text-[11px] font-medium text-warning">
                                缺失 {jdResult.missing.length}（建议补充）
                              </p>
                              <button
                                type="button"
                                onClick={copyMissing}
                                title="复制全部缺失关键词"
                                className="flex items-center gap-0.5 rounded px-1 py-0.5 text-[10px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                              >
                                <Copy className="size-3" />
                                复制
                              </button>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {jdResult.missing.map((kw) => (
                                <span
                                  key={`x-${kw}`}
                                  className="rounded-full bg-warning/10 px-2 py-0.5 text-[11px] text-warning ring-1 ring-warning/25"
                                >
                                  {kw}
                                </span>
                              ))}
                            </div>
                            <p className="mt-1.5 text-[10px] leading-relaxed text-muted-foreground">
                              只补真实会用的：把关键词写进对应经历的具体动作里，别堆砌。
                            </p>
                          </div>
                        )}

                        {jdResult.requirements.length > 0 && (
                          <div className="space-y-1.5 border-t border-border/60 pt-2">
                            <p className="text-[11px] font-medium">逐条要求与本地证据</p>
                            {jdResult.requirements.slice(0, 8).map((requirement, index) => (
                              <div key={`${requirement.text}-${index}`} className="rounded-md border border-border/70 bg-background/70 p-2">
                                <div className="flex items-start gap-1.5">
                                  {requirement.coverage >= 60 ? (
                                    <CheckCircle2 className="mt-0.5 size-3 shrink-0 text-success" />
                                  ) : (
                                    <AlertTriangle className="mt-0.5 size-3 shrink-0 text-warning" />
                                  )}
                                  <p className="min-w-0 flex-1 text-[11px] leading-relaxed">{requirement.text}</p>
                                  <span className="shrink-0 rounded bg-muted px-1 py-0.5 text-[9px] text-muted-foreground">
                                    {requirement.level === "must" ? "必须" : requirement.level === "preferred" ? "加分" : requirement.level === "responsibility" ? "职责" : "其他"}
                                  </span>
                                </div>
                                <p className="mt-1 text-[10px] text-muted-foreground">
                                  覆盖 {requirement.coverage}%
                                  {requirement.evidence ? ` · 证据：${requirement.evidence}` : " · 未找到可核对证据"}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* F1-1 首筛软门槛：建议先修，允许强行继续，不硬拦截 */}
      <Dialog open={gateOpen} onOpenChange={setGateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>先修几处，再去首筛？</DialogTitle>
            <DialogDescription>
              建议先修复
              {gateIssues.length > 0 ? ` ${gateIssues.length} 处问题` : "以下问题"}
              再首筛
              {belowGate && report
                ? `——当前总分 ${report.total}，低于建议线 ${SCREENING_GATE_MIN_TOTAL}`
                : ""}
              。先补足证据，评估结果会更有参考价值。
            </DialogDescription>
          </DialogHeader>
          {gateIssues.length > 0 && (
            <div className="max-h-48 space-y-1 overflow-y-auto pr-1">
              {gateIssues.map((issue) => (
                <button
                  key={issue.id}
                  type="button"
                  onClick={() => {
                    setGateOpen(false);
                    locateIssue(issue);
                  }}
                  title="点击定位到对应段落"
                  className="flex w-full items-start gap-1.5 rounded-md bg-muted/60 px-2 py-1.5 text-left text-xs hover:bg-muted"
                >
                  <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1 leading-relaxed text-foreground/90">
                    {issue.message}
                  </span>
                  {typeof issue.penalty === "number" && issue.penalty > 0 && (
                    <span className="shrink-0 tabular-nums text-[10px] text-muted-foreground">
                      -{issue.penalty} 分
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setGateOpen(false);
                launchScreening();
              }}
            >
              仍要首筛
            </Button>
            <Button onClick={() => setGateOpen(false)}>回去修</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ScreeningDialog
        resume={resume}
        open={screeningOpen}
        onOpenChange={setScreeningOpen}
        onSendToCoach={(prompt) => {
          setCoachInitialPrompt(prompt);
          setAiCoachOpen(true);
        }}
      />
      {report && (
        <AiCoachDialog
          key={resume.id}
          resume={resume}
          report={report}
          jdText={jdText}
          jdBaseline={jdResult}
          open={aiCoachOpen}
          onOpenChange={setAiCoachOpen}
          initialPrompt={coachInitialPrompt}
          onInitialPromptConsumed={() => setCoachInitialPrompt(null)}
        />
      )}
      <QuickAiConfigDialog
        open={quickConfigOpen}
        onOpenChange={setQuickConfigOpen}
      />
    </div>
  );
}
