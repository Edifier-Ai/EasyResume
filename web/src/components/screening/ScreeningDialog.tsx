"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
import { useGlobalAiConfig } from "@/components/settings/GlobalAiConfigProvider";
import { AGENTS, AGENT_DISCLAIMER } from "@/lib/agents";
import { PREVIEW_MODE_LABEL, SCREENING_FEATURE_NAME } from "@/lib/copy";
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
import { useSettings } from "@/lib/settings";
import { listReportsForResume, deleteReport } from "@/lib/db";
import { locateResumeTarget } from "@/lib/locate";
import { htmlToText } from "@/lib/richtext";
import { normalizeReviewText, useReviewSuggestions } from "@/lib/reviewSuggestions";
import { trackWorkspaceEvent } from "@/lib/workspaceEvents";
import type {
  AgentPersona,
  Resume,
  ScreeningReport,
  ScreeningSuggestion,
} from "@/lib/types";
import { HrFollowupPanel } from "./HrFollowupPanel";

const ShareDialog = dynamic(
  () => import("./ShareDialog").then((m) => m.ShareDialog),
  { ssr: false }
);

const WAITING_LINES: Record<string, string[]> = {
  "universe-factory": [
    "老王在看简历里的关键数字和业务规模…",
    "老王在找每段经历的前后提升幅度…",
    "老王在看你的成长速度与实际产出…",
  ],
  "penguin-factory": [
    "阿May 在看你在团队里的具体分工与配合…",
    "阿May 在看项目推进中的跨部门协作细节…",
    "阿May 在核对各段经历的衔接与稳定性…",
  ],
  "orange-factory": [
    "彭哥在看你遇到难题是怎么拆解推进的…",
    "彭哥在看你主动拿下了哪些业务结果…",
    "彭哥在评估项目的实际业务价值与投入产出…",
  ],
  "foreign-capital": [
    "Vivian 在看你的过往经历能不能串成一条主线…",
    "Vivian 在看核心项目的专业深度与具体产出…",
    "Vivian 在看过往经验与目标岗位的匹配程度…",
  ],
  "system-factory": [
    "赵科在逐月核对各段经历的起止时间…",
    "赵科在检查学历、专业与资格证书是否齐全…",
    "赵科在看履历连贯性与空窗期说明…",
  ],
};

const LINE_ROTATE_MS = 2400;

