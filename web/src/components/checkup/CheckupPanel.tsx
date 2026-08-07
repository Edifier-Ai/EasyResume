"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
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
import { Badge } from "@/components/ui/badge";
import { useEditor } from "@/lib/store";
import { useSettings } from "@/lib/settings";
import { runCheckup, DIMENSION_LABELS } from "@/lib/checkup/engine";
import { isResumeReadyForScreening, useScreening } from "@/lib/screening";
import { locateSection } from "@/lib/locate";
import {
  AnimatedNumber,
  AnimatedBar,
  AgentAvatarGroup,
  scoreHex,
} from "@/components/shared/Animated";
import type { CheckupDimensionId, CheckupIssue, CheckupReport } from "@/lib/types";
import { ScreeningDialog } from "@/components/screening/ScreeningDialog";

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
  const [reviewing, setReviewing] = useState(false);
  const [screeningOpen, setScreeningOpen] = useState(false);

  // E2.8：编辑停止 800ms 内刷新；刷新期间头像群脉冲，体现"HR 复核中"
  useEffect(() => {
    if (!resume) return;
    setReviewing(true);
    const timer = setTimeout(() => {
      if (typeof window !== "undefined") {
        setReport(runCheckup(resume));
        setReviewing(false);
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [resume]);

  if (!resume) return null;

  const gate = isResumeReadyForScreening(resume);
  const running = screeningStatus === "running";
  const busy = reviewing || running;

  const handleScreen = async () => {
    setScreeningOpen(true);
    await startScreening(resume);
  };

  const allIssues = report ? report.dimensions.flatMap((d) => d.issues) : [];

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
        <AgentAvatarGroup active={busy} size={24} />
        <span className="ml-1 hidden text-[11px] text-muted-foreground sm:inline">
          {busy ? "5 位 HR 复核中…" : "5 位 HR 参与体检"}
        </span>
        <span className="flex-1" />
        {report && (
          <span style={{ color: scoreHex(report.total) }}>
            <AnimatedNumber value={report.total} className="text-xl font-bold" />
          </span>
        )}
        {collapsed ? (
          <ChevronDown className="size-4 text-muted-foreground" />
        ) : (
          <ChevronUp className="size-4 text-muted-foreground" />
        )}
      </button>

      <AnimatePresence initial={false}>
        {!collapsed && (
          <motion.div
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="space-y-3 border-t border-border/60 px-3 py-3">
              {/* 首筛入口 */}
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

              {/* 维度分项 */}
              {report && (
                <div className="space-y-2.5">
                  {report.dimensions.map((d, i) => (
                    <motion.div
                      key={d.dimension}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.06, duration: 0.3, ease: "easeOut" }}
                    >
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="text-foreground/90">{DIMENSION_LABELS[d.dimension as CheckupDimensionId]}</span>
                        <span className="flex items-center gap-1.5">
                          {d.issues.length > 0 && (
                            <Badge variant="outline" className="h-4 px-1 text-[10px]">
                              {d.issues.length}
                            </Badge>
                          )}
                          <span style={{ color: scoreHex(d.score) }}>
                            <AnimatedNumber value={d.score} className="font-semibold" />
                          </span>
                        </span>
                      </div>
                      <AnimatedBar value={d.score} />
                    </motion.div>
                  ))}
                </div>
              )}

              {/* 问题清单 */}
              {report && allIssues.length > 0 && (
                <div className="border-t border-border/60 pt-2">
                  <p className="mb-1.5 text-xs font-medium text-muted-foreground">
                    发现 {allIssues.length} 处可优化
                  </p>
                  <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
                    <AnimatePresence initial={false}>
                      {allIssues.map((issue, i) => (
                        <motion.button
                          key={issue.id}
                          type="button"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ delay: i * 0.04, duration: 0.25, ease: "easeOut" }}
                          onClick={() => locateSection(issue.targetSectionId)}
                          className="flex w-full items-start gap-1.5 rounded-md px-1.5 py-1 text-left text-xs hover:bg-muted"
                        >
                          <IssueIcon severity={issue.severity} />
                          <span className="leading-relaxed text-foreground/90">{issue.message}</span>
                        </motion.button>
                      ))}
                    </AnimatePresence>
                  </div>
                </div>
              )}

              {report && allIssues.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  暂无明显问题，继续完善内容让体检更准确。
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ScreeningDialog
        resume={resume}
        open={screeningOpen}
        onOpenChange={setScreeningOpen}
      />
    </div>
  );
}
