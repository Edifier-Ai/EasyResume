"use client";

import { useEffect, useRef, useState } from "react";
import {
  BrainCircuit,
  Check,
  KeyRound,
  Loader2,
  MessageSquareText,
  SearchCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ModelTaskProgress } from "@/components/shared/ModelTaskProgress";
import { TextDiffView } from "@/components/shared/TextDiffView";
import { QuickAiConfigDialog } from "@/components/settings/QuickAiConfigDialog";
import { useSettings } from "@/lib/settings";
import { useEditor } from "@/lib/store";
import { rewriteStructuredHtmlForItem } from "@/lib/rewrite";
import { htmlToText } from "@/lib/richtext";
import {
  type ReviewSuggestionInput,
  useReviewSuggestions,
} from "@/lib/reviewSuggestions";
import { getCoachSession, saveCoachSession } from "@/lib/db";
import { useIsApplePlatform } from "@/lib/use-media";
import type { CheckupReport, Resume } from "@/lib/types";
import type { JdMatchResult } from "@/lib/checkup/jdMatch";
import {
  analyzeJdSemantic,
  chatResumeCoach,
  runDeepCheckup,
  type CoachMessage,
  type DeepCheckupResult,
  type JdSemanticResult,
  type SuggestedEdit,
} from "@/lib/llm/advanced";

const LEVEL_ZH: Record<"high" | "medium" | "low", string> = {
  high: "高",
  medium: "中",
  low: "低",
};

function editKey(edit: SuggestedEdit): string {
  return `${edit.sectionId}::${edit.itemId}::${edit.suggested}`;
}

function PreviewGate({ onOpenConfig }: { onOpenConfig: () => void }) {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-warning/30 bg-warning/10 p-4">
        <Badge variant="outline" className="border-warning/40 text-warning">
          需配置个人 API Key · 当前未运行 AI
        </Badge>
        <p className="mt-2 text-sm font-medium">
          配置你自己的模型 API 密钥后，即可对当前简历运行真实深度分析。
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          发送前会自动隐去邮箱、电话等联系方式；未配置时仅展示能力说明，不会虚构分数或改写简历。
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {[
          ["深度体检", "证据、影响、置信度、优先动作"],
          ["对话改写", "先追问事实，再给可审阅差异变更"],
          ["JD 语义分析", "必须项差距与针对性改写"],
        ].map(([title, detail]) => (
          <div key={title} className="rounded-lg border border-border bg-muted/30 p-3">
            <p className="text-xs font-semibold">{title}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{detail}</p>
          </div>
        ))}
      </div>
      <Button className="w-full" onClick={onOpenConfig}>
        <KeyRound className="size-4" /> 快捷配置 API，原地解锁真实分析
      </Button>
    </div>
  );
}

