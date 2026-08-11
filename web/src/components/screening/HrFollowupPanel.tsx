"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, Loader2, MessageCircleQuestion, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { ModelTaskProgress } from "@/components/shared/ModelTaskProgress";
import { AGENTS } from "@/lib/agents";
import { useSettings } from "@/lib/settings";
import { runHrFollowup, type HrFollowup } from "@/lib/llm/advanced";
import type { Resume, ScreeningReport } from "@/lib/types";
import { HrAvatar } from "./HrAvatar";

function agentName(id: string): string {
  return AGENTS.find((agent) => agent.id === id)?.displayName ?? "HR";
}

export function HrFollowupPanel({
  resume,
  report,
  onBusyChange,
}: {
  resume: Resume;
  report: ScreeningReport;
  onBusyChange?: (busy: boolean) => void;
}) {
  const configured = useSettings((state) => state.byokEnabled && Boolean(state.apiKey.trim()));
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState<2 | 3 | null>(null);
  const [round2, setRound2] = useState<HrFollowup[]>([]);
  const [round3, setRound3] = useState<HrFollowup[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef<AbortController | null>(null);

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
      setError(reason instanceof Error ? reason.message : "追问生成失败，请检查模型配置");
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

  return (
    <div className="mt-3 rounded-xl border border-primary/25 bg-primary/[0.035] p-3">
      <button type="button" onClick={() => setExpanded((value) => !value)} className="flex w-full items-center gap-2 text-left">
        <MessageCircleQuestion className="size-4 text-primary" />
        <span className="text-sm font-semibold">HR 第二轮 / 第三轮追问</span>
        <span className="flex-1" />
        {expanded ? <ChevronUp className="size-4 text-muted-foreground" /> : <ChevronDown className="size-4 text-muted-foreground" />}
      </button>

      {expanded && (
        <div className="mt-3 space-y-3">
          {loading && (
            <ModelTaskProgress
              label={`正在生成 HR 第 ${loading} 轮追问`}
              onCancel={cancelRun}
            />
          )}
          {!configured ? (
            <div className="rounded-lg border border-warning/30 bg-warning/10 p-3">
              <Badge variant="outline" className="text-warning">效果预览 · 未运行 AI</Badge>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                配置 API 后，五位 HR 会根据本轮首筛证据继续追问；你回答后，第三轮会先反馈再深挖。当前没有生成任何针对你的问题。
              </p>
              <Button size="sm" className="mt-3 w-full" asChild>
                <Link href="/settings#ai-config">配置 API 开始真实追问</Link>
              </Button>
            </div>
          ) : round2.length === 0 ? (
            <Button className="w-full" disabled={Boolean(loading)} onClick={() => void runRound(2)}>
              {loading === 2 ? <Loader2 className="size-4 animate-spin" /> : <MessageCircleQuestion className="size-4" />}
              进入第二轮追问
            </Button>
          ) : (
            <>
              {round2.map((item) => (
                <div key={item.agentId} className="rounded-lg border border-border bg-background p-3">
                  <div className="flex items-center gap-2">
                    <HrAvatar agentId={item.agentId} size={30} />
                    <div><p className="text-xs font-semibold">{agentName(item.agentId)}</p><p className="text-[10px] text-muted-foreground">考察：{item.intent}</p></div>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed">{item.question}</p>
                  <Textarea className="mt-2" rows={2} value={answers[item.agentId] ?? ""} onChange={(event) => setAnswers((current) => ({ ...current, [item.agentId]: event.target.value }))} placeholder="用真实事实回答；不知道也可以写“暂未覆盖”…" />
                </div>
              ))}

              {round3.length === 0 ? (
                <Button className="w-full" disabled={Boolean(loading) || round2.some((item) => !(answers[item.agentId] ?? "").trim())} onClick={() => void runRound(3)}>
                  {loading === 3 ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                  提交回答，进入第三轮
                </Button>
              ) : (
                <div className="space-y-2 border-t border-border pt-3">
                  <p className="text-xs font-semibold text-primary">第三轮深挖</p>
                  {round3.map((item) => (
                    <div key={item.agentId} className="rounded-lg bg-muted/50 p-3 text-xs">
                      <p className="font-semibold">{agentName(item.agentId)}</p>
                      {item.feedback && <p className="mt-1 text-muted-foreground">反馈：{item.feedback}</p>}
                      <p className="mt-1 leading-relaxed">追问：{item.question}</p>
                      <p className="mt-1 text-[10px] text-primary">考察：{item.intent}</p>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
          {error && <p className="rounded bg-destructive/10 p-2 text-xs text-destructive">{error}</p>}
        </div>
      )}
    </div>
  );
}