function useRotatingLine(agentId: string): string {
  const lines = WAITING_LINES[agentId] ?? ["正在快速浏览简历…"];
  const [i, setI] = useState(0);
  useEffect(() => {
    if (lines.length <= 1) return;
    const t = window.setInterval(
      () => setI((v) => (v + 1) % lines.length),
      LINE_ROTATE_MS
    );
    return () => window.clearInterval(t);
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
    warnings.push(`包含原文未写明的数据：${newFacts.join("、")}，替换前请确认属实。`);
  }

  const ownershipClaims = ["主导", "独立负责", "带领", "从0到1", "从 0 到 1"];
  const upgradedClaims = ownershipClaims.filter(
    (claim) => suggested.includes(claim) && !original.includes(claim)
  );
  if (upgradedClaims.length > 0) {
    warnings.push(`出现了原文未写明的职责表述（${upgradedClaims.join("、")}），请确认与实际经历一致。`);
  }
  return warnings;
}

interface ResolvedTarget {
  sectionId: string;
  sectionTitle: string;
  itemId?: string;
}

/**
 * 精确解析首筛建议对应的简历模块与条目，杜绝「点击前往审阅」跳错模块：
 * 1) 优先按 targetItemId 在全部模块中反查实际所属模块（不受错误 targetSectionId 干扰）；
 * 2) 其次按逐字 evidence 在可见条目中精确定位；
 * 3) 再次核验 targetSectionId 是否真实存在；
 * 4) 预览态按招聘视角语义兜底到可见的对应模块（如体制内视角优先教育经历）。
 */
function resolveSuggestionTarget(
  resume: Resume,
  suggestion: ScreeningSuggestion,
  agentId: string,
  isPreview: boolean
): ResolvedTarget | null {
  const visibleSections = resume.sections.filter((s) => s.visible !== false);

  if (suggestion.targetItemId) {
    for (const sec of resume.sections) {
      const hit = sec.items.find((it) => it.id === suggestion.targetItemId);
      if (hit) {
        return { sectionId: sec.id, sectionTitle: sec.title, itemId: hit.id };
      }
    }
  }

  const evidenceNorm = normalizeReviewText(suggestion.evidence ?? "");
  if (evidenceNorm.length >= 4) {
    for (const sec of visibleSections) {
      for (const it of sec.items) {
        if (it.visible === false) continue;
        const textNorm = normalizeReviewText(
          `${it.heading ?? ""} ${it.subheading ?? ""} ${htmlToText(it.text)}`
        );
        if (textNorm.includes(evidenceNorm)) {
          return { sectionId: sec.id, sectionTitle: sec.title, itemId: it.id };
        }
      }
    }
  }

  if (isPreview) {
    const preferredTypes =
      agentId === "system-factory"
        ? (["education", "work", "project"] as const)
        : (["work", "project", "education"] as const);
    for (const type of preferredTypes) {
      const sec = visibleSections.find(
        (s) => s.type === type && s.items.some((it) => it.visible !== false)
      );
      if (sec) {
        const firstVisibleItem = sec.items.find((it) => it.visible !== false);
        return {
          sectionId: sec.id,
          sectionTitle: sec.title,
          itemId: firstVisibleItem?.id,
        };
      }
    }
  }

  if (suggestion.targetSectionId) {
    const sec = resume.sections.find((s) => s.id === suggestion.targetSectionId);
    if (sec) {
      const firstVisibleItem = sec.items.find((it) => it.visible !== false);
      return {
        sectionId: sec.id,
        sectionTitle: sec.title,
        itemId: firstVisibleItem?.id,
      };
    }
  }

  const fallbackSec = visibleSections.find((s) => s.items.length > 0);
  if (!fallbackSec) return null;
  return {
    sectionId: fallbackSec.id,
    sectionTitle: fallbackSec.title,
    itemId: fallbackSec.items.find((it) => it.visible !== false)?.id,
  };
}

function AgentCard({
  agent,
  slot,
  resume,
  isPreview,
  retryDisabled,
  onRetry,
  onOpenConfig,
  onLocateSuggestion,
}: {
  agent: AgentPersona;
  slot: AgentSlot;
  resume: Resume;
  isPreview: boolean;
  retryDisabled: boolean;
  onRetry: (agentId: string) => void;
  onOpenConfig: () => void;
  onLocateSuggestion: (target: ResolvedTarget, agentId: string) => void;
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
            重点留意：{agent.petPeeves.slice(0, 2).map((p) => `「${p}」`).join(" ")}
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
              <KeyRound className="size-3.5" /> 检查个人 API 密钥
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
  const resolvedTarget = resolveSuggestionTarget(resume, r.suggestion, agent.id, isPreview);

  return (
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
            <Badge className="bg-success text-success-foreground hover:bg-success/90">
              <CheckCircle2 className="size-3" /> 通过首筛
            </Badge>
          ) : (
            <Badge className="bg-destructive/10 text-destructive hover:bg-destructive/10">
              <XCircle className="size-3" /> 未通过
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

      <p className="mt-3 text-sm leading-relaxed text-foreground/95">「{r.roast}」</p>

      <button
        type="button"
        disabled={!resolvedTarget}
        onClick={() => resolvedTarget && onLocateSuggestion(resolvedTarget, agent.id)}
        className="mt-2 flex w-full items-start gap-1.5 rounded-md bg-muted/60 px-2.5 py-2 text-left text-xs transition-colors hover:bg-muted disabled:cursor-default disabled:hover:bg-muted/60"
        title={resolvedTarget ? `定位到「${resolvedTarget.sectionTitle}」` : undefined}
      >
        <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" />
        <span className="leading-relaxed text-foreground/90">
          {r.suggestion.text}
          {resolvedTarget && (
            <span className="mt-1 block font-medium text-primary">
              {isPreview
                ? `去「${resolvedTarget.sectionTitle}」对照修改 →`
                : `去「${resolvedTarget.sectionTitle}」查看改写建议 →`}
            </span>
          )}
        </span>
      </button>
    </motion.div>
  );
}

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
      toast.error("删除失败，当前浏览器本地存储暂不可用");
    }
  };

  if (failed) {
    return (
      <p className="rounded-lg bg-muted/60 px-3 py-6 text-center text-sm text-muted-foreground">
        当前浏览器本地存储暂不可用，读取不到历史记录。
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
        还没有首筛历史记录，完成真实首筛后会自动保存在本机。
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">
        共 {reports.length} 份本机记录 · 按时间倒序
      </p>
      {reports.map((r, i) => {
        const passCount = r.results.filter((x) => x.passed).length;
        const avg =
          r.results.length > 0
            ? Math.round(
                r.results.reduce((a, x) => a + x.firstImpressionScore, 0) / r.results.length
              )
            : 0;
        const older = reports[i + 1];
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
                  <Badge variant="outline" className="text-[11px] text-warning">
                    示例
                  </Badge>
                )}
                {stale && <Badge variant="secondary">已过期 · 建议重测</Badge>}
              </div>
            </button>
            <button
              type="button"
              onClick={() => void handleDelete(r.id)}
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
  const byokActive = useSettings((s) => s.byokEnabled && s.apiKey.trim().length > 0);
  const settingsRoast = useSettings((s) => s.roastLevel);
  const replaceReviewSource = useReviewSuggestions((s) => s.replaceSource);
  const focusSuggestion = useReviewSuggestions((s) => s.focusSuggestion);
  const { openAiConfig } = useGlobalAiConfig();

  const [shareOpen, setShareOpen] = useState(false);
  const [view, setView] = useState<"screen" | "history">("screen");
  const [exporting, setExporting] = useState(false);
  const [generatingCard, setGeneratingCard] = useState(false);
  const [followupBusy, setFollowupBusy] = useState(false);
  const prevStatusRef = useRef(status);

  const handleFollowupBusyChange = useCallback((next: boolean) => {
    setFollowupBusy(next);
  }, []);

  // 加载态与完成态保持一致的预览判定，杜绝加载期间隐藏「效果预览（未调用模型）」横幅
  const isPreviewMode =
    isDemo ||
    Boolean(report?.isDemo) ||
    (!byokActive && (status === "running" || status === "done"));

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

  // 每次发起新首筛时按模式上报纯计数匿名事件
  useEffect(() => {
    const prev = prevStatusRef.current;
    prevStatusRef.current = status;
    if (open && status === "running" && prev !== "running") {
      void trackWorkspaceEvent(byokActive ? "screening_run" : "screening_preview");
    }
  }, [byokActive, open, status]);

  useEffect(() => {
    if (!open) cancelScreening();
  }, [open]);

  useEffect(() => () => cancelScreening(), [resume.id]);

  // 仅真实首筛结果写入原文建议栏，并使用与点击定位一致的目标解析逻辑
  useEffect(() => {
    if (!report || isDemo || report.isDemo) {
      replaceReviewSource(resume.id, "screening", []);
      return;
    }

    const sourceResume = useEditor.getState().resume;
    if (!sourceResume || sourceResume.id !== resume.id) return;

    const suggestions = report.results.flatMap((result) => {
      const suggestion = result.suggestion;
      const target = resolveSuggestionTarget(sourceResume, suggestion, result.agentId, false);
      if (!target) return [];

      const section = sourceResume.sections.find((s) => s.id === target.sectionId);
      const item = target.itemId
        ? section?.items.find((candidate) => candidate.id === target.itemId)
        : undefined;
      const baseItemText = item ? htmlToText(item.text) : "";
      const suggested = item ? suggestion.suggested?.trim() || undefined : undefined;
      const agentName =
        AGENTS.find((candidate) => candidate.id === result.agentId)?.displayName ?? "招聘视角";

      return [
        {
          id: result.agentId,
          sectionId: target.sectionId,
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

  const openGlobalConfig = () => {
    openAiConfig({
      reason: "配置个人 API 密钥后可开启 5 种招聘视角真实首筛",
      returnLabel: "返回首筛窗口",
    });
  };

  const handleBackToEdit = () => {
    onOpenChange(false);
    const state = useEditor.getState();
    state.setMobileView("edit");
    state.setEditorLeftTab("content");
  };

  const handleExportPDF = async () => {
    try {
      setExporting(true);
      const { exportResumePDF } = await import("@/lib/pdf");
      const result = await exportResumePDF(resume);
      if (!result.fittedToOnePage) {
        toast.warning(`PDF 已导出为 ${result.pageCount} 页`, {
          description: "内容较多，为保证字号清晰已自动分页，未截断正文。",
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
      const roastLevel = report.roastLevel ?? settingsRoast;
      const snapshot = buildShareSnapshot(report, resume, {
        isDemo: isPreviewMode,
        isPreview: isPreviewMode,
        roastLevel,
      });
      const blob = await generateScreeningCard(snapshot, { roastLevel });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = isPreviewMode
        ? "easy-resume-首筛示例报告卡.png"
        : "easy-resume-首筛报告卡.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      toast.success("竖版报告卡已生成并下载");
    } catch (err) {
      console.error(err);
      toast.error("生成报告卡失败，请稍后再试");
    } finally {
      setGeneratingCard(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          aria-describedby={undefined}
          busy={busy}
          className="flex max-h-[86vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl"
        >
          {/* 固定顶栏 */}
          <DialogHeader className="shrink-0 border-b border-border px-5 pt-5 pb-3">
            <div className="flex items-start justify-between gap-2 pr-7">
              <DialogTitle className="flex flex-wrap items-center gap-2">
                {SCREENING_FEATURE_NAME}
                {isPreviewMode && (
                  <button
                    type="button"
                    onClick={openGlobalConfig}
                    className="inline-flex"
                    title="配置个人 API 密钥，获取真实评估"
                  >
                    <Badge variant="outline" className="cursor-pointer border-warning/45 text-[11px] text-warning">
                      {PREVIEW_MODE_LABEL}
                    </Badge>
                  </button>
                )}
              </DialogTitle>
              <Button
                variant="ghost"
                size="sm"
                className="shrink-0 text-xs"
                onClick={() => setView(view === "history" ? "screen" : "history")}
              >
                <History className="size-4" />
                {view === "history" ? "回到本轮" : "历史记录"}
              </Button>
            </div>
          </DialogHeader>

          {/* 独立滚动内容区（与底栏物理隔离，绝不遮挡追问区最后一行） */}
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4">
            {view === "history" ? (
              <HistoryPanel
                resume={resume}
                currentReportId={report?.id ?? null}
                onBack={() => setView("screen")}
              />
            ) : (
              <>
                {isPreviewMode && (
                  <div className="rounded-xl border border-warning/35 bg-warning/10 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-warning">
                        {PREVIEW_MODE_LABEL}
                      </p>
                      <Badge variant="outline" className="border-warning/40 text-[11px] text-warning">
                        示例模式
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      下方为界面示例，不代表对你当前简历的真实判断。
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      示例结果不会写入历史记录或原文建议栏；配置个人 API 密钥后即可运行真实首筛。
                    </p>
                    <Button
                      size="sm"
                      className="mt-2.5 text-xs"
                      onClick={openGlobalConfig}
                    >
                      <KeyRound className="size-3.5" /> 配置个人 API 密钥，开启真实首筛
                    </Button>
                  </div>
                )}

                {status === "error" && !hasSlots ? (
                  <div className="rounded-xl border border-border bg-muted/40 px-4 py-8 text-center">
                    <XCircle className="mx-auto size-6 text-muted-foreground" />
                    <p className="mt-2 text-sm leading-relaxed text-foreground/90">{error}</p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                      <Button onClick={() => void startScreening(resume)}>重新首筛</Button>
                      {errorAction === "settings" && (
                        <Button variant="outline" onClick={openGlobalConfig}>
                          <KeyRound className="size-4" /> 检查个人 API 密钥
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
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void startScreening(resume)}
                          >
                            <RefreshCw className="size-3.5" /> 再试一次
                          </Button>
                          {errorAction === "settings" && (
                            <Button size="sm" variant="ghost" onClick={openGlobalConfig}>
                              <KeyRound className="size-3.5" /> 检查个人 API 密钥
                            </Button>
                          )}
                        </div>
                      </div>
                    )}

                    {(status === "running" || hasPendingAgent) && (
                      <div className="rounded-lg border border-primary/20 bg-primary/[0.04] p-3">
                        <div className="mb-2 flex items-center justify-between gap-3 text-xs">
                          <span className="font-medium" role="status" aria-live="polite">
                            {isPreviewMode
                              ? "正在展示 5 种招聘视角效果预览（未调用模型）"
                              : "5 种招聘视角正在同时看简历"}
                          </span>
                          <span className="tabular-nums text-muted-foreground">
                            已完成 {settledAgents}/{AGENTS.length} 位
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <Progress
                            value={(settledAgents / AGENTS.length) * 100}
                            aria-label={`首筛已完成 ${settledAgents}/${AGENTS.length} 位`}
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
                          {cachedAt
                            ? `简历内容未改动，直接展示上次评估结果（${fmtDateTime(cachedAt)}）`
                            : "简历内容未改动，直接展示上次评估结果"}
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void startScreening(resume, { force: true })}
                        >
                          <RefreshCw className="size-3.5" />
                          重新评估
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
                            resume={resume}
                            isPreview={isPreviewMode}
                            retryDisabled={Boolean(retryingAgentId) || status === "running"}
                            onRetry={retryAgent}
                            onOpenConfig={openGlobalConfig}
                            onLocateSuggestion={(target, agentId) => {
                              onOpenChange(false);
                              if (!isPreviewMode) {
                                focusSuggestion(`${resume.id}:screening:${agentId}`);
                              }
                              locateResumeTarget(target.sectionId, target.itemId);
                            }}
                          />
                        </motion.div>
                      ))}
                    </div>

                    {status === "done" && report && (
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
                    )}
                  </>
                )}
              </>
            )}
          </div>

          {/* 独立底部操作栏（不叠加在滚动内容上方） */}
          {view === "screen" && status === "done" && report && (
            <div className="shrink-0 border-t border-border bg-background px-5 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 text-sm">
                  {isPreviewMode && (
                    <Badge variant="outline" className="border-warning/45 text-[11px] text-warning">
                      示例
                    </Badge>
                  )}
                  <span>
                    <span className="text-lg font-bold text-primary">{passCount}</span>
                    <span className="text-muted-foreground"> / {total} 通过首筛</span>
                  </span>
                  {missing > 0 && (
                    <span className="text-xs text-warning">{missing} 位未出结果</span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="outline" size="sm" onClick={handleBackToEdit}>
                    <PencilLine className="size-4" /> 返回修改
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleExportPDF()}
                    disabled={exporting}
                  >
                    {exporting ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <FileDown className="size-4" />
                    )}
                    导出 PDF
                  </Button>
                  <Button
                    variant={isPreviewMode ? "outline" : "default"}
                    size="sm"
                    onClick={() => setShareOpen(true)}
                  >
                    <Share2 className="size-4" />
                    {isPreviewMode ? "分享示例报告" : "分享报告"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleDownloadCard()}
                    disabled={generatingCard}
                    title="生成竖版报告卡，不含简历正文"
                  >
                    {generatingCard ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <ImageIcon className="size-4" />
                    )}
                    报告卡
                  </Button>
                  {isPreviewMode && (
                    <Button size="sm" onClick={openGlobalConfig}>
                      <KeyRound className="size-4" /> 配置个人 API 密钥
                    </Button>
                  )}
                </div>
              </div>
              {trend && !isPreviewMode && <TrendLine trend={trend} />}
              {stale && (
                <p className="mt-1.5 text-center text-xs text-warning">
                  简历内容已变化，当前结果已过期，建议重新评估。
                </p>
              )}
              <p className="mt-2 text-center text-[11px] text-muted-foreground">
                {AGENT_DISCLAIMER}
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ShareDialog
        resume={resume}
        open={shareOpen}
        onOpenChange={setShareOpen}
        initialKind="screening"
      />
    </>
  );
}
