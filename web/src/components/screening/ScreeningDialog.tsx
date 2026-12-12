"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "motion/react";
import {
  Loader2,
  Crosshair,
  MapPin,
  Share2,
  XCircle,
  CheckCircle2,
  History,
  Trash2,
  RefreshCw,
  FileDown,
  PencilLine,
  KeyRound,
  TrendingUp,
  TrendingDown,
  Minus,
  Image as ImageIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { AGENTS, AGENT_DISCLAIMER } from "@/lib/agents";
import { HrAvatar } from "./HrAvatar";
import {
  useScreening,
  cancelScreening,
  isReportStale,
  computeTrend,
  type AgentSlot,
  type ScreeningTrend,
} from "@/lib/screening";
import { useEditor } from "@/lib/store";
import { listReportsForResume, deleteReport } from "@/lib/db";
import { locateResumeTarget } from "@/lib/locate";
import { htmlToText } from "@/lib/richtext";
import { useReviewSuggestions } from "@/lib/reviewSuggestions";
import { QuickAiConfigDialog } from "@/components/settings/QuickAiConfigDialog";
import type { AgentPersona, Resume, ScreeningReport } from "@/lib/types";
import { HrFollowupPanel } from "./HrFollowupPanel";

const ShareDialog = dynamic(
  () => import("./ShareDialog").then((m) => m.ShareDialog),
  { ssr: false }
);

/**
 * S4-1 / S4-2：等待文案由各人格 toneGuide 提炼——把加载等待变成人格表演。
 * 每位 2-3 句轮换（等待久了换一句，避免一句话看到腻）；取材自各自 toneGuide：
 * 老王数数字/追体量、阿May 数'我'/'我们'、彭哥找方法论/ownership、
 * Vivian 串职业主线、赵科逐月核时间线。
 */
const WAITING_LINES: Record<string, string[]> = {
  "universe-factory": [
    "老王正在数你简历里有几个数字…",
    "老王皱起了眉：体量呢？涨了多少？",
    "老王在掂量你的成长曲线陡不陡…",
  ],
  "penguin-factory": [
    "阿May 正在数你简历里'我'和'我们'的比例…",
    "阿May 小声嘀咕：你的队友呢？",
    "阿May 在找协作信号和产品 sense…",
  ],
  "orange-factory": [
    "彭哥正在找你的方法论和 ownership…",
    "彭哥摇摇头：'完成任务'可不是卖点…",
    "彭哥在掂量你有没有把事当自己生意做…",
  ],
  "foreign-capital": [
    "Vivian 正在看你的职业主线是否连贯…",
    "Vivian murmurs: a list of duties, or an engineer?",
    "Vivian 在串你的职业叙事线…",
  ],
  "system-factory": [
    "赵科正在逐月核对你的时间线…",
    "赵科推了推眼镜：这段空窗怎么解释？",
    "赵科在检查学历和经历的完整度…",
  ],
};

/** 等待文案轮换间隔（ms） */
const LINE_ROTATE_MS = 2400;

/** S4-2：pending 期间轮换人格文案（每 LINE_ROTATE_MS 换一句） */
function useRotatingLine(agentId: string): string {
  const lines = WAITING_LINES[agentId] ?? ["正在认真看你的简历…"];
  const [i, setI] = useState(0);
  useEffect(() => {
    if (lines.length <= 1) return;
    const t = window.setInterval(
      () => setI((v) => (v + 1) % lines.length),
      LINE_ROTATE_MS
    );
    return () => window.clearInterval(t);
    // lines 由 agentId 决定，组件生命周期内不变
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentId]);
  return lines[i % lines.length];
}

function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function screeningRewriteWarnings(original: string, suggested: string): string[] {
  const warnings: string[] = [];
  const factPattern = /\d[\d,.]*(?:%|％|万|亿|元|个月|年|人|倍|家|次|项|个)?/g;
  const originalFacts = new Set(original.match(factPattern) ?? []);
  const newFacts = [...new Set(suggested.match(factPattern) ?? [])].filter(
    (fact) => !originalFacts.has(fact)
  );
  if (newFacts.length > 0) {
    warnings.push(`建议中出现原文没有的数据：${newFacts.join("、")}，采纳前请核实。`);
  }

  const ownershipClaims = ["主导", "独立负责", "带领", "从0到1", "从 0 到 1"];
  const upgradedClaims = ownershipClaims.filter(
    (claim) => suggested.includes(claim) && !original.includes(claim)
  );
  if (upgradedClaims.length > 0) {
    warnings.push(`建议增强了职责归属（${upgradedClaims.join("、")}），请确认与事实一致。`);
  }
  return warnings;
}

function AgentCard({
  agent,
  slot,
  retryDisabled,
  onRetry,
  onOpenConfig,
  onLocateSuggestion,
}: {
  agent: AgentPersona;
  slot: AgentSlot;
  retryDisabled: boolean;
  onRetry: (agentId: string) => void;
  onOpenConfig: () => void;
  onLocateSuggestion: (
    targetSectionId: string | undefined,
    targetItemId: string | undefined
  ) => void;
}) {
  const rotatingLine = useRotatingLine(agent.id);
  if (slot.state === "pending") {
    return (
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-center gap-3">
          <HrAvatar agentId={agent.id} size={40} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{agent.displayName}</p>
            <p className="truncate text-xs text-muted-foreground">{rotatingLine}</p>
          </div>
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
        </div>
        {agent.petPeeves.length > 0 && (
          <p className="mt-2 text-[11px] text-muted-foreground">
            最反感：{agent.petPeeves.slice(0, 2).map((p) => `「${p}」`).join(" ")}
          </p>
        )}
        <Skeleton className="mt-3 h-3 w-full" />
        <Skeleton className="mt-2 h-3 w-4/5" />
      </div>
    );
  }

  if (slot.state === "error") {
    return (
      <div className="rounded-xl border border-destructive/30 bg-card p-4">
        <div className="flex items-center gap-3">
          <HrAvatar agentId={agent.id} size={40} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{agent.displayName}</p>
            <p className="text-xs text-destructive">{slot.message}</p>
          </div>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={retryDisabled}
            onClick={() => onRetry(agent.id)}
          >
            <RefreshCw className="size-3.5" /> 重试这一位
          </Button>
          {slot.needsSettings && (
            <Button size="sm" variant="ghost" onClick={onOpenConfig}>
              <KeyRound className="size-3.5" /> 检查 API 密钥
            </Button>
          )}
          <span className="text-[11px] text-muted-foreground">
            {retryDisabled ? "正在重试其他视角，请稍候…" : "只重试这一位"}
          </span>
        </div>
      </div>
    );
  }

  const r = slot.result;
  return (
    // S4-2：结果 ready 时弹簧登场（scale+opacity），强化「逐个出场」仪式感
    <motion.div
      initial={{ opacity: 0, scale: 0.96, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 320, damping: 26 }}
      className="rounded-xl border border-border bg-card p-4"
    >
      <div className="flex items-center gap-3">
        <HrAvatar agentId={agent.id} size={40} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{agent.displayName}</p>
          <p className="text-[11px] text-muted-foreground">
            {agent.scanSeconds} 秒首筛视角
          </p>
        </div>
        <div className="text-right">
          <motion.p
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 380, damping: 18, delay: 0.12 }}
            className="text-xl font-bold tabular-nums"
            style={{ color: agent.accentColor }}
          >
            {r.firstImpressionScore}
          </motion.p>
          {r.passed ? (
            // I6-④：手写 emerald → success 语义 token（对比度达标）
            <Badge className="bg-success text-success-foreground hover:bg-success/90">
              <CheckCircle2 className="size-3" /> 过初筛
            </Badge>
          ) : (
            <Badge className="bg-destructive/10 text-destructive hover:bg-destructive/10">
              <XCircle className="size-3" /> 未过
            </Badge>
          )}
        </div>
      </div>

      {r.rememberedKeywords.length > 0 && (
        <div className="mt-3 flex items-center gap-1.5">
          <Crosshair className="size-3.5 shrink-0 text-muted-foreground" />
          <div className="flex flex-wrap gap-1">
            {r.rememberedKeywords.map((k) => (
              <span
                key={k}
                className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-foreground/90"
              >
                {k}
              </span>
            ))}
          </div>
        </div>
      )}

      <p className="mt-3 text-sm leading-relaxed text-foreground/95">“{r.roast}”</p>

      <button
        type="button"
        onClick={() =>
          onLocateSuggestion(
            r.suggestion.targetSectionId,
            r.suggestion.targetItemId
          )
        }
        className="mt-2 flex w-full items-start gap-1.5 rounded-md bg-muted/60 px-2 py-1.5 text-left text-xs hover:bg-muted"
        title="点击定位到对应段落"
      >
        <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" />
        <span className="leading-relaxed text-foreground/90">
          {r.suggestion.text}
          {r.suggestion.targetSectionId && (
            <span className="mt-1 block font-medium text-primary">
              已标到原文 → 点击前往审阅{r.suggestion.suggested ? "并采纳" : ""}
            </span>
          )}
        </span>
      </button>
    </motion.div>
  );
}

