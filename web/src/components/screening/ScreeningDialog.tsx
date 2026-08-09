"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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
import { Skeleton } from "@/components/ui/skeleton";
import { AGENTS, AGENT_DISCLAIMER } from "@/lib/agents";
import { useScreening, isReportStale, type AgentSlot } from "@/lib/screening";
import { useSettings } from "@/lib/settings";
import { useEditor } from "@/lib/store";
import { listReportsForResume, deleteReport } from "@/lib/db";
import { locateSection } from "@/lib/locate";
import type { AgentPersona, Resume, ScreeningReport } from "@/lib/types";
import { ShareDialog } from "./ShareDialog";

/**
 * S4-1：等待文案由各人格 toneGuide 提炼——把加载等待变成人格表演。
 * （阿May 数'我'/'我们'、赵科逐月核时间线…均出自各自 toneGuide）
 */
const WAITING_LINES: Record<string, string> = {
  "universe-factory": "老王正在数你简历里有几个数字…",
  "penguin-factory": "阿May 正在数你简历里'我'和'我们'的比例…",
  "orange-factory": "彭哥正在找你的方法论和 ownership…",
  "foreign-capital": "Vivian 正在看你的职业主线是否连贯…",
  "system-factory": "赵科正在逐月核对你的时间线…",
};

function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function AgentCard({
  agent,
  slot,
  onRetry,
  onLocateSuggestion,
}: {
  agent: AgentPersona;
  slot: AgentSlot;
  onRetry: (agentId: string) => void;
  /** I2-2：建议行定位前先关弹窗（由父级统一处理关闭 + 切编辑页签 + 定位） */
  onLocateSuggestion: (targetSectionId: string | undefined) => void;
}) {
  if (slot.state === "pending") {
    return (
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-center gap-3">
          <div
            className="flex size-10 items-center justify-center rounded-full text-xl"
            style={{ backgroundColor: `${agent.accentColor}22` }}
          >
            {agent.avatar}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{agent.displayName}</p>
            <p className="truncate text-xs text-muted-foreground">
              {WAITING_LINES[agent.id] ?? "正在认真看你的简历…"}
            </p>
          </div>
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
        </div>
        {/* S4-1：petPeeves 前 1-2 条，等待时先立住人设 */}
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
          <div
            className="flex size-10 items-center justify-center rounded-full text-xl"
            style={{ backgroundColor: `${agent.accentColor}22` }}
          >
            {agent.avatar}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{agent.displayName}</p>
            <p className="text-xs text-destructive">{slot.message}</p>
          </div>
        </div>
        {/* F4-2：单 Agent 重试，不重复消耗配额 */}
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => onRetry(agent.id)}>
            <RefreshCw className="size-3.5" /> 重试这一位
          </Button>
          {slot.needsSettings && (
            <Button size="sm" variant="ghost" asChild>
              <Link href="/settings">
                <KeyRound className="size-3.5" /> 去检查 Key
              </Link>
            </Button>
          )}
          <span className="text-[11px] text-muted-foreground">不额外消耗配额</span>
        </div>
      </div>
    );
  }

  const r = slot.result;
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-3">
        <div
          className="flex size-10 shrink-0 items-center justify-center rounded-full text-xl"
          style={{ backgroundColor: `${agent.accentColor}22` }}
        >
          {agent.avatar}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{agent.displayName}</p>
          <p className="text-[11px] text-muted-foreground">
            {agent.scanSeconds} 秒首筛视角
          </p>
        </div>
        <div className="text-right">
          <p className="text-xl font-bold tabular-nums" style={{ color: agent.accentColor }}>
            {r.firstImpressionScore}
          </p>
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
        onClick={() => onLocateSuggestion(r.suggestion.targetSectionId)}
        className="mt-2 flex w-full items-start gap-1.5 rounded-md bg-muted/60 px-2 py-1.5 text-left text-xs hover:bg-muted"
        title="点击定位到对应段落"
      >
        <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" />
        <span className="leading-relaxed text-foreground/90">{r.suggestion.text}</span>
      </button>
    </div>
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