function EditCard({
  edit,
  applied,
  onMarkApplied,
}: {
  edit: SuggestedEdit;
  applied: boolean;
  onMarkApplied: (key: string) => void;
}) {
  const updateItemText = useEditor((state) => state.updateItemText);
  const undo = useEditor((state) => state.undo);
  const resumeId = useEditor((state) => state.resume?.id);
  const clearReviewItem = useReviewSuggestions((state) => state.clearItem);
  const location = useEditor((state) => {
    const sec = state.resume?.sections.find((s) => s.id === edit.sectionId);
    const itm = sec?.items.find((i) => i.id === edit.itemId);
    return {
      sectionTitle: sec?.title,
      itemHeading: itm?.heading,
      item: itm,
    };
  });
  const [verified, setVerified] = useState(false);

  const warnings = edit.warnings ?? ["这条建议来自旧会话，请重新生成或手动核实全部事实"];
  const currentText = location.item
    ? htmlToText(location.item.text).replace(/\s+/g, " ").trim()
    : "";
  // 已应用过的卡片切 Tab 回来不再误报「原文已变化/过期」
  const stale = !applied && (!location.item || currentText !== edit.baseText);
  const provenance = [location.sectionTitle, location.itemHeading].filter(Boolean).join(" · ");

  return (
    <div className="rounded-lg border border-primary/20 bg-primary/[0.04] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-primary">
          建议改写{provenance ? ` · ${provenance}` : ""}
        </p>
        {applied && (
          <Badge variant="secondary" className="text-[10px] text-success">
            <Check className="size-3" /> 已应用
          </Badge>
        )}
      </div>

      {/* 字词级 Diff 对比（原文 → 改写后） */}
      <div className="mt-2 rounded-md border border-border/70 bg-background/80 p-2.5 text-xs leading-relaxed">
        <p className="mb-1 text-[10px] text-muted-foreground">改动对比（红删绿增）</p>
        <TextDiffView before={edit.baseText} after={edit.suggested} />
      </div>

      <p className="mt-2 text-[11px] text-muted-foreground">改写理由：{edit.reason}</p>
      {edit.evidence && (
        <p className="mt-1.5 rounded bg-muted/60 p-2 text-[11px] text-muted-foreground">
          原文证据：{edit.evidence}
        </p>
      )}
      {warnings.length > 0 && !applied && (
        <div className="mt-2 rounded border border-warning/30 bg-warning/10 p-2 text-[11px] text-warning">
          <p className="font-medium">应用前必须核实</p>
          {warnings.map((warning) => (
            <p key={warning}>• {warning}</p>
          ))}
          <label className="mt-2 flex cursor-pointer items-start gap-2 text-foreground">
            <input
              type="checkbox"
              checked={verified}
              onChange={(event) => setVerified(event.target.checked)}
            />
            <span>我已确认建议中的经历、职责和数字都是真实的</span>
          </label>
        </div>
      )}
      {stale && (
        <p className="mt-2 rounded bg-warning/10 p-2 text-[11px] text-warning">
          生成建议后原文已被手动修改。为避免覆盖你的新编辑，请重新分析。
        </p>
      )}
      <Button
        size="sm"
        variant={applied ? "secondary" : "outline"}
        className="mt-2"
        disabled={applied || stale || (warnings.length > 0 && !verified)}
        onClick={() => {
          if (stale || applied) return;
          updateItemText(
            edit.sectionId,
            edit.itemId,
            rewriteStructuredHtmlForItem(edit.suggested)
          );
          if (resumeId) clearReviewItem(resumeId, edit.sectionId, edit.itemId);
          onMarkApplied(editKey(edit));
          toast.success("已应用这条改写", {
            action: {
              label: "撤销",
              onClick: () => undo(),
            },
          });
        }}
      >
        <Check className="size-3.5" />{" "}
        {applied ? "已应用" : warnings.length > 0 ? "核实后应用" : "确认并应用"}
      </Button>
    </div>
  );
}

function editSuggestions(edits: SuggestedEdit[]): ReviewSuggestionInput[] {
  return edits.map((edit, index) => ({
    id: `${edit.sectionId}:${edit.itemId}:${index}`,
    sectionId: edit.sectionId,
    itemId: edit.itemId,
    evidence: edit.evidence,
    message: edit.reason,
    suggested: edit.suggested,
    warnings: edit.warnings,
    isPreview: false,
    baseItemText: edit.baseText,
  }));
}

