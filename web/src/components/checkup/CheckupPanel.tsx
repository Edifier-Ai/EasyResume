"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  Share2,
  TrendingUp,
  ChartSpline,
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
import { useGlobalAiConfig } from "@/components/settings/GlobalAiConfigProvider";
import { useEditor } from "@/lib/store";
import { useSettings } from "@/lib/settings";
import {
  AI_COACH_BRAND_NAME,
  PREVIEW_MODE_LABEL,
  SCREENING_FEATURE_NAME,
} from "@/lib/copy";
import {
  runCheckup,
  DIMENSION_LABELS,
  SCREENING_GATE_MIN_TOTAL,
  isPositiveNote,
  formatIssuePenaltyLabel,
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
import { getCheckupTrend, saveCheckupSnapshot } from "@/lib/db";
import { hashResumeContent } from "@/lib/schema";
import { htmlToText } from "@/lib/richtext";
import { useReviewSuggestions } from "@/lib/reviewSuggestions";
import { trackWorkspaceEvent } from "@/lib/workspaceEvents";
import { cn } from "@/lib/utils";
import {
  AgentAvatarGroup,
  ScoreRing,
} from "@/components/shared/Animated";
import type {
  CheckupDimensionId,
  CheckupIssue,
  CheckupReport,
  CheckupTrendPoint,
  Resume,
} from "@/lib/types";
import { AnalysisProfileCard } from "./AnalysisProfileCard";
import type { CoachTabId } from "./AiCoachDialog";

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

const ShareDialog = dynamic(
  () =>
    import("@/components/screening/ShareDialog").then((m) => m.ShareDialog),
  { ssr: false }
);

function IssueIcon({ severity }: { severity: CheckupIssue["severity"] }) {
  if (severity === "error")
    return <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-destructive" />;
  if (severity === "warn")
    return <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" />;
  return <Info className="mt-0.5 size-3.5 shrink-0 text-primary/70" />;
}

function issueRank(issue: CheckupIssue): number {
  const severity = issue.severity === "error" ? 300 : issue.severity === "warn" ? 200 : 100;
  return severity + (issue.penalty ?? 0);
}

/** 轻量体检分数变化趋势折线（最多 30 点，数据来自 getCheckupTrend） */
function ScoreTrendBar({
  points,
  currentScore,
  currentAts,
}: {
  points: CheckupTrendPoint[];
  currentScore: number;
  currentAts: number;
}) {
  const series = useMemo(
    () => (points.length > 0 ? points : [{ timestamp: 0, score: currentScore, atsScore: currentAts }]),
    [points, currentScore, currentAts]
  );
  const first = series[0];
  const last = series[series.length - 1];
  const diff = last.score - first.score;

  const polyline = useMemo(() => {
    if (series.length < 2) return null;
    const width = 120;
    const height = 24;
    const min = Math.max(0, Math.min(...series.map((p) => p.score)) - 8);
    const max = Math.min(100, Math.max(...series.map((p) => p.score)) + 8);
    const span = Math.max(10, max - min);
    return series
      .map((p, idx) => {
        const x = (idx / (series.length - 1)) * width;
        const y = height - ((p.score - min) / span) * (height - 4) - 2;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }, [series]);

  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/25 px-2.5 py-2">
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-xs font-medium text-foreground">
          <TrendingUp className="size-3.5 shrink-0 text-primary" />
          {series.length >= 2 ? (
            <span>
              近 {series.length} 次趋势：{first.score} → {last.score}
              {diff !== 0 && (
                <span
                  className={cn(
                    "ml-1 tabular-nums",
                    diff > 0 ? "text-success" : "text-destructive"
                  )}
                >
                  ({diff > 0 ? `+${diff}` : diff})
                </span>
              )}
            </span>
          ) : (
            <span>综合分 {currentScore} · ATS {currentAts} 分</span>
          )}
        </p>
        {series.length >= 2 && (
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            当前 ATS 兼容 {currentAts} 分
          </p>
        )}
      </div>
      {polyline && (
        <svg
          aria-hidden="true"
          viewBox="0 0 120 24"
          className="h-6 w-24 shrink-0 overflow-visible"
        >
          <polyline
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polyline}
          />
        </svg>
      )}
    </div>
  );
}

const SNAPSHOT_IDLE_MS = 4000;
const MILESTONE_GOOD = 60;
const MILESTONE_GREAT = 80;

export function CheckupPanel() {
  const resume = useEditor((s) => s.resume);
  const setLayout = useEditor((s) => s.setLayout);
  const jdText = useEditor((s) => s.activeJdText);
  const setActiveJdText = useEditor((s) => s.setActiveJdText);
  const collapsed = useSettings((s) => s.checkupCollapsed);
  const setCollapsed = useSettings((s) => s.setCheckupCollapsed);
  const byokEnabled = useSettings((s) => s.byokEnabled);
  const apiKey = useSettings((s) => s.apiKey);
  const model = useSettings((s) => s.model);
  const startScreening = useScreening((s) => s.startScreening);
  const screeningStatus = useScreening((s) => s.status);
  const screeningReport = useScreening((s) => s.report);
  const replaceReviewSource = useReviewSuggestions((s) => s.replaceSource);
  const { openAiConfig } = useGlobalAiConfig();

  const [report, setReport] = useState<CheckupReport | null>(null);
  const [computedFor, setComputedFor] = useState<Resume | null>(null);
  const [trendPoints, setTrendPoints] = useState<CheckupTrendPoint[]>([]);
  const [screeningOpen, setScreeningOpen] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const [checkupShareOpen, setCheckupShareOpen] = useState(false);
  const [aiCoachOpen, setAiCoachOpen] = useState(false);
  const [coachInitialTab, setCoachInitialTab] = useState<CoachTabId | undefined>(undefined);
  const [coachInitialPrompt, setCoachInitialPrompt] = useState<string | null>(null);
  const [delta, setDelta] = useState<number | null>(null);
  const [focusedDimension, setFocusedDimension] =
    useState<CheckupDimensionId | null>(null);
  const [profileExpanded, setProfileExpanded] = useState(false);
  const [showAllIssues, setShowAllIssues] = useState(false);
  const [aiExpanded, setAiExpanded] = useState(false);
  const [jdExpanded, setJdExpanded] = useState(false);
  const [jdResult, setJdResult] = useState<JdMatchResult | null>(null);
  const [jdError, setJdError] = useState<string | null>(null);

  const prevReportRef = useRef<CheckupReport | null>(null);
  const lastResumeIdRef = useRef<string | null>(null);
  const viewedResumeRef = useRef<string | null>(null);
  const deltaTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapMetaRef = useRef<{
    total: number;
    issueCount: number;
    contentHash: string;
  } | null>(null);
  const snapLastWriteRef = useRef(0);
  const snapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resumeId = resume?.id ?? null;

  // 切换简历时加载对应的体检分数变化趋势
  useEffect(() => {
    if (!resumeId) return;
    let alive = true;
    getCheckupTrend(resumeId)
      .then((points) => {
        if (alive) setTrendPoints(points);
      })
      .catch(() => {
        if (alive) setTrendPoints([]);
      });
    return () => {
      alive = false;
    };
  }, [resumeId]);

  // 共享 JD 文本或简历更新时自动防抖重算本地匹配度
  useEffect(() => {
    if (!resume) return;
    const trimmed = jdText.trim();
    if (trimmed.replace(/\s+/g, "").length < 30) {
      const timer = window.setTimeout(() => {
        setJdResult(null);
      }, 0);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => {
      const updated = analyzeJdMatch(trimmed, resume);
      if (updated && updated.jdKeywords.length > 0) {
        setJdResult(updated);
        setJdError(null);
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [resume, jdText]);

  // 面板展开并产出首份体检报告时上报一次匿名查看计数
  useEffect(() => {
    if (!resumeId || !report || collapsed) return;
    if (viewedResumeRef.current === resumeId) return;
    viewedResumeRef.current = resumeId;
    void trackWorkspaceEvent("checkup_viewed");
  }, [collapsed, report, resumeId]);

  const writeSnapshot = useCallback((target: Resume, rep: CheckupReport) => {
    const contentHash = hashResumeContent(target);
    const dims: Record<string, number> = {};
    let issueCount = 0;
    for (const d of rep.dimensions) {
      dims[d.dimension] = d.score;
      issueCount += d.issues.filter((i) => !isPositiveNote(i)).length;
    }
    snapMetaRef.current = { total: rep.total, issueCount, contentHash };
    snapLastWriteRef.current = Date.now();
    saveCheckupSnapshot(target.id, {
      total: rep.total,
      dims,
      issueCount,
      computedAt: Date.now(),
      contentHash,
      methodologyVersion: rep.methodologyVersion,
    })
      .then(() => getCheckupTrend(target.id))
      .then((points) => setTrendPoints(points))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!resume) return;
    const timer = setTimeout(() => {
      if (typeof window === "undefined") return;
      if (lastResumeIdRef.current !== resume.id) {
        lastResumeIdRef.current = resume.id;
        prevReportRef.current = null;
        setFocusedDimension(null);
        setShowAllIssues(false);
        snapMetaRef.current = null;
        snapLastWriteRef.current = 0;
      }
      const next = runCheckup(resume);
      setReport(next);
      setComputedFor(resume);

      const prev = prevReportRef.current;
      const comparable =
        prev && prev.methodologyVersion === next.methodologyVersion;
      if (comparable && next.total > prev.total) {
        setDelta(next.total - prev.total);
        if (deltaTimerRef.current) clearTimeout(deltaTimerRef.current);
        deltaTimerRef.current = setTimeout(() => setDelta(null), 2500);
        if (prev.total < MILESTONE_GOOD && next.total >= MILESTONE_GOOD) {
          toast.success("体检分达到 60 分，基础结构已站稳");
        }
        if (prev.total < MILESTONE_GREAT && next.total >= MILESTONE_GREAT) {
          toast.success("体检分达到 80 分，可以进入 5 种招聘视角首筛");
        }
      } else if (prev && !comparable) {
        setDelta(null);
        if (deltaTimerRef.current) clearTimeout(deltaTimerRef.current);
      }
      prevReportRef.current = next;

      const contentHash = hashResumeContent(resume);
      const issueCount = next.dimensions.reduce(
        (acc, d) => acc + d.issues.filter((i) => !isPositiveNote(i)).length,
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

  // 体检问题同步标到编辑区对应原文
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

  const reviewing = resume !== computedFor;
  const gate = isResumeReadyForScreening(resume);
  const running = screeningStatus === "running";
  const busy = reviewing || running;
  const byokActive = byokEnabled && apiKey.trim().length > 0;

  const doneReport =
    screeningStatus === "done" &&
    screeningReport &&
    !isReportStale(screeningReport, resume)
      ? screeningReport
      : null;
  const doneIsPreview = Boolean(doneReport?.isDemo);
  const screeningPassCount = doneReport
    ? doneReport.results.filter((r) => r.passed).length
    : 0;

  const allIssues = report ? report.dimensions.flatMap((d) => d.issues) : [];
  const positiveNotes = allIssues.filter(isPositiveNote);
  const actionableIssues = allIssues
    .filter((i) => !isPositiveNote(i))
    .sort((a, b) => issueRank(b) - issueRank(a));
  const filteredActionable = focusedDimension
    ? actionableIssues.filter((issue) => issue.dimension === focusedDimension)
    : actionableIssues;
  const displayedIssues = showAllIssues
    ? filteredActionable
    : filteredActionable.slice(0, 3);
  const hiddenIssueCount = Math.max(0, filteredActionable.length - displayedIssues.length);
  const errorIssues = actionableIssues.filter((i) => i.severity === "error");
  const allGreen = Boolean(report) && actionableIssues.length === 0;
  const atsScore =
    report?.dimensions.find((d) => d.dimension === "ats")?.score ?? 100;

  const gateIssues: CheckupIssue[] =
    errorIssues.length > 0
      ? errorIssues
      : actionableIssues.filter((i) => i.severity === "warn").slice(0, 3);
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
          ? `「${sec?.title ?? "该模块"}」当前隐藏，已定位到编辑区`
          : "该条目当前隐藏，已定位到编辑区"
      );
    }
    locateResumeTarget(issue.targetSectionId, issue.targetItemId);
  };

  const launchScreening = () => {
    setScreeningOpen(true);
    void startScreening(resume);
  };

  const runJdMatch = () => {
    const trimmed = jdText.trim();
    if (!trimmed) {
      setJdError("请先粘贴岗位 JD 再分析");
      setJdResult(null);
      return;
    }
    if (trimmed.replace(/\s+/g, "").length < 30) {
      setJdError("JD 少于 30 字，请补充完整职责与任职要求");
      setJdResult(null);
      return;
    }
    const result = analyzeJdMatch(trimmed, resume);
    if (!result || result.jdKeywords.length === 0) {
      setJdError("未提取到有效关键词，请粘贴包含岗位职责或技能要求的 JD");
      setJdResult(null);
      return;
    }
    setJdError(
      result.jdKeywords.length < 3
        ? "提取到的关键词较少，建议粘贴完整 JD 以获得更准确参考"
        : null
    );
    setJdResult(result);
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
      {/* 顶栏（仅保留一处状态标注，消除重复徽标） */}
      <button
        type="button"
        onClick={() => setCollapsed(!collapsed)}
        className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left"
      >
        <ShieldCheck className="size-4 text-primary" />
        <span className="text-sm font-semibold">简历体检</span>
        <span className="text-[11px] text-muted-foreground">
          {reviewing ? "复核中…" : "本地实时"}
        </span>
        <span className="flex-1" />
        {report && (
          <>
            <AnimatePresence>
              {delta !== null && (
                <motion.span
                  key={`delta-${report.computedAt}`}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="text-xs font-semibold tabular-nums"
                  style={{ color: "var(--score-text-high)" }}
                >
                  +{delta} ↑
                </motion.span>
              )}
            </AnimatePresence>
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

      {!collapsed && (
        <div className="animate-enter-fade">
          <div className="space-y-2.5 border-t border-border/60 px-3 py-2.5">
            {/* 1. 分数趋势条 + 分享本地体检分卡（无密钥直接可用） */}
            {report && (
              <div className="space-y-2">
                <ScoreTrendBar
                  points={trendPoints}
                  currentScore={report.total}
                  currentAts={atsScore}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setProfileExpanded((v) => !v)}
                    aria-expanded={profileExpanded}
                    className="inline-flex min-h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-border/80 bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                  >
                    <ChartSpline className="size-3.5 text-primary" />
                    {profileExpanded ? "收起七维雷达图" : "展开七维雷达图与明细"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCheckupShareOpen(true)}
                    className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-lg border border-border/80 bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                  >
                    <Share2 className="size-3.5 text-primary" />
                    分享体检分卡
                  </button>
                </div>
              </div>
            )}

            {/* 2. 默认精简呈现：前 3 条最关键建议（不重复渲染第二套问题清单） */}
            {report && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold">
                    {focusedDimension
                      ? `${DIMENSION_LABELS[focusedDimension]}建议（${filteredActionable.length}）`
                      : filteredActionable.length > 0
                        ? `优先处理（共 ${filteredActionable.length} 项）`
                        : "体检状态"}
                  </p>
                  {focusedDimension && (
                    <button
                      type="button"
                      onClick={() => setFocusedDimension(null)}
                      className="text-[11px] font-medium text-primary hover:underline"
                    >
                      查看全部维度
                    </button>
                  )}
                </div>

                {displayedIssues.length > 0 ? (
                  <div className="space-y-1.5">
                    {displayedIssues.map((issue) => {
                      const penaltyLabel = formatIssuePenaltyLabel(issue);
                      return (
                        <div
                          key={issue.id}
                          className="rounded-lg border border-border/75 bg-background/80 p-2"
                        >
                          <div className="flex items-start gap-2">
                            <button
                              type="button"
                              onClick={() => locateIssue(issue)}
                              title="定位到对应模块与条目"
                              className="flex min-w-0 flex-1 items-start gap-1.5 text-left"
                            >
                              <IssueIcon severity={issue.severity} />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <Badge variant="outline" className="h-5 px-1.5 text-[11px]">
                                    {DIMENSION_LABELS[issue.dimension]}
                                  </Badge>
                                  {penaltyLabel && (
                                    <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
                                      {penaltyLabel}
                                    </span>
                                  )}
                                </div>
                                <p className="mt-1 text-xs leading-relaxed text-foreground/90">
                                  {issue.message}
                                </p>
                              </div>
                            </button>
                            <div className="flex shrink-0 flex-col items-end gap-1">
                              {issue.quickFix ? (
                                <button
                                  type="button"
                                  onClick={() => applyQuickFix(issue)}
                                  className="inline-flex min-h-7 items-center gap-1 rounded-md bg-primary px-2 text-[11px] font-medium text-primary-foreground transition-opacity hover:opacity-90"
                                >
                                  <CheckCircle2 className="size-3" />
                                  {issue.quickFix.label}
                                </button>
                              ) : issue.rewriteKind ? (
                                <RewriteButton issue={issue} />
                              ) : issue.targetSectionId ? (
                                <button
                                  type="button"
                                  onClick={() => locateIssue(issue)}
                                  className="inline-flex min-h-7 items-center gap-1 rounded-md border border-border bg-background px-2 text-[11px] font-medium transition-colors hover:bg-muted"
                                >
                                  <MapPin className="size-3 text-primary" />
                                  定位
                                </button>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {(hiddenIssueCount > 0 || (showAllIssues && filteredActionable.length > 3)) && (
                      <button
                        type="button"
                        onClick={() => setShowAllIssues((v) => !v)}
                        className="flex w-full items-center justify-center gap-1 rounded-md py-1 text-xs font-medium text-primary hover:bg-primary/5"
                      >
                        {showAllIssues ? (
                          <>
                            收起其余建议 <ChevronUp className="size-3.5" />
                          </>
                        ) : (
                          <>
                            展开其余 {hiddenIssueCount} 项建议 <ChevronDown className="size-3.5" />
                          </>
                        )}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1.5 rounded-lg bg-success/10 px-2.5 py-2 text-xs text-success">
                    <p className="flex items-center gap-1.5 font-medium">
                      <CheckCircle2 className="size-3.5 shrink-0" />
                      当前范围体检全部通过，可以进入 5 种招聘视角首筛
                    </p>
                    {positiveNotes.length > 0 && (
                      <p className="text-[11px] text-muted-foreground">
                        {positiveNotes[0].message}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* 3. 七维分析画像（默认折叠，点击展开） */}
            {report && profileExpanded && (
              <div className="animate-enter-fade">
                <AnalysisProfileCard
                  report={report}
                  focusedDimension={focusedDimension}
                  onFocusDimension={(dimension) => {
                    setFocusedDimension(dimension);
                    if (dimension) setShowAllIssues(true);
                  }}
                  onLocateIssue={locateIssue}
                  onApplyQuickFix={applyQuickFix}
                />
              </div>
            )}

            {/* 4. 5 种招聘视角首筛 */}
            <div
              className={cn(
                "rounded-xl border border-primary/30 bg-primary/[0.04]",
                aiExpanded ? "p-2.5" : "px-2.5 py-2",
                !doneReport && gate.ready && !running && "animate-card-glow"
              )}
            >
              <button
                type="button"
                onClick={() => setAiExpanded((v) => !v)}
                aria-expanded={aiExpanded}
                className="flex w-full items-center gap-1.5 text-left"
              >
                <Sparkles
                  className={cn(
                    "size-3.5 shrink-0 text-primary",
                    allGreen && !running && "animate-sparkle-breathe"
                  )}
                />
                <span className="text-xs font-medium">{SCREENING_FEATURE_NAME}</span>
                {!aiExpanded && doneReport && (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 text-[11px] font-medium",
                      doneIsPreview ? "text-warning" : "text-success"
                    )}
                  >
                    {doneIsPreview
                      ? `· 示例 ${screeningPassCount}/${AGENTS.length} 通过`
                      : `· ${screeningPassCount}/${AGENTS.length} 通过`}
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

              {aiExpanded && (
                <div className="animate-enter-fade mt-2">
                  {doneReport ? (
                    <button
                      type="button"
                      onClick={() => setScreeningOpen(true)}
                      title={doneIsPreview ? "查看首筛效果预览报告" : "打开本轮首筛报告"}
                      className={cn(
                        "flex w-full items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-medium ring-1 transition-colors",
                        doneIsPreview
                          ? "bg-warning/15 text-warning ring-warning/40 hover:bg-warning/20"
                          : "bg-success/15 text-success ring-success/30 hover:bg-success/25"
                      )}
                    >
                      {doneIsPreview ? (
                        <>
                          <Badge
                            variant="outline"
                            className="border-warning/50 bg-background/80 px-1.5 text-[11px] text-warning"
                          >
                            示例
                          </Badge>
                          <span>
                            {" · "}
                            {screeningPassCount}/{AGENTS.length} 通过 · 查看预览报告
                          </span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="size-3.5" />
                          <span>
                            {screeningPassCount}/{AGENTS.length} 通过 · 查看报告
                          </span>
                        </>
                      )}
                    </button>
                  ) : (
                    <Button
                      size="sm"
                      className="w-full text-xs"
                      onClick={handleScreen}
                      disabled={!gate.ready || running}
                      title={gate.ready ? undefined : gate.reason}
                    >
                      <Sparkles className="size-3.5" />
                      {running
                        ? byokActive
                          ? "5 种招聘视角正在并发首筛…"
                          : "正在加载效果预览…"
                        : byokActive
                          ? "开始 5 种招聘视角首筛"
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
                        ? `真实模型（${model}）· 发送前自动脱敏`
                        : `${PREVIEW_MODE_LABEL} · 数据不离开本机`}
                    </span>
                    {!byokActive && (
                      <button
                        type="button"
                        onClick={() =>
                          openAiConfig({
                            reason: "配置个人 API 密钥后可开启 5 种招聘视角真实首筛",
                            returnLabel: "返回继续编辑",
                          })
                        }
                        className="inline-flex items-center gap-0.5 font-medium text-primary hover:underline"
                      >
                        <KeyRound className="size-3" /> 配置密钥
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 5. AI 简历陪练 */}
            <button
              type="button"
              onClick={() => {
                setCoachInitialTab("checkup");
                setAiCoachOpen(true);
              }}
              disabled={!report}
              className="flex w-full items-center gap-2 rounded-xl border border-primary/25 bg-primary/[0.04] px-2.5 py-2 text-left transition-colors hover:bg-primary/[0.08] disabled:opacity-50"
            >
              <Sparkles className="size-3.5 shrink-0 text-primary" />
              <span className="text-xs font-medium">{AI_COACH_BRAND_NAME}</span>
              <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">
                · 深度体检 / 对话改写 / JD / 文案 / 翻译
              </span>
              <ChevronDown className="size-3.5 shrink-0 -rotate-90 text-muted-foreground" />
            </button>

            {/* 6. 按 JD 匹配（与 AI 简历陪练共享同一份持久化 JD） */}
            <div
              className={cn(
                "rounded-xl border border-border/80 bg-muted/30",
                jdExpanded ? "p-2.5" : "px-2.5 py-2"
              )}
            >
              <button
                type="button"
                onClick={() => setJdExpanded((v) => !v)}
                aria-expanded={jdExpanded}
                className="flex w-full items-center gap-1.5 text-left"
              >
                <Crosshair className="size-3.5 shrink-0 text-primary" />
                <span className="text-xs font-medium">按 JD 匹配</span>
                {!jdExpanded && (
                  <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">
                    {jdResult
                      ? `· 覆盖度 ${jdResult.score}%`
                      : "· 粘贴岗位 JD 看关键词覆盖"}
                  </span>
                )}
                {jdExpanded && <span className="flex-1" />}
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
                    onChange={(e) => setActiveJdText(e.target.value)}
                    placeholder="粘贴岗位职责与任职要求，纯本地分析关键词覆盖度并自动保存。"
                    rows={4}
                    className="w-full resize-y rounded-md border border-input bg-background px-2.5 py-2 text-xs leading-relaxed placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
                    className="w-full text-xs"
                    onClick={runJdMatch}
                  >
                    <Crosshair className="size-3.5" />
                    分析匹配度
                  </Button>

                  {jdResult && (
                    <div className="animate-enter-fade space-y-2.5 border-t border-border/60 pt-2">
                      <div className="flex items-center gap-3">
                        <ScoreRing
                          score={jdResult.score}
                          size={54}
                          label={null}
                          numberClassName="text-base"
                        />
                        <div className="min-w-0 flex-1 text-xs leading-relaxed text-muted-foreground">
                          <p>
                            覆盖{" "}
                            <span className="font-semibold text-foreground">
                              {jdResult.matched.length}/{jdResult.jdKeywords.length}
                            </span>{" "}
                            个 JD 关键词
                          </p>
                          <p className="mt-0.5 text-[11px]">
                            {jdResult.score >= 70
                              ? "核心关键词覆盖较好"
                              : jdResult.score >= 40
                                ? "仍有缺口，可将真实具备的技能补充进经历"
                                : "覆盖偏低，建议核对岗位方向或补充匹配经历"}
                          </p>
                        </div>
                      </div>

                      {jdResult.matchedDetails.length > 0 && (
                        <div>
                          <p className="mb-1.5 text-[11px] font-medium text-success">
                            已覆盖 {jdResult.matchedDetails.length}（含来源模块）
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {jdResult.matchedDetails.map((detail) => (
                              <button
                                key={`m-${detail.keyword}`}
                                type="button"
                                onClick={() =>
                                  detail.sectionId &&
                                  locateResumeTarget(detail.sectionId, detail.itemId)
                                }
                                title={`${detail.sourceLabel}（点击定位）`}
                                className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-[11px] text-success ring-1 ring-success/25 transition-colors hover:bg-success/15"
                              >
                                <span className="font-medium">{detail.keyword}</span>
                                <span className="text-success/80">· {detail.sourceLabel}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {jdResult.missing.length > 0 && (
                        <div>
                          <div className="mb-1.5 flex items-center gap-1.5">
                            <p className="text-[11px] font-medium text-warning">
                              缺失 {jdResult.missing.length}（按需补充）
                            </p>
                            <button
                              type="button"
                              onClick={copyMissing}
                              title="复制全部缺失关键词"
                              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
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
                          <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
                            仅补充真实掌握的技能，并将其写进对应经历的具体动作里。
                          </p>
                        </div>
                      )}

                      {jdResult.requirements.length > 0 && (
                        <div className="space-y-1.5 border-t border-border/60 pt-2">
                          <p className="text-[11px] font-medium">逐条要求与本地证据</p>
                          {jdResult.requirements.slice(0, 8).map((requirement, index) => (
                            <div
                              key={`${requirement.text}-${index}`}
                              className="rounded-md border border-border/70 bg-background/70 p-2"
                            >
                              <div className="flex items-start gap-1.5">
                                {requirement.coverage >= 60 ? (
                                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" />
                                ) : (
                                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" />
                                )}
                                <p className="min-w-0 flex-1 text-[11px] leading-relaxed">
                                  {requirement.text}
                                </p>
                                <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                                  {requirement.level === "must"
                                    ? "必须"
                                    : requirement.level === "preferred"
                                      ? "加分"
                                      : requirement.level === "responsibility"
                                        ? "职责"
                                        : "其他"}
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] text-muted-foreground">
                                覆盖 {requirement.coverage}%
                                {requirement.sourceLabel ? ` · ${requirement.sourceLabel}` : ""}
                                {requirement.evidence
                                  ? ` · 证据：${requirement.evidence}`
                                  : " · 未找到可核对证据"}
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
      )}

      {/* 首筛软门槛弹窗：无密钥预览态按钮明确叫「继续查看预览」 */}
      <Dialog open={gateOpen} onOpenChange={setGateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {byokActive ? "先修几处，再开始首筛？" : "先修几处，再查看效果预览？"}
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed">
              建议先处理
              {gateIssues.length > 0 ? ` ${gateIssues.length} 项关键问题` : "以下问题"}
              {belowGate && report
                ? `（当前总分 ${report.total}，低于建议线 ${SCREENING_GATE_MIN_TOTAL}）`
                : ""}
              ，再进入下一步。
            </DialogDescription>
          </DialogHeader>
          {gateIssues.length > 0 && (
            <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
              {gateIssues.map((issue) => {
                const penaltyLabel = formatIssuePenaltyLabel(issue);
                return (
                  <button
                    key={issue.id}
                    type="button"
                    onClick={() => {
                      setGateOpen(false);
                      locateIssue(issue);
                    }}
                    title="点击定位到对应模块"
                    className="flex w-full items-start gap-1.5 rounded-md bg-muted/60 px-2.5 py-2 text-left text-xs hover:bg-muted"
                  >
                    <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" />
                    <span className="min-w-0 flex-1 leading-relaxed text-foreground/90">
                      {issue.message}
                    </span>
                    {penaltyLabel && (
                      <span className="shrink-0 whitespace-nowrap text-[11px] tabular-nums text-muted-foreground">
                        {penaltyLabel}
                      </span>
                    )}
                  </button>
                );
              })}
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
              {byokActive ? "继续首筛" : "继续查看预览"}
            </Button>
            <Button onClick={() => setGateOpen(false)}>回去修改</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ScreeningDialog
        resume={resume}
        open={screeningOpen}
        onOpenChange={setScreeningOpen}
        onSendToCoach={(prompt) => {
          setScreeningOpen(false);
          setCoachInitialTab("chat");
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
          initialTab={coachInitialTab}
          initialPrompt={coachInitialPrompt}
          onInitialPromptConsumed={() => setCoachInitialPrompt(null)}
        />
      )}

      {report && (
        <ShareDialog
          resume={resume}
          checkupReport={report}
          initialKind="checkup"
          open={checkupShareOpen}
          onOpenChange={setCheckupShareOpen}
        />
      )}
    </div>
  );
}
