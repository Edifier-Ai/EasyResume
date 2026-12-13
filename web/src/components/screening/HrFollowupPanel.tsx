"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ChevronDown,
  ChevronUp,
  Copy,
  KeyRound,
  Loader2,
  MessageCircleQuestion,
  Send,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { ModelTaskProgress } from "@/components/shared/ModelTaskProgress";
import { useGlobalAiConfig } from "@/components/settings/GlobalAiConfigProvider";
import { AGENTS } from "@/lib/agents";
import { PREVIEW_MODE_LABEL } from "@/lib/copy";
import { useSettings } from "@/lib/settings";
import { runHrFollowup, type HrFollowup } from "@/lib/llm/advanced";
import { resumeToPromptText } from "@/lib/llm/client";
import { getFollowupSession, saveFollowupSession } from "@/lib/db";
import { copyToClipboard } from "@/lib/share";
import type { Resume, ScreeningReport } from "@/lib/types";
import { HrAvatar } from "./HrAvatar";

function agentName(id: string): string {
  return AGENTS.find((agent) => agent.id === id)?.displayName ?? "招聘视角";
}

function buildOfflineFollowupPrompt(resume: Resume, report: ScreeningReport): string {
  const safeResume = resumeToPromptText(resume);
  const summaryLines = report.results.map(
    (item) => `- ${agentName(item.agentId)}（${item.firstImpressionScore} 分）：${item.roast}｜建议：${item.suggestion.text}`
  );
  return [
    "请扮演以下 5 种招聘视角面试官，结合已脱敏的简历与首筛要点，为每位视角提出 1 个深入追问（不重复考察点）：",
    "- 优先追问角色边界、决策过程、方法、范围、产出与协作，不诱导编造数字。",
    "- 每道题引用一段简历原文并用「」标出，同时写明考察意图。",
    "",
    "=== 首筛要点 ===",
    ...summaryLines,
    "",
    "=== 简历内容（已脱敏） ===",
    safeResume,
  ].join("\n");
}