export function ScreeningDialog({
  resume,
  open,
  onOpenChange,
}: {
  resume: Resume;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const status = useScreening((s) => s.status);
  const slots = useScreening((s) => s.slots);
  const report = useScreening((s) => s.report);
  const isDemo = useScreening((s) => s.isDemo);
  const error = useScreening((s) => s.error);
  const errorAction = useScreening((s) => s.errorAction);
  const fromCache = useScreening((s) => s.fromCache);
  const cachedAt = useScreening((s) => s.cachedAt);
  const startScreening = useScreening((s) => s.startScreening);
  const retryAgent = useScreening((s) => s.retryAgent);
  const byokActive = useSettings((s) => s.byokEnabled && s.apiKey.trim().length > 0);

  const [shareOpen, setShareOpen] = useState(false);
  const [view, setView] = useState<"screen" | "history">("screen");
  const [exporting, setExporting] = useState(false);

  // 关闭时复位视图：下次打开默认回到本轮首筛（初始值即 "screen"）
  const handleOpenChange = (v: boolean) => {
    if (!v) setView("screen");
    onOpenChange(v);
  };

  const passCount = report ? report.results.filter((r) => r.passed).length : 0;
  // F4-4：底栏分母固定 5（AGENTS.length），部分失败另行注明
  const total = AGENTS.length;
  const missing = report ? AGENTS.length - report.results.length : 0;
  const hasSlots = Object.keys(slots).length > 0;
  const stale = report ? isReportStale(report, resume) : false;

  const handleExportPDF = async () => {
    try {
      setExporting(true);
      const { exportResumePDF } = await import("@/lib/pdf");
      await exportResumePDF(resume);
      toast.success("PDF 已出炉，拿去投吧");
    } catch (err) {
      console.error(err);
      toast.error("PDF 导出失败，请重试");
    } finally {
      setExporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <div className="flex items-start justify-between gap-2 pr-6">
            <DialogTitle className="flex flex-wrap items-center gap-2">
              5 位大厂 HR 的六秒首筛
              {/* S3-4：演示 Badge 可点，直达设置页 BYOK 卡片 */}
              {isDemo && (
                <Badge variant="outline" className="cursor-pointer text-warning" asChild>
                  <Link href="/settings" title="去设置里配置 API Key，获得真实评估">
                    演示结果 · 配置 Key 获得真实评估
                  </Link>
                </Badge>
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
            {/* F4-1：前置失败（配额用尽 / 门槛未过）→ 失败空态，不渲染骨架 */}
            {status === "error" && !hasSlots ? (
              <div className="rounded-xl border border-border bg-muted/40 px-4 py-8 text-center">
                <XCircle className="mx-auto size-6 text-muted-foreground" />
                <p className="mt-2 text-sm leading-relaxed text-foreground/90">{error}</p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <Button onClick={() => startScreening(resume)}>重新首筛</Button>
                  {errorAction === "settings" && (
                    <Button variant="outline" asChild>
                      <Link href="/settings">
                        <KeyRound className="size-4" /> 去设置检查
                      </Link>
                    </Button>
                  )}
                  {/* G1-3（设置包 crossNeeds）：配额用尽 → BYOK 自救从文字升级为跳设置页的按钮 */}
                  {typeof error === "string" && error.includes("今日首筛次数已用完") && (
                    <Button variant="outline" asChild>
                      <Link href="/settings">
                        <KeyRound className="size-4" /> 去开启 BYOK 不限次
                      </Link>
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <>
                {/* F4-1：全部 Agent 失败 → 保留 5 张错误卡，错误条加全局重试 */}
                {status === "error" && hasSlots && (
                  <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                    <p>{error}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Button size="sm" variant="outline" onClick={() => startScreening(resume)}>
                        <RefreshCw className="size-3.5" /> 再试一次
                      </Button>
                      {errorAction === "settings" && (
                        <Button size="sm" variant="ghost" asChild>
                          <Link href="/settings">
                            <KeyRound className="size-3.5" /> 去检查 Key
                          </Link>
                        </Button>
                      )}
                    </div>
                  </div>
                )}

                {/* F2-1：缓存命中透明化 + 强制重跑 */}
                {status === "done" && fromCache && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                    <span>
                      内容未变化 · 复用 {cachedAt ? fmtDateTime(cachedAt) : "上次"} 的结果
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => startScreening(resume, { force: true })}
                    >
                      <RefreshCw className="size-3.5" />
                      强制重跑{byokActive ? "" : "（消耗 1 次配额）"}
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
                        onRetry={retryAgent}
                        onLocateSuggestion={(sectionId) => {
                          if (!sectionId) return;
                          // I2-2：先关遮罩再定位——高亮 3.5s 从滚动发起计时，
                          // locate 对刚关闭的弹窗/隐藏页签自带轮询兜底；
                          // 移动端先切回编辑页签（与 CheckupPanel.locateIssue 同模式）
                          onOpenChange(false);
                          useEditor.getState().setMobileView("edit");
                          requestAnimationFrame(() => locateSection(sectionId));
                        }}
                      />
                    </motion.div>
                  ))}
                </div>
              </>
            )}

            {status === "done" && report && (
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
                    {/* F1-3：主 CTA 保持分享；次级「回去改，再来复检」；≥4/5 加导出 PDF 开投 */}
                    <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
                      <PencilLine className="size-4" /> 回去改，再来复检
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
                        导出 PDF，开投
                      </Button>
                    )}
                    <Button onClick={() => setShareOpen(true)}>
                      <Share2 className="size-4" /> 分享报告
                    </Button>
                  </div>
                </div>
                {stale && (
                  <p className="mt-1.5 text-center text-xs text-warning">
                    简历内容已变化，这份结果已过期——改完再战
                  </p>
                )}
                <p className="mt-2 text-center text-[11px] text-muted-foreground">
                  {AGENT_DISCLAIMER}
                </p>
              </div>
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
  );
}