export function AiCoachDialog({
  resume,
  report,
  jdText,
  jdBaseline,
  open,
  onOpenChange,
  initialPrompt,
  onInitialPromptConsumed,
}: {
  resume: Resume;
  report: CheckupReport;
  jdText: string;
  jdBaseline: JdMatchResult | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 从 HR 三轮追问跳转带入的初始对话草稿 */
  initialPrompt?: string | null;
  onInitialPromptConsumed?: () => void;
}) {
  const enabled = useSettings(
    (state) => state.byokEnabled && Boolean(state.apiKey.trim())
  );
  const model = useSettings((state) => state.model);
  const isApple = useIsApplePlatform();
  const [active, setActive] = useState("checkup");
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deep, setDeep] = useState<DeepCheckupResult | null>(null);
  const [semantic, setSemantic] = useState<JdSemanticResult | null>(null);
  const [messages, setMessages] = useState<CoachMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [chatEdits, setChatEdits] = useState<SuggestedEdit[]>([]);
  const [appliedKeys, setAppliedKeys] = useState<string[]>([]);
  const [quickConfigOpen, setQuickConfigOpen] = useState(false);

  const replaceReviewSource = useReviewSuggestions((state) => state.replaceSource);
  const requestRef = useRef<AbortController | null>(null);
  const runIdRef = useRef(0);
  const hydratedRef = useRef(false);

  // 从 IndexedDB 恢复当前简历的 AI 陪练历史（关窗/刷新不丢失）
  useEffect(() => {
    let alive = true;
    hydratedRef.current = false;
    getCoachSession(resume.id)
      .then((session) => {
        if (!alive) return;
        if (session) {
          setDeep((session.deep as DeepCheckupResult | null) ?? null);
          setSemantic((session.semantic as JdSemanticResult | null) ?? null);
          setMessages(session.messages ?? []);
          setChatEdits((session.chatEdits as SuggestedEdit[]) ?? []);
          setAppliedKeys(session.appliedKeys ?? []);
        } else {
          setDeep(null);
          setSemantic(null);
          setMessages([]);
          setChatEdits([]);
          setAppliedKeys([]);
        }
        hydratedRef.current = true;
      })
      .catch(() => {
        if (alive) hydratedRef.current = true;
      });
    return () => {
      alive = false;
    };
  }, [resume.id]);

  // 防抖持久化陪练会话到 IndexedDB
  useEffect(() => {
    if (!hydratedRef.current) return;
    if (!deep && !semantic && messages.length === 0 && chatEdits.length === 0) return;
    const timer = window.setTimeout(() => {
      saveCoachSession({
        resumeId: resume.id,
        deep,
        semantic,
        messages,
        chatEdits,
        appliedKeys,
        updatedAt: new Date().toISOString(),
      }).catch(() => {});
    }, 400);
    return () => window.clearTimeout(timer);
  }, [appliedKeys, chatEdits, deep, messages, resume.id, semantic]);

  // 接收来自 HR 三轮追问的草稿并自动切到「对话改写」Tab
  useEffect(() => {
    if (!open || !initialPrompt) return;
    const timer = window.setTimeout(() => {
      setActive("chat");
      setDraft(initialPrompt);
      onInitialPromptConsumed?.();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialPrompt, onInitialPromptConsumed, open]);

  useEffect(
    () => () => {
      runIdRef.current += 1;
      requestRef.current?.abort();
    },
    []
  );

  useEffect(() => {
    replaceReviewSource(resume.id, "deep-checkup", editSuggestions(deep?.edits ?? []));
  }, [deep, replaceReviewSource, resume.id]);

  useEffect(() => {
    replaceReviewSource(resume.id, "coach", editSuggestions(chatEdits));
  }, [chatEdits, replaceReviewSource, resume.id]);

  useEffect(() => {
    replaceReviewSource(
      resume.id,
      "jd-semantic",
      editSuggestions(semantic?.rewrites ?? [])
    );
  }, [replaceReviewSource, resume.id, semantic]);

  const markApplied = (key: string) => {
    setAppliedKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
  };

  const run = async <T,>(
    name: string,
    fn: (signal: AbortSignal) => Promise<T>,
    done: (value: T) => void
  ) => {
    const runId = ++runIdRef.current;
    const controller = new AbortController();
    requestRef.current?.abort();
    requestRef.current = controller;
    setLoading(name);
    setError(null);
    try {
      const value = await fn(controller.signal);
      if (runId !== runIdRef.current || controller.signal.aborted) return;
      done(value);
    } catch (reason) {
      if (controller.signal.aborted || runId !== runIdRef.current) return;
      setError(reason instanceof Error ? reason.message : "调用失败，请检查模型配置后重试");
    } finally {
      if (runId === runIdRef.current) {
        requestRef.current = null;
        setLoading(null);
      }
    }
  };

  const cancelRun = () => {
    runIdRef.current += 1;
    requestRef.current?.abort();
    requestRef.current = null;
    setLoading(null);
    setError(null);
    toast.info("已取消本次分析，原文没有变化");
  };

  const handleOpenChange = (next: boolean) => {
    if (!next && loading) return;
    onOpenChange(next);
  };

  const sendMessage = () => {
    const text = draft.trim();
    if (!text || loading) return;
    const next: CoachMessage[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setDraft("");
    void run(
      "chat",
      (signal) => chatResumeCoach(resume, next, signal),
      (result) => {
        setMessages((current) => [
          ...current,
          { role: "assistant", content: result.message },
        ]);
        setChatEdits(result.edits);
      }
    );
  };

  const clearChat = () => {
    setMessages([]);
    setChatEdits([]);
    saveCoachSession({
      resumeId: resume.id,
      deep,
      semantic,
      messages: [],
      chatEdits: [],
      appliedKeys,
      updatedAt: new Date().toISOString(),
    }).catch(() => {});
    toast.info("已清空本份简历的对话记录");
  };

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          busy={Boolean(loading)}
          className="max-h-[88vh] overflow-y-auto sm:max-w-3xl"
        >
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2">
              <BrainCircuit className="size-5 text-primary" /> AI 简历陪练
              {enabled && <Badge variant="secondary">真实模型 · {model}</Badge>}
            </DialogTitle>
            <DialogDescription>
              本地规则提供稳定基线，模型负责语义理解；分析与对话记录自动保存在本机，任何改写都先审阅对比、再应用。
            </DialogDescription>
          </DialogHeader>

          {!enabled ? (
            <PreviewGate onOpenConfig={() => setQuickConfigOpen(true)} />
          ) : (
            <Tabs value={active} onValueChange={setActive}>
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="checkup">
                  <SearchCheck className="size-3.5" /> 深度体检
                </TabsTrigger>
                <TabsTrigger value="chat">
                  <MessageSquareText className="size-3.5" /> 对话改写
                </TabsTrigger>
                <TabsTrigger value="jd">
                  <Sparkles className="size-3.5" /> JD 语义
                </TabsTrigger>
              </TabsList>

              {error && (
                <p className="mt-3 rounded-lg bg-destructive/10 p-3 text-xs text-destructive">
                  {error}
                </p>
              )}

              {loading && (
                <div className="mt-3">
                  <ModelTaskProgress
                    label={
                      loading === "deep"
                        ? "正在等待模型完成深度体检"
                        : loading === "jd"
                          ? "正在等待模型完成 JD 语义分析"
                          : "正在结合简历与对话生成建议"
                    }
                    onCancel={cancelRun}
                  />
                </div>
              )}

              <TabsContent value="checkup" className="space-y-3 pt-2">
                <Button
                  className="w-full"
                  disabled={Boolean(loading)}
                  onClick={() =>
                    void run("deep", (signal) => runDeepCheckup(resume, report, signal), setDeep)
                  }
                >
                  {loading === "deep" ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <SearchCheck className="size-4" />
                  )}
                  {deep ? "重新深度体检" : "运行真实深度体检"}
                </Button>
                {deep && (
                  <div className="space-y-3">
                    <p className="rounded-lg bg-muted/50 p-3 text-sm leading-relaxed">
                      {deep.summary}
                    </p>
                    {deep.strengths.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-success">证据充分的优势</p>
                        <ul className="mt-1 space-y-1 text-xs text-muted-foreground">
                          {deep.strengths.map((item) => (
                            <li key={item}>• {item}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {deep.risks.map((risk, index) => (
                      <div
                        key={`${risk.title}-${index}`}
                        className="rounded-lg border border-border p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold">{risk.title}</p>
                          <Badge variant="outline">
                            置信度：{LEVEL_ZH[risk.confidence] ?? risk.confidence}
                          </Badge>
                        </div>
                        <p className="mt-1 text-muted-foreground">证据：{risk.evidence}</p>
                        <p className="mt-1">影响：{risk.impact}</p>
                        <p className="mt-1 text-primary">行动：{risk.action}</p>
                      </div>
                    ))}
                    {deep.priorityActions.length > 0 && (
                      <div className="rounded-lg bg-primary/[0.06] p-3">
                        <p className="text-xs font-semibold text-primary">优先动作</p>
                        <ol className="mt-1 space-y-1 text-xs">
                          {deep.priorityActions.map((item, i) => (
                            <li key={item}>
                              {i + 1}. {item}
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                    {deep.edits.map((edit) => {
                      const key = editKey(edit);
                      return (
                        <EditCard
                          key={key}
                          edit={edit}
                          applied={appliedKeys.includes(key)}
                          onMarkApplied={markApplied}
                        />
                      );
                    })}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="chat" className="space-y-3 pt-2">
                <div className="max-h-72 space-y-2 overflow-y-auto rounded-lg border border-border bg-muted/20 p-3">
                  {messages.length === 0 && (
                    <p className="text-xs text-muted-foreground">
                      例如：先问我 3 个问题，再帮我把项目经历改得更有说服力。
                    </p>
                  )}
                  {messages.map((message, index) => (
                    <div
                      key={index}
                      className={
                        message.role === "user"
                          ? "ml-8 whitespace-pre-wrap rounded-lg bg-primary p-2 text-xs text-primary-foreground"
                          : "mr-8 whitespace-pre-wrap rounded-lg bg-background p-2 text-xs leading-relaxed ring-1 ring-border"
                      }
                    >
                      {message.content}
                    </div>
                  ))}
                  {loading === "chat" && (
                    <p className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Loader2 className="size-3.5 animate-spin" /> 正在结合简历和对话思考…
                    </p>
                  )}
                </div>
                {chatEdits.map((edit) => {
                  const key = editKey(edit);
                  return (
                    <EditCard
                      key={key}
                      edit={edit}
                      applied={appliedKeys.includes(key)}
                      onMarkApplied={markApplied}
                    />
                  );
                })}
                <div className="flex gap-2">
                  <Textarea
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder="告诉陪练你的目标、真实数据或想改的部分…"
                    rows={3}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                        sendMessage();
                      }
                    }}
                  />
                  <Button
                    className="self-stretch"
                    disabled={!draft.trim() || Boolean(loading)}
                    onClick={sendMessage}
                  >
                    发送
                  </Button>
                </div>
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>
                    {isApple ? "⌘ + Enter" : "Ctrl + Enter"} 发送 · 对话已保存在本机，关窗不丢失
                  </span>
                  {messages.length > 0 && (
                    <button
                      type="button"
                      onClick={clearChat}
                      className="inline-flex items-center gap-1 hover:text-destructive"
                    >
                      <Trash2 className="size-3" /> 清空对话
                    </button>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="jd" className="space-y-3 pt-2">
                {!jdText.trim() ? (
                  <p className="rounded-lg bg-warning/10 p-3 text-xs text-warning">
                    请先在体检面板的“按 JD 匹配”中粘贴完整 JD。
                  </p>
                ) : (
                  <Button
                    className="w-full"
                    disabled={Boolean(loading)}
                    onClick={() =>
                      void run(
                        "jd",
                        (signal) => analyzeJdSemantic(resume, jdText, jdBaseline, signal),
                        setSemantic
                      )
                    }
                  >
                    {loading === "jd" ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Sparkles className="size-4" />
                    )}
                    {semantic ? "重新分析语义差距" : "运行真实 JD 语义分析"}
                  </Button>
                )}
                {semantic && (
                  <div className="space-y-3">
                    <div className="rounded-lg bg-muted/50 p-3">
                      <p className="text-2xl font-bold text-primary">{semantic.fitScore}</p>
                      <p className="mt-1 text-xs leading-relaxed">{semantic.summary}</p>
                    </div>
                    {semantic.gaps.map((gap, index) => (
                      <div
                        key={`${gap.requirement}-${index}`}
                        className="rounded-lg border border-border p-3 text-xs"
                      >
                        <div className="flex justify-between gap-2">
                          <p className="font-semibold">{gap.requirement}</p>
                          <Badge variant="outline">
                            优先级：{LEVEL_ZH[gap.priority] ?? gap.priority}
                          </Badge>
                        </div>
                        <p className="mt-1 text-muted-foreground">证据：{gap.evidence}</p>
                        <p className="mt-1 text-primary">建议：{gap.action}</p>
                      </div>
                    ))}
                    {semantic.rewrites.map((edit) => {
                      const key = editKey(edit);
                      return (
                        <EditCard
                          key={key}
                          edit={edit}
                          applied={appliedKeys.includes(key)}
                          onMarkApplied={markApplied}
                        />
                      );
                    })}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          )}
        </DialogContent>
      </Dialog>

      <QuickAiConfigDialog
        open={quickConfigOpen}
        onOpenChange={setQuickConfigOpen}
      />
    </>
  );
}
