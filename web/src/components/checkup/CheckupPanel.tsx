"use client";

import { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Sparkles,
  AlertTriangle,
  Info,
  ShieldCheck,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useEditor } from "@/lib/store";
import { useSettings } from "@/lib/settings";
import { runCheckup, DIMENSION_LABELS } from "@/lib/checkup/engine";
import { isResumeReadyForScreening, useScreening } from "@/lib/screening";
import { locateSection } from "@/lib/locate";
import type { CheckupDimensionId, CheckupIssue, CheckupReport } from "@/lib/types";
import { ScreeningDialog } from "@/components/screening/ScreeningDialog";

function scoreColor(score: number): string {
  if (score >= 80) return "text-emerald-500";
  if (score >= 60) return "text-primary";
  if (score >= 40) return "text-warning";
  return "text-destructive";
}

function IssueIcon({ severity }: { severity: CheckupIssue["severity"] }) {
  if (severity === "info") return <Info className="size-3.5 shrink-0 text-primary/70" />;
  return <AlertTriangle className="size-3.5 shrink-0 text-warning" />;
}

export function CheckupPanel() {
  const resume = useEditor((s) => s.resume);
  const collapsed = useSettings((s) => s.checkupCollapsed);
  const setCollapsed = useSettings((s) => s.setCheckupCollapsed);
  const startScreening = useScreening((s) => s.startScreening);
  const screeningStatus = useScreening((s) => s.status);

  const [report, setReport] = useState<CheckupReport | null>(null);
  const [screeningOpen, setScreeningOpen] = useState(false);

  // E2.8：编辑停止 800ms 内刷新体检结果（全离线，无网络请求）
  useEffect(() => {
    if (!resume) return;
    const timer = setTimeout(() => {
      if (typeof window !== "undefined") {
        setReport(runCheckup(resume));
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [resume]);

  if (!resume) return null;

  const gate = isResumeReadyForScreening(resume);
  const running = screeningStatus === "running";

  const handleScreen = async () => {
    setScreeningOpen(true);
    await startScreening(resume);
  };

  const allIssues = report
    ? report.dimensions.flatMap((d) => d.issues)
    : [];

  return (
    <div className="rounded-xl border border-border bg-card/60">
      {/* Header */}
      <button
        type="button"
        onClick={() => setCollapsed(!collapsed)}
        className="flex w-full items-center gap-2 px-3 py-2.5 text-left"
      >
        <ShieldCheck className="size-4 text-primary" />
        <span className="flex-1 text-sm font-semibold">简历体检</span>
        {report && (
          <span className={`text-lg font-bold tabular-nums ${scoreColor(report.total)}`}>
            {report.total}
          </span>
        )}
        {collapsed ? (
          <ChevronDown className="size-4 text-muted-foreground" />
        ) : (
          <ChevronUp className="size-4 text-muted-foreground" />
        )}
      </button>

      {!collapsed && (
        <div className="space-y-3 border-t border-border/60 px-3 py-3">
          {/* 首筛入口（E3.1） */}
          <div className="rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 p-3 ring-1 ring-primary/20">
            <Button
              className="w-full"
              onClick={handleScreen}
              disabled={!gate.ready || running}
              title={gate.ready ? undefined : gate.reason}
            >
              <Sparkles className="size-4" />
              {running ? "5 位 HR 正在看…" : "让 5 位大厂 HR 看看你的简历"}
            </Button>
            {!gate.ready && (
              <p className="mt-1.5 text-xs text-warning">{gate.reason}</p>
            )}
            <p className="mt-1.5 flex items-center gap-1 text-[11px] text-muted-foreground">
              <Lock className="size-3" /> 数据不出本地，AI 仅按需调用
            </p>
          </div>

          {/* 分项维度 */}
          {report && (
            <div className="space-y-2.5">
              {report.dimensions.map((d) => (
                <DimensionRow
                  key={d.dimension}
                  dimension={d.dimension}
                  score={d.score}
                  issueCount={d.issues.length}
                />
              ))}
            </div>
          )}

          {/* 问题清单 */}
          {report && allIssues.length > 0 && (
            <div className="space-y-1.5 border-t border-border/60 pt-2">
              <p className="text-xs font-medium text-muted-foreground">
                发现 {allIssues.length} 处可优化
              </p>
              <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
                {allIssues.map((issue) => (
                  <button
                    key={issue.id}
                    type="button"
                    onClick={() => locateSection(issue.targetSectionId)}
                    className="flex w-full items-start gap-1.5 rounded-md px-1.5 py-1 text-left text-xs hover:bg-muted"
                  >
                    <IssueIcon severity={issue.severity} />
                    <span className="leading-relaxed text-foreground/90">{issue.message}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {report && allIssues.length === 0 && (
            <p className="text-xs text-muted-foreground">
              暂无明显问题，继续完善内容让体检更准确。
            </p>
          )}
        </div>
      )}

      <ScreeningDialog
        resume={resume}
        open={screeningOpen}
        onOpenChange={setScreeningOpen}
      />
    </div>
  );
}

function DimensionRow({
  dimension,
  score,
  issueCount,
}: {
  dimension: CheckupDimensionId;
  score: number;
  issueCount: number;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-foreground/90">{DIMENSION_LABELS[dimension]}</span>
        <span className="flex items-center gap-1.5">
          {issueCount > 0 && (
            <Badge variant="outline" className="h-4 px-1 text-[10px]">
              {issueCount}
            </Badge>
          )}
          <span className={`font-semibold tabular-nums ${scoreColor(score)}`}>{score}</span>
        </span>
      </div>
      <Progress value={score} className="h-1.5" />
    </div>
  );
}