/** F2-2：历史报告视图——只读本地 IndexedDB，倒序 + 过期徽标 + 删除 */
function HistoryPanel({
  resume,
  currentReportId,
  onBack,
}: {
  resume: Resume;
  currentReportId: string | null;
  onBack: () => void;
}) {
  const loadHistory = useScreening((s) => s.loadHistory);
  const reset = useScreening((s) => s.reset);
  const [reports, setReports] = useState<ScreeningReport[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    listReportsForResume(resume.id)
      .then((list) => {
        if (alive) setReports(list);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [resume.id]);

  const handleDelete = async (id: string) => {
    try {
      await deleteReport(id);
      setReports((list) => (list ? list.filter((r) => r.id !== id) : list));
      if (id === currentReportId) reset();
      toast.success("已删除这条评估记录");
    } catch {
      toast.error("删除失败：本地存储暂不可用");
    }
  };

  if (failed) {
    return (
      <p className="rounded-lg bg-muted/60 px-3 py-6 text-center text-sm text-muted-foreground">
        本地存储暂不可用，读不到历史记录
      </p>
    );
  }

  if (!reports) {
    return (
      <div className="space-y-3">
        {[0, 1].map((i) => (
          <Skeleton key={i} className="h-16 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (reports.length === 0) {
    return (
      <p className="rounded-lg bg-muted/60 px-3 py-6 text-center text-sm text-muted-foreground">
        还没有首筛记录——先让 5 位 HR 看看你的简历吧
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">
        共 {reports.length} 份本地报告 · 按时间倒序 · 只存在这台设备
      </p>
      {reports.map((r, i) => {
        const passCount = r.results.filter((x) => x.passed).length;
        const avg =
          r.results.length > 0
            ? Math.round(
                r.results.reduce((a, x) => a + x.firstImpressionScore, 0) / r.results.length
              )
            : 0;
        const older = reports[i + 1]; // 列表倒序，下一条更早
        const delta = older ? passCount - older.results.filter((x) => x.passed).length : 0;
        const stale = isReportStale(r, resume);
        return (
          <div
            key={r.id}
            className="flex items-center gap-2 rounded-xl border border-border bg-card p-3"
          >
            <button
              type="button"
              onClick={() => {
                loadHistory(r);
                onBack();
              }}
              className="min-w-0 flex-1 text-left"
              title="查看这份报告"
            >
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                <span>{fmtDateTime(r.createdAt)}</span>
                {delta > 0 && <span className="font-medium text-success">↑{delta}</span>}
                {delta < 0 && <span className="font-medium text-destructive">↓{-delta}</span>}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold">
                  {passCount}/{AGENTS.length} 通过
                </span>
                <span className="text-xs text-muted-foreground">均分 {avg}</span>
                {r.isDemo && (
                  <Badge variant="outline" className="text-warning">
                    演示
                  </Badge>
                )}
                {stale && (
                  <Badge variant="secondary">已过期——改完再战</Badge>
                )}
              </div>
            </button>
            <button
              type="button"
              onClick={() => handleDelete(r.id)}
              className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
              title="删除这条记录"
              aria-label="删除这条记录"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

/**
 * S4-2：结果页趋势条——本次 vs 上一次（同简历上一份报告）。
 * 通过数 / 均分两个维度各一句，陪练心智「改完分数有没有涨」。
 */
function TrendLine({ trend }: { trend: ScreeningTrend }) {
  const passIcon =
    trend.passDelta > 0 ? (
      <TrendingUp className="size-3.5 text-success" />
    ) : trend.passDelta < 0 ? (
      <TrendingDown className="size-3.5 text-destructive" />
    ) : (
      <Minus className="size-3.5 text-muted-foreground" />
    );
  const passText =
    trend.passDelta > 0
      ? `较上次 +${trend.passDelta} 通过`
      : trend.passDelta < 0
        ? `较上次 ${trend.passDelta} 通过`
        : "通过数与上次持平";
  const scoreText =
    trend.avgDelta > 0
      ? `均分 +${trend.avgDelta}`
      : trend.avgDelta < 0
        ? `均分 ${trend.avgDelta}`
        : "均分持平";
  return (
    <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs">
      <span className="inline-flex items-center gap-1 font-medium">
        {passIcon}
        <span
          className={
            trend.passDelta > 0
              ? "text-success"
              : trend.passDelta < 0
                ? "text-destructive"
                : "text-muted-foreground"
          }
        >
          {passText}
        </span>
      </span>
      <span className="text-muted-foreground">
        {scoreText} · 上次 {trend.prevPassCount}/{AGENTS.length} 通过 · 均分 {trend.prevAvg}
        （{fmtDateTime(trend.prevCreatedAt)}）
      </span>
    </div>
  );
}

export function ScreeningDialog({
  resume,
  open,
  onOpenChange,
  onSendToCoach,
}: {
  resume: Resume;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSendToCoach?: (qaSummary: string) => void;
}) {
  const status = useScreening((s) => s.status);
  const slots = useScreening((s) => s.slots);
  const report = useScreening((s) => s.report);
  const isDemo = useScreening((s) => s.isDemo);
  const error = useScreening((s) => s.error);
  const errorAction = useScreening((s) => s.errorAction);
  const fromCache = useScreening((s) => s.fromCache);
  const cachedAt = useScreening((s) => s.cachedAt);
  const retryingAgentId = useScreening((s) => s.retryingAgentId);
  const startScreening = useScreening((s) => s.startScreening);
  const retryAgent = useScreening((s) => s.retryAgent);
  const previousReport = useScreening((s) => s.previousReport);
  const replaceReviewSource = useReviewSuggestions((s) => s.replaceSource);

  const [shareOpen, setShareOpen] = useState(false);
  const [quickConfigOpen, setQuickConfigOpen] = useState(false);
  const [view, setView] = useState<"screen" | "history">("screen");
  const [exporting, setExporting] = useState(false);
  const [generatingCard, setGeneratingCard] = useState(false);
  const [followupBusy, setFollowupBusy] = useState(false);
  const handleFollowupBusyChange = useCallback((next: boolean) => {
    setFollowupBusy(next);
  }, []);
  const hasPendingAgent = AGENTS.some((agent) => slots[agent.id]?.state === "pending");
  const settledAgents = AGENTS.filter((agent) => {
    const slot = slots[agent.id];
    return slot && slot.state !== "pending";
  }).length;
  const busy =
    status === "running" ||
    hasPendingAgent ||
    exporting ||
    generatingCard ||
    followupBusy;

  useEffect(() => {
    if (!open) cancelScreening();
  }, [open]);

  useEffect(() => () => cancelScreening(), [resume.id]);

  // 演示模式严禁向编辑区建议栏写入不可应用的预览条目；仅真实首筛结果写入建议栏
  useEffect(() => {
    if (!report || isDemo) {
      replaceReviewSource(resume.id, "screening", []);
      return;
    }

    const sourceResume = useEditor.getState().resume;
    if (!sourceResume || sourceResume.id !== resume.id) return;

    const suggestions = report.results.flatMap((result) => {
      const suggestion = result.suggestion;
      const section = sourceResume.sections.find(
        (candidate) => candidate.id === suggestion.targetSectionId
      );
      if (!section) return [];

      const item = suggestion.targetItemId
        ? section.items.find((candidate) => candidate.id === suggestion.targetItemId)
        : undefined;
      const baseItemText = item ? htmlToText(item.text) : "";
      const suggested = item ? suggestion.suggested?.trim() || undefined : undefined;
      const agentName =
        AGENTS.find((candidate) => candidate.id === result.agentId)?.displayName ?? "招聘视角";

      return [
        {
          id: result.agentId,
          sectionId: section.id,
          itemId: item?.id,
          evidence: item ? suggestion.evidence?.trim() || "" : "",
          message: `${agentName}：${suggestion.text}`,
          suggested,
          warnings: suggested ? screeningRewriteWarnings(baseItemText, suggested) : [],
          isPreview: false,
          baseItemText,
        },
      ];
    });

    replaceReviewSource(resume.id, "screening", suggestions);
  }, [isDemo, replaceReviewSource, report, resume.id]);

  const handleOpenChange = (v: boolean) => {
    if (!v && busy) return;
    if (!v) setView("screen");
    onOpenChange(v);
  };

  const passCount = report ? report.results.filter((r) => r.passed).length : 0;
  const total = AGENTS.length;
  const missing = report ? AGENTS.length - report.results.length : 0;
  const hasSlots = Object.keys(slots).length > 0;
  const stale = report ? isReportStale(report, resume) : false;
  const trend = report ? computeTrend(report, previousReport) : null;

  const handleBackToEdit = () => {
    onOpenChange(false);
    useEditor.getState().setMobileView("edit");
  };

  const handleExportPDF = async () => {
    try {
      setExporting(true);
      const { exportResumePDF } = await import("@/lib/pdf");
      const result = await exportResumePDF(resume);
      if (!result.fittedToOnePage) {
        toast.warning(`PDF 已导出为 ${result.pageCount} 页`, {
          description: "内容在 60% 可读性下限仍无法压进一页，未截断任何内容。",
        });
      } else {
        toast.success("PDF 已导出");
      }
    } catch (err) {
      console.error(err);
      toast.error("PDF 导出失败，请重试");
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadCard = async () => {
    if (!report || generatingCard) return;
    try {
      setGeneratingCard(true);
      const { generateScreeningCard } = await import("@/lib/screening-card");
      const { buildShareSnapshot } = await import("@/lib/share");
      const snapshot = buildShareSnapshot(report, resume, { isDemo });
      const blob = await generateScreeningCard(snapshot);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "easy-resume-首筛战报卡.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      toast.success("战报卡已生成并下载");
    } catch (err) {
      console.error(err);
      toast.error("生成战报卡失败，请稍后再试");
    } finally {
      setGeneratingCard(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent busy={busy} className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <div className="flex items-start justify-between gap-2 pr-6">
              <DialogTitle className="flex flex-wrap items-center gap-2">
                5 种招聘视角首筛
                {isDemo && (
                  <button
                    type="button"
                    onClick={() => setQuickConfigOpen(true)}
                    className="inline-flex"
                    title="快捷配置个人 API 密钥，获取真实评估"
                  >
                    <Badge variant="outline" className="cursor-pointer text-warning">
                      效果预览 · 非真实评估
                    </Badge>
                  </button>
                )}
              </DialogTitle>
              <Button
                variant="ghost"
                size="sm"
                className="shrink-0"
                onClick={() => setView(view === "history" ? "screen" : "history")}
              >
                <History className="size-4" />
                {view === "history" ? "回到本轮" : "历史"}
              </Button>
            </div>
          </DialogHeader>

          {view === "history" ? (
            <HistoryPanel
              resume={resume}
              currentReportId={report?.id ?? null}
              onBack={() => setView("screen")}
            />
          ) : (
            <>
              {isDemo && (
                <div className="mb-3 rounded-xl border border-warning/35 bg-warning/10 p-3">
                  <p className="text-sm font-semibold text-warning">
                    当前为界面效果预览，未调用真实模型
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    下方示例不代表对你当前简历的真实判断，也不会写入历史记录或编辑区建议栏。配置个人 API 密钥后即可就地运行真实评估。
                  </p>
                  <Button
                    size="sm"
                    className="mt-2"
                    onClick={() => setQuickConfigOpen(true)}
                  >
                    <KeyRound className="size-3.5" /> 快捷配置 API，运行真实首筛
                  </Button>
                </div>
              )}

              {status === "error" && !hasSlots ? (
                <div className="rounded-xl border border-border bg-muted/40 px-4 py-8 text-center">
                  <XCircle className="mx-auto size-6 text-muted-foreground" />
                  <p className="mt-2 text-sm leading-relaxed text-foreground/90">{error}</p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <Button onClick={() => startScreening(resume)}>重新首筛</Button>
                    {errorAction === "settings" && (
                      <Button variant="outline" onClick={() => setQuickConfigOpen(true)}>
                        <KeyRound className="size-4" /> 检查 API 配置
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  {status === "error" && hasSlots && (
                    <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                      <p>{error}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Button size="sm" variant="outline" onClick={() => startScreening(resume)}>
                          <RefreshCw className="size-3.5" /> 再试一次
                        </Button>
                        {errorAction === "settings" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setQuickConfigOpen(true)}
                          >
                            <KeyRound className="size-3.5" /> 检查 API 密钥
                          </Button>
                        )}
                      </div>
                    </div>
                  )}

                  {(status === "running" || hasPendingAgent) && (
                    <div className="rounded-lg border border-primary/20 bg-primary/[0.04] p-3">
                      <div className="mb-2 flex items-center justify-between gap-3 text-xs">
                        <span className="font-medium" role="status" aria-live="polite">
                          5 种招聘视角正在依次初筛
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          已完成 {settledAgents}/{AGENTS.length} 位
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <Progress
                          value={(settledAgents / AGENTS.length) * 100}
                          aria-label={`初筛已完成 ${settledAgents}/${AGENTS.length} 位`}
                          className="flex-1"
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            cancelScreening();
                            toast.info("已取消本轮首筛");
                          }}
                        >
                          取消本轮
                        </Button>
                      </div>
                    </div>
                  )}

                  {status === "done" && fromCache && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                      <span>
                        简历与参数未变化 · 复用 {cachedAt ? fmtDateTime(cachedAt) : "上次"} 的结果
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => startScreening(resume, { force: true })}
                      >
                        <RefreshCw className="size-3.5" />
                        强制重跑
                      </Button>
                    </div>
                  )}

                  <div className="grid gap-3">
                    {AGENTS.map((agent, i) => (
                      <motion.div
                        key={agent.id}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: i * 0.06, ease: "easeOut" }}
                      >
                        <AgentCard
                          agent={agent}
                          slot={slots[agent.id] ?? { state: "pending" }}
                          retryDisabled={Boolean(retryingAgentId) || status === "running"}
                          onRetry={retryAgent}
                          onOpenConfig={() => setQuickConfigOpen(true)}
                          onLocateSuggestion={(sectionId, itemId) => {
                            if (!sectionId) return;
                            onOpenChange(false);
                            locateResumeTarget(sectionId, itemId);
                          }}
                        />
                      </motion.div>
                    ))}
                  </div>
                </>
              )}

              {status === "done" && report && (
                <>
                  <HrFollowupPanel
                    resume={resume}
                    report={report}
                    onBusyChange={handleFollowupBusyChange}
                    onSendToCoach={
                      onSendToCoach
                        ? (prompt) => {
                            onOpenChange(false);
                            onSendToCoach(prompt);
                          }
                        : undefined
                    }
                  />
                  <div className="sticky bottom-0 -mx-1 mt-2 rounded-xl border border-border bg-background/95 p-3 backdrop-blur">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-sm">
                        <span className="text-lg font-bold text-primary">{passCount}</span>
                        <span className="text-muted-foreground"> / {total} 通过初筛</span>
                        {missing > 0 && (
                          <span className="ml-1.5 text-xs text-warning">
                            {missing} 位未出结果
                          </span>
                        )}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        {isDemo ? (
                          <Button onClick={() => setQuickConfigOpen(true)}>
                            <KeyRound className="size-4" /> 配置 API 获取真实报告
                          </Button>
                        ) : (
                          <>
                            <Button variant="outline" size="sm" onClick={handleBackToEdit}>
                              <PencilLine className="size-4" /> 返回修改并复检
                            </Button>
                            {passCount >= 4 && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={handleExportPDF}
                                disabled={exporting}
                              >
                                {exporting ? (
                                  <Loader2 className="size-4 animate-spin" />
                                ) : (
                                  <FileDown className="size-4" />
                                )}
                                导出 PDF
                              </Button>
                            )}
                            <Button onClick={() => setShareOpen(true)}>
                              <Share2 className="size-4" /> 分享报告
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handleDownloadCard}
                              disabled={generatingCard}
                              title="竖版战报卡：只画结果与徽章，不含简历正文"
                            >
                              {generatingCard ? (
                                <Loader2 className="size-4 animate-spin" />
                              ) : (
                                <ImageIcon className="size-4" />
                              )}
                              战报卡
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                    {trend && <TrendLine trend={trend} />}
                    {stale && (
                      <p className="mt-1.5 text-center text-xs text-warning">
                        简历内容已变化，这份结果已过期——返回编辑或重新首筛
                      </p>
                    )}
                    <p className="mt-2 text-center text-[11px] text-muted-foreground">
                      {AGENT_DISCLAIMER}
                    </p>
                  </div>
                </>
              )}
            </>
          )}

          <ShareDialog
            resume={resume}
            open={shareOpen}
            onOpenChange={setShareOpen}
          />
        </DialogContent>
      </Dialog>

      <QuickAiConfigDialog
        open={quickConfigOpen}
        onOpenChange={setQuickConfigOpen}
        onConfigured={() => {
          void startScreening(resume, { force: true });
        }}
      />
    </>
  );
}