export function HrFollowupPanel({
  resume,
  report,
  onBusyChange,
  onSendToCoach,
}: {
  resume: Resume;
  report: ScreeningReport;
  onBusyChange?: (busy: boolean) => void;
  /** 第三轮追问结束后，把真实问答收获带入 AI 简历陪练整理成可写回的简历修改建议 */
  onSendToCoach?: (qaSummary: string) => void;
}) {
  const configured = useSettings(
    (state) => state.byokEnabled && Boolean(state.apiKey.trim())
  );
  const { openAiConfig } = useGlobalAiConfig();
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState<2 | 3 | null>(null);
  const [round2, setRound2] = useState<HrFollowup[]>([]);
  const [round3, setRound3] = useState<HrFollowup[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const hydratedRef = useRef(false);
  const requestRef = useRef<AbortController | null>(null);

  // 从本机存储恢复当前首筛报告的二/三轮追问记录（关窗/刷新不丢失）
  useEffect(() => {
    let alive = true;
    hydratedRef.current = false;
    getFollowupSession(report.id)
      .then((session) => {
        if (!alive) return;
        if (session) {
          setRound2(session.round2);
          setRound3(session.round3);
          setAnswers(session.answers);
          if (session.round2.length > 0) setExpanded(true);
        } else {
          setRound2([]);
          setRound3([]);
          setAnswers({});
        }
        hydratedRef.current = true;
      })
      .catch(() => {
        if (alive) hydratedRef.current = true;
      });
    return () => {
      alive = false;
    };
  }, [report.id]);

  // 防抖持久化二/三轮追问与作答到当前浏览器本地
  useEffect(() => {
    if (!hydratedRef.current) return;
    if (round2.length === 0 && round3.length === 0 && Object.keys(answers).length === 0) {
      return;
    }
    const timer = window.setTimeout(() => {
      saveFollowupSession({
        reportId: report.id,
        resumeId: resume.id,
        round2,
        round3,
        answers,
        updatedAt: new Date().toISOString(),
      }).catch(() => {});
    }, 400);
    return () => window.clearTimeout(timer);
  }, [answers, report.id, resume.id, round2, round3]);

  useEffect(() => {
    onBusyChange?.(Boolean(loading));
  }, [loading, onBusyChange]);

  useEffect(
    () => () => {
      requestRef.current?.abort();
      onBusyChange?.(false);
    },
    [onBusyChange]
  );

  const answeredCount = round2.filter((item) => Boolean((answers[item.agentId] ?? "").trim())).length;

  const runRound = async (round: 2 | 3) => {
    const controller = new AbortController();
    requestRef.current?.abort();
    requestRef.current = controller;
    setLoading(round);
    setError(null);
    try {
      const result = await runHrFollowup({
        resume,
        report,
        round,
        answers,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (round === 2) {
        setRound2(result);
        setRound3([]);
      } else {
        setRound3(result);
      }
    } catch (reason) {
      if (controller.signal.aborted) return;
      setError(reason instanceof Error ? reason.message : "追问生成失败，请检查个人 API 密钥与模型配置");
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setLoading(null);
      }
    }
  };

  const cancelRun = () => {
    requestRef.current?.abort();
    requestRef.current = null;
    setLoading(null);
    setError(null);
  };

  const buildWritebackPrompt = () => {
    const blocks = round2
      .filter((q2) => Boolean((answers[q2.agentId] ?? "").trim()))
      .map((q2) => {
        const q3 = round3.find((r) => r.agentId === q2.agentId);
        return [
          `【${agentName(q2.agentId)}】`,
          `二轮追问：${q2.question}`,
          `我的真实补充：${answers[q2.agentId].trim()}`,
          q3?.feedback ? `三轮反馈：${q3.feedback}` : "",
          q3?.question ? `三轮深挖：${q3.question}` : "",
        ]
          .filter(Boolean)
          .join("\n");
      });
    return `我刚完成了招聘视角二、三轮追问，以下是我在追问中补充的真实事实，请基于这些事实帮我整理成可直接写回简历对应条目的修改建议：\n\n${blocks.join("\n\n")}`;
  };

  const handleCopyWriteback = async () => {
    const ok = await copyToClipboard(buildWritebackPrompt());
    if (ok) toast.success("已复制追问收获，可直接粘贴进简历或 AI 简历陪练");
    else toast.error("复制失败");
  };

  const handleCopyOfflinePrompt = async () => {
    const ok = await copyToClipboard(buildOfflineFollowupPrompt(resume, report));
    if (ok) toast.success("已复制脱敏二轮追问提示词，可粘贴到常用 AI 工具");
    else toast.error("复制失败");
  };

  return (
    <div className="mt-3 rounded-xl border border-primary/25 bg-primary/[0.035] p-3.5 pb-4">
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
        className="flex w-full items-center gap-2 text-left"
      >
        <MessageCircleQuestion className="size-4 shrink-0 text-primary" />
        <span className="text-sm font-semibold">二轮 / 三轮深度追问</span>
        {round2.length > 0 && (
          <Badge variant="secondary" className="text-[11px]">
            {round3.length > 0 ? "已完成三轮" : `二轮 ${answeredCount}/${round2.length} 已答`}
          </Badge>
        )}
        <span className="flex-1" />
        {expanded ? (
          <ChevronUp className="size-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="size-4 text-muted-foreground" />
        )}
      </button>

      {expanded && (
        <div className="mt-3 space-y-3">
          {loading && (
            <ModelTaskProgress
              label={`正在生成第 ${loading} 轮追问`}
              onCancel={cancelRun}
            />
          )}
          {!configured ? (
            <div className="space-y-2.5 rounded-lg border border-warning/30 bg-warning/10 p-3">
              <Badge variant="outline" className="border-warning/40 text-[11px] text-warning">
                {PREVIEW_MODE_LABEL}
              </Badge>
              <p className="text-xs leading-relaxed text-muted-foreground">
                配置个人 API 密钥后，5 种招聘视角会根据本轮首筛证据发起二、三轮追问，并把你的真实补充整理回写简历。
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  className="flex-1 text-xs"
                  onClick={() =>
                    openAiConfig({
                      reason: "开启 5 种招聘视角二、三轮深度追问",
                      returnLabel: "返回首筛结果",
                    })
                  }
                >
                  <KeyRound className="size-3.5" /> 配置个人 API 密钥
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1 bg-background text-xs"
                  onClick={() => void handleCopyOfflinePrompt()}
                >
                  <Copy className="size-3.5" /> 复制脱敏追问提示词
                </Button>
              </div>
            </div>
          ) : round2.length === 0 ? (
            <Button
              className="w-full"
              disabled={Boolean(loading)}
              onClick={() => void runRound(2)}
            >
              {loading === 2 ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <MessageCircleQuestion className="size-4" />
              )}
              进入第二轮追问
            </Button>
          ) : (
            <>
              {round2.map((item) => (
                <div
                  key={item.agentId}
                  className="rounded-lg border border-border bg-background p-3"
                >
                  <div className="flex items-center gap-2">
                    <HrAvatar agentId={item.agentId} size={30} />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold">{agentName(item.agentId)}</p>
                      <p className="text-[11px] text-muted-foreground">
                        考察：{item.intent}
                      </p>
                    </div>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed">{item.question}</p>
                  <Textarea
                    className="mt-2 text-xs"
                    rows={2}
                    value={answers[item.agentId] ?? ""}
                    onChange={(event) =>
                      setAnswers((current) => ({
                        ...current,
                        [item.agentId]: event.target.value,
                      }))
                    }
                    placeholder="用真实事实回答（可挑选你最想打磨的 1–5 题作答，不必全填）…"
                  />
                </div>
              ))}

              {round3.length === 0 ? (
                <div className="space-y-1.5 pb-1">
                  <Button
                    className="w-full"
                    disabled={Boolean(loading) || answeredCount === 0}
                    onClick={() => void runRound(3)}
                  >
                    {loading === 3 ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Send className="size-4" />
                    )}
                    提交已答的 {answeredCount} 题，进入第三轮
                  </Button>
                  <p className="text-center text-xs text-muted-foreground">
                    回答任意 1 题即可进入第三轮；作答记录自动保存在当前浏览器本地，关闭窗口不丢失。
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 border-t border-border pt-3 pb-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-primary">第三轮深挖与反馈</p>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs"
                      disabled={Boolean(loading) || answeredCount === 0}
                      onClick={() => void runRound(3)}
                    >
                      重新提交三轮
                    </Button>
                  </div>
                  {round3.map((item) => (
                    <div key={item.agentId} className="rounded-lg bg-muted/50 p-3 text-xs">
                      <p className="font-semibold">{agentName(item.agentId)}</p>
                      {item.feedback && (
                        <p className="mt-1 text-muted-foreground">反馈：{item.feedback}</p>
                      )}
                      <p className="mt-1 leading-relaxed">追问：{item.question}</p>
                      <p className="mt-1 text-[11px] text-primary">考察：{item.intent}</p>
                    </div>
                  ))}

                  <div className="flex flex-wrap gap-2 pt-1">
                    {onSendToCoach && (
                      <Button
                        size="sm"
                        className="flex-1 text-xs"
                        onClick={() => onSendToCoach(buildWritebackPrompt())}
                      >
                        <Sparkles className="size-3.5" />
                        带入 AI 简历陪练整理修改建议
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-xs"
                      onClick={() => void handleCopyWriteback()}
                    >
                      <Copy className="size-3.5" /> 复制问答要点
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
          {error && (
            <p className="rounded-md bg-destructive/10 p-2.5 text-xs text-destructive">{error}</p>
          )}
        </div>
      )}
    </div>
  );
}
