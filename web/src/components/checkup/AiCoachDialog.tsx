"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BrainCircuit,
  Check,
  Copy,
  FileText,
  KeyRound,
  Languages,
  Loader2,
  MapPin,
  MessageSquareText,
  SearchCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ModelTaskProgress } from "@/components/shared/ModelTaskProgress";
import { useGlobalAiConfig } from "@/components/settings/GlobalAiConfigProvider";
import { AGENTS } from "@/lib/agents";
import { AI_COACH_BRAND_NAME, PREVIEW_MODE_LABEL } from "@/lib/copy";
import { useSettings } from "@/lib/settings";
import { useEditor } from "@/lib/store";
import { rewriteStructuredHtmlForItem } from "@/lib/rewrite";
import { htmlToText } from "@/lib/richtext";
import {
  normalizeReviewText,
  type ReviewSuggestionInput,
  useReviewSuggestions,
} from "@/lib/reviewSuggestions";
import { getCoachSession, saveCoachSession, saveResume } from "@/lib/db";
import { locateResumeTarget } from "@/lib/locate";
import { hashResumeContent } from "@/lib/schema";
import { copyToClipboard } from "@/lib/share";
import { useIsApplePlatform } from "@/lib/use-media";
import { DIMENSION_LABELS } from "@/lib/checkup/engine";
import { analyzeJdMatch, type JdMatchResult } from "@/lib/checkup/jdMatch";
import { resumeToPromptText } from "@/lib/llm/client";
import { redactPiiText } from "@/lib/llm/pii";
import {
  analyzeJdSemantic,
  APPLICATION_COPY_META,
  buildResumeTranslationPrompt,
  chatResumeCoach,
  generateApplicationCopy,
  runDeepCheckup,
  translateResumeBilingual,
  type ApplicationCopyKind,
  type ApplicationCopyResult,
  type CoachMessage,
  type DeepCheckupResult,
  type JdSemanticResult,
  type SuggestedEdit,
  type TranslatedResumeDraft,
  type TranslationDirection,
} from "@/lib/llm/advanced";
import type { CheckupReport, Resume, ResumeLanguage } from "@/lib/types";
import { ReviewRewriteCard } from "./ReviewRewriteCard";
import { cn } from "@/lib/utils";

export type CoachTabId = "checkup" | "chat" | "jd" | "copy" | "translate";

const LEVEL_ZH: Record<"high" | "medium" | "low", string> = {
  high: "高",
  medium: "中",
  low: "低",
};

const COPY_KINDS: readonly ApplicationCopyKind[] = [
  "boss_greeting",
  "cover_letter",
  "self_intro_60s",
  "email_body",
];

function editKey(edit: SuggestedEdit): string {
  return `${edit.sectionId}::${edit.itemId}::${edit.suggested}`;
}

function hashJdText(jd: string): string {
  const normalized = jd.replace(/\s+/g, "").trim();
  if (!normalized) return "";
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function buildOfflineDeepCheckupPrompt(resume: Resume, report: CheckupReport): string {
  const safeResume = resumeToPromptText(resume);
  const dimSummary = report.dimensions
    .map((d) => `${DIMENSION_LABELS[d.dimension] ?? d.dimension} ${d.score} 分`)
    .join("，");
  return [
    "请作为资深招聘顾问，对下方已脱敏的简历做一次深度体检：",
    "1. 评估求职目标与最近经历的匹配度；",
    "2. 指出最有说服力的 3 项亮点与最影响筛选的 3 项问题（均需引用简历原文）；",
    "3. 按改动收益从高到低列出修改建议，不编造简历中没有的经历或数字。",
    "",
    `本地体检得分：总分 ${report.total}（${dimSummary}）`,
    "",
    "=== 简历内容（已脱敏） ===",
    safeResume,
  ].join("\n");
}

function buildOfflineChatPrompt(resume: Resume, draft: string): string {
  const safeResume = resumeToPromptText(resume);
  const safeDraft = redactPiiText(draft.trim()).redactedText;
  return [
    "请帮我梳理并改写下方简历：如果某段经历缺少关键细节，请向我提问确认；事实清楚的段落直接给出修改前后对比（不编造数字，不把参与改成主导）。",
    safeDraft ? `\n我的需求：${safeDraft}` : "\n我的需求：请挑出最值得优先完善的 2–3 个问题问我，帮我改好主要经历。",
    "",
    "=== 简历内容（已脱敏） ===",
    safeResume,
  ].join("\n");
}

function buildOfflineJdPrompt(resume: Resume, jdText: string): string {
  const safeResume = resumeToPromptText(resume);
  const safeJd = redactPiiText(jdText.trim()).redactedText;
  return [
    "请对比下方已脱敏的简历与目标岗位 JD：",
    "1. 拆解岗位硬性要求、岗位职责与加分项；",
    "2. 列出简历中已体现的匹配点与尚未覆盖的要求；",
    "3. 仅针对已有经历给出贴合岗位的改写建议，缺少的技能只给补充方向、不虚构经历。",
    "",
    "=== 目标岗位 JD（已脱敏） ===",
    safeJd || "【请在此粘贴目标岗位 JD】",
    "",
    "=== 简历内容（已脱敏） ===",
    safeResume,
  ].join("\n");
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
  const updateBasics = useEditor((state) => state.updateBasics);
  const undo = useEditor((state) => state.undo);
  const resumeId = useEditor((state) => state.resume?.id);
  const clearReviewItem = useReviewSuggestions((state) => state.clearItem);
  const isSummaryEdit = edit.sectionId === "basics" && edit.itemId === "summary";
  const location = useEditor((state) => {
    if (isSummaryEdit) {
      return {
        sectionTitle: "基本信息",
        itemHeading: "个人简介",
        exists: Boolean(state.resume),
        currentRawText: state.resume
          ? htmlToText(state.resume.basics.summary || "").replace(/\s+/g, " ").trim()
          : "",
      };
    }
    const sec = state.resume?.sections.find((s) => s.id === edit.sectionId);
    const itm = sec?.items.find((i) => i.id === edit.itemId);
    return {
      sectionTitle: sec?.title,
      itemHeading: itm?.heading,
      exists: Boolean(itm),
      currentRawText: itm ? htmlToText(itm.text).replace(/\s+/g, " ").trim() : "",
    };
  });

  const warnings = edit.warnings ?? ["这条建议生成时间较早，替换前请确认内容与当前简历一致"];
  const stale =
    !applied &&
    (!location.exists ||
      normalizeReviewText(location.currentRawText) !== normalizeReviewText(edit.baseText));
  const provenance = [location.sectionTitle, location.itemHeading].filter(Boolean).join(" · ");

  return (
    <ReviewRewriteCard
      title={`建议改写${provenance ? ` · ${provenance}` : ""}`}
      before={edit.baseText}
      after={edit.suggested}
      isPreview={false}
      reason={edit.reason}
      evidence={edit.evidence}
      warnings={warnings}
      stale={stale}
      applied={applied}
      onApply={() => {
        if (stale || applied) return;
        if (isSummaryEdit) {
          updateBasics({ summary: edit.suggested });
        } else {
          updateItemText(
            edit.sectionId,
            edit.itemId,
            rewriteStructuredHtmlForItem(edit.suggested)
          );
          if (resumeId) clearReviewItem(resumeId, edit.sectionId, edit.itemId);
        }
        onMarkApplied(editKey(edit));
        toast.success("已替换到简历正文", {
          action: {
            label: "撤销",
            onClick: () => undo(),
          },
        });
      }}
    />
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

function NoKeyActionBox({
  featureName,
  description,
  promptLabel,
  onCopyPrompt,
  onConfigure,
  onReturnManual,
}: {
  featureName: string;
  description: string;
  promptLabel: string;
  onCopyPrompt: () => void;
  onConfigure: () => void;
  onReturnManual?: () => void;
}) {
  return (
    <div className="space-y-3 rounded-xl border border-warning/35 bg-warning/10 p-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className="border-warning/45 text-[11px] text-warning">
          {PREVIEW_MODE_LABEL}
        </Badge>
        <span className="text-xs font-semibold text-foreground">{featureName}</span>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" className="flex-1 text-xs" onClick={onConfigure}>
          <KeyRound className="size-3.5" /> 配置个人 API 密钥
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="flex-1 bg-background text-xs"
          onClick={onCopyPrompt}
        >
          <Copy className="size-3.5" /> {promptLabel}
        </Button>
        {onReturnManual && (
          <Button
            size="sm"
            variant="ghost"
            className="text-xs"
            onClick={onReturnManual}
          >
            按本地体检手动修改
          </Button>
        )}
      </div>
    </div>
  );
}

export function AiCoachDialog({
  resume,
  report,
  jdText: jdTextProp,
  jdBaseline: jdBaselineProp,
  open,
  onOpenChange,
  initialTab,
  initialPrompt,
  onInitialPromptConsumed,
}: {
  resume: Resume;
  report: CheckupReport;
  jdText?: string;
  jdBaseline?: JdMatchResult | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: CoachTabId;
  /** 从 HR 三轮追问跳转带入的初始对话草稿 */
  initialPrompt?: string | null;
  onInitialPromptConsumed?: () => void;
}) {
  const router = useRouter();
  const enabled = useSettings(
    (state) => state.byokEnabled && Boolean(state.apiKey.trim())
  );
  const model = useSettings((state) => state.model);
  const activeJdText = useEditor((state) => state.activeJdText);
  const setActiveJdText = useEditor((state) => state.setActiveJdText);
  const { openAiConfig } = useGlobalAiConfig();
  const isApple = useIsApplePlatform();

  const sharedJdText = activeJdText || jdTextProp || "";
  const localJdBaseline = useMemo(() => {
    if (sharedJdText.replace(/\s+/g, "").length < 30) return jdBaselineProp ?? null;
    return analyzeJdMatch(sharedJdText, resume);
  }, [jdBaselineProp, resume, sharedJdText]);

  const [active, setActive] = useState<CoachTabId>(initialTab ?? "checkup");
  const [loading, setLoading] = useState<string | null>(null);
  const [receivedChars, setReceivedChars] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [deep, setDeep] = useState<DeepCheckupResult | null>(null);
  const [deepResumeHash, setDeepResumeHash] = useState<string | undefined>(undefined);
  const [semantic, setSemantic] = useState<JdSemanticResult | null>(null);
  const [semanticResumeHash, setSemanticResumeHash] = useState<string | undefined>(undefined);
  const [semanticJdHash, setSemanticJdHash] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<CoachMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [chatEdits, setChatEdits] = useState<SuggestedEdit[]>([]);
  const [appliedKeys, setAppliedKeys] = useState<string[]>([]);

  const currentResumeHash = useMemo(() => hashResumeContent(resume), [resume]);
  const currentJdHash = useMemo(() => hashJdText(sharedJdText), [sharedJdText]);
  const deepStale = Boolean(deep && deepResumeHash && deepResumeHash !== currentResumeHash);
  const semanticStale = Boolean(
    semantic &&
      ((semanticResumeHash && semanticResumeHash !== currentResumeHash) ||
        (semanticJdHash && semanticJdHash !== currentJdHash))
  );

  // 求职配套文案状态
  const [copyKind, setCopyKind] = useState<ApplicationCopyKind>("boss_greeting");
  const [copyCompany, setCopyCompany] = useState(resume.targetCompany ?? "");
  const [copyRole, setCopyRole] = useState(resume.targetRole ?? resume.basics.label ?? "");
  const [copyAgentId, setCopyAgentId] = useState<string>("");
  const [copyResult, setCopyResult] = useState<ApplicationCopyResult | null>(null);

  // 中英双语翻译状态
  const [translateDirection, setTranslateDirection] =
    useState<TranslationDirection>("zh-to-en");
  const [translateOutputMode, setTranslateOutputMode] = useState<"single" | "bilingual">(
    "single"
  );
  const [translateRole, setTranslateRole] = useState(
    resume.targetRole ?? resume.basics.label ?? ""
  );
  const [translationDraft, setTranslationDraft] = useState<TranslatedResumeDraft | null>(
    null
  );
  const [savingTranslation, setSavingTranslation] = useState(false);

  const replaceReviewSource = useReviewSuggestions((state) => state.replaceSource);
  const requestRef = useRef<AbortController | null>(null);
  const runIdRef = useRef(0);
  const hydratedRef = useRef(false);

  // 从当前浏览器本地恢复当前简历的 AI 陪练历史（关窗/刷新不丢失）
  useEffect(() => {
    let alive = true;
    hydratedRef.current = false;
    getCoachSession(resume.id)
      .then((session) => {
        if (!alive) return;
        if (session) {
          setDeep((session.deep as DeepCheckupResult | null) ?? null);
          setDeepResumeHash(session.deepResumeHash);
          setSemantic((session.semantic as JdSemanticResult | null) ?? null);
          setSemanticResumeHash(session.semanticResumeHash);
          setSemanticJdHash(session.semanticJdHash);
          setMessages(session.messages ?? []);
          setChatEdits((session.chatEdits as SuggestedEdit[]) ?? []);
          setAppliedKeys(session.appliedKeys ?? []);
          if (session.jdText && !useEditor.getState().activeJdText) {
            setActiveJdText(session.jdText);
          }
        } else {
          setDeep(null);
          setDeepResumeHash(undefined);
          setSemantic(null);
          setSemanticResumeHash(undefined);
          setSemanticJdHash(undefined);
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
  }, [resume.id, setActiveJdText]);

  // 防抖持久化陪练会话与共享 JD 到当前浏览器本地
  useEffect(() => {
    if (!hydratedRef.current) return;
    if (
      !deep &&
      !semantic &&
      messages.length === 0 &&
      chatEdits.length === 0 &&
      !sharedJdText
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      saveCoachSession({
        resumeId: resume.id,
        deep,
        deepResumeHash,
        semantic,
        semanticResumeHash,
        semanticJdHash,
        jdText: sharedJdText,
        messages,
        chatEdits,
        appliedKeys,
        updatedAt: new Date().toISOString(),
      }).catch(() => {});
    }, 400);
    return () => window.clearTimeout(timer);
  }, [
    appliedKeys,
    chatEdits,
    deep,
    deepResumeHash,
    messages,
    resume.id,
    semantic,
    semanticJdHash,
    semanticResumeHash,
    sharedJdText,
  ]);

  // 接收初始标签页或来自 HR 追问的草稿（平滑切换，不叠多层弹窗）
  useEffect(() => {
    if (!open) return;
    if (initialPrompt) {
      const timer = window.setTimeout(() => {
        setActive("chat");
        setDraft(initialPrompt);
        onInitialPromptConsumed?.();
      }, 0);
      return () => window.clearTimeout(timer);
    }
    if (initialTab) {
      const timer = window.setTimeout(() => setActive(initialTab), 0);
      return () => window.clearTimeout(timer);
    }
  }, [initialPrompt, initialTab, onInitialPromptConsumed, open]);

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

  const openGlobalConfig = (reason: string) => {
    openAiConfig({ reason, returnLabel: "返回 AI 简历陪练" });
  };

  const copyPromptText = async (text: string, label = "脱敏提示词") => {
    const ok = await copyToClipboard(text);
    if (ok) toast.success(`已复制${label}，可粘贴到常用 AI 工具`);
    else toast.error("复制失败，请手动复制");
  };

  const run = async <T,>(
    name: string,
    fn: (signal: AbortSignal, onDelta: (delta: string) => void) => Promise<T>,
    done: (value: T) => void
  ) => {
    const runId = ++runIdRef.current;
    const controller = new AbortController();
    requestRef.current?.abort();
    requestRef.current = controller;
    setLoading(name);
    setReceivedChars(0);
    setError(null);
    const onDelta = (delta: string) => {
      if (runId !== runIdRef.current || controller.signal.aborted) return;
      setReceivedChars((prev) => prev + delta.length);
    };
    try {
      const value = await fn(controller.signal, onDelta);
      if (runId !== runIdRef.current || controller.signal.aborted) return;
      done(value);
    } catch (reason) {
      if (controller.signal.aborted || runId !== runIdRef.current) return;
      setError(
        reason instanceof Error ? reason.message : "调用失败，请检查个人 API 密钥与模型配置"
      );
    } finally {
      if (runId === runIdRef.current) {
        requestRef.current = null;
        setLoading(null);
        setReceivedChars(0);
      }
    }
  };

  const cancelRun = () => {
    runIdRef.current += 1;
    requestRef.current?.abort();
    requestRef.current = null;
    setLoading(null);
    setReceivedChars(0);
    setError(null);
    toast.info("已取消本次分析，简历原文未变化");
  };

  const locateFromCoach = (sectionId?: string, itemId?: string) => {
    if (!sectionId) return;
    onOpenChange(false);
    locateResumeTarget(
      sectionId,
      sectionId === "basics" ? undefined : itemId,
      sectionId === "basics" ? "summary" : undefined
    );
  };

  const sendPromptToChatTab = (promptText: string) => {
    setActive("chat");
    setDraft(promptText);
  };

  const handleOpenChange = (next: boolean) => {
    if (!next && (loading || savingTranslation)) return;
    onOpenChange(next);
  };

  const sendMessage = () => {
    const text = draft.trim();
    if (!text || loading || !enabled) return;
    const next: CoachMessage[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setDraft("");
    void run(
      "chat",
      (signal, onDelta) => chatResumeCoach(resume, next, { signal, onDelta }),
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
      deepResumeHash,
      semantic,
      semanticResumeHash,
      semanticJdHash,
      jdText: sharedJdText,
      messages: [],
      chatEdits: [],
      appliedKeys,
      updatedAt: new Date().toISOString(),
    }).catch(() => {});
    toast.info("已清空本份简历的对话记录");
  };

  const handleGenerateCopy = () => {
    void run(
      "copy",
      (signal) =>
        generateApplicationCopy({
          kind: copyKind,
          resume,
          jdText: sharedJdText || undefined,
          targetCompany: copyCompany.trim() || undefined,
          targetRole: copyRole.trim() || undefined,
          agentId: copyAgentId || undefined,
          signal,
        }),
      setCopyResult
    );
  };

  const resolvedTargetLang: ResumeLanguage =
    translateOutputMode === "bilingual"
      ? "bilingual"
      : translateDirection === "zh-to-en"
        ? "en"
        : "zh";

  const offlineTranslatePrompt = useMemo(
    () =>
      buildResumeTranslationPrompt({
        resume,
        direction: translateDirection,
        targetRole: translateRole.trim() || undefined,
        outputLanguage: resolvedTargetLang,
      }),
    [resolvedTargetLang, resume, translateDirection, translateRole]
  );

  const handleTranslate = () => {
    void run(
      "translate",
      (signal) =>
        translateResumeBilingual({
          resume,
          direction: translateDirection,
          targetRole: translateRole.trim() || undefined,
          outputLanguage: resolvedTargetLang,
          signal,
        }),
      setTranslationDraft
    );
  };

  const handleSaveTranslatedResume = async (openNow: boolean) => {
    const nextResume = translationDraft?.translatedResume;
    if (!nextResume || savingTranslation) return;
    setSavingTranslation(true);
    try {
      await saveResume(nextResume);
      toast.success(
        openNow
          ? "已生成译本并切换到新版本"
          : "译本已保存到「我的简历」，随时可切换查看"
      );
      if (openNow) {
        onOpenChange(false);
        router.push(`/editor/${nextResume.id}`);
      }
    } catch {
      toast.error("保存译本失败，请稍后重试");
    } finally {
      setSavingTranslation(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        busy={Boolean(loading) || savingTranslation}
        className="max-h-[88vh] overflow-y-auto sm:max-w-3xl"
      >
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            <BrainCircuit className="size-5 text-primary" /> {AI_COACH_BRAND_NAME}
            {enabled ? (
              <Badge variant="secondary" className="text-[11px]">
                真实模型 · {model}
              </Badge>
            ) : (
              <Badge variant="outline" className="border-warning/45 text-[11px] text-warning">
                {PREVIEW_MODE_LABEL}
              </Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        <Tabs
          value={active}
          onValueChange={(value) => setActive(value as CoachTabId)}
        >
          <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-5">
            <TabsTrigger value="checkup" className="text-xs">
              <SearchCheck className="size-3.5" /> 深度体检
            </TabsTrigger>
            <TabsTrigger value="chat" className="text-xs">
              <MessageSquareText className="size-3.5" /> 对话改写
            </TabsTrigger>
            <TabsTrigger value="jd" className="text-xs">
              <Sparkles className="size-3.5" /> JD 语义
            </TabsTrigger>
            <TabsTrigger value="copy" className="text-xs">
              <FileText className="size-3.5" /> 求职文案
            </TabsTrigger>
            <TabsTrigger value="translate" className="text-xs">
              <Languages className="size-3.5" /> 双语翻译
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
                    ? "正在运行深度体检"
                    : loading === "jd"
                      ? "正在运行 JD 语义分析"
                      : loading === "copy"
                        ? `正在生成${APPLICATION_COPY_META[copyKind].label}`
                        : loading === "translate"
                          ? "正在生成双语译本"
                          : "正在结合简历与对话生成建议"
                }
                receivedChars={receivedChars}
                onCancel={cancelRun}
              />
            </div>
          )}

          {/* Tab 1：深度体检 */}
          <TabsContent value="checkup" className="space-y-3 pt-2">
            {!enabled ? (
              <NoKeyActionBox
                featureName="深度体检"
                description="配置个人 API 密钥后，可通读整份简历，检查岗位方向是否匹配、经历写得有没有说服力；也可复制脱敏提示词到常用 AI 工具使用。"
                promptLabel="复制脱敏体检提示词"
                onCopyPrompt={() =>
                  void copyPromptText(
                    buildOfflineDeepCheckupPrompt(resume, report),
                    "体检提示词"
                  )
                }
                onConfigure={() => openGlobalConfig("开启 AI 深度体检")}
                onReturnManual={() => onOpenChange(false)}
              />
            ) : (
              <Button
                className="w-full"
                disabled={Boolean(loading)}
                onClick={() => {
                  const snapshotHash = currentResumeHash;
                  void run(
                    "deep",
                    (signal, onDelta) =>
                      runDeepCheckup(resume, report, {
                        signal,
                        onDelta,
                        jdText: sharedJdText || undefined,
                      }),
                    (result) => {
                      setDeep(result);
                      setDeepResumeHash(snapshotHash);
                    }
                  );
                }}
              >
                {loading === "deep" ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <SearchCheck className="size-4" />
                )}
                {deep ? "重新运行深度体检" : "运行深度体检"}
              </Button>
            )}

            {deep && (
              <div className="space-y-3">
                {deepStale && (
                  <div className="flex items-center gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning">
                    <AlertTriangle className="size-3.5 shrink-0" />
                    <span>简历内容已更新，以下为上次深度体检结果，建议重新运行获取最新分析。</span>
                  </div>
                )}
                <p className="rounded-lg bg-muted/50 p-3 text-sm leading-relaxed">
                  {deep.summary}
                </p>
                {deep.strengths.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-success">简历亮点</p>
                    <ul className="mt-1 space-y-1 text-xs text-muted-foreground">
                      {deep.strengths.map((item, idx) => (
                        <li key={`${idx}-${item}`}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {deep.risks.map((risk, index) => (
                  <div
                    key={`${risk.title}-${index}`}
                    className="rounded-lg border border-border p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-semibold">{risk.title}</p>
                        {risk.kind === "missing" && (
                          <Badge variant="secondary" className="text-[11px]">
                            信息缺失
                          </Badge>
                        )}
                      </div>
                      <Badge variant="outline" className="text-[11px]">
                        把握度：{LEVEL_ZH[risk.confidence] ?? risk.confidence}
                      </Badge>
                    </div>
                    <p className="mt-1 text-muted-foreground">对应原文：{risk.evidence}</p>
                    <p className="mt-1">影响：{risk.impact}</p>
                    <p className="mt-1 text-primary">改法：{risk.action}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {risk.sectionId && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-[11px]"
                          onClick={() => locateFromCoach(risk.sectionId, risk.itemId)}
                        >
                          <MapPin className="size-3" /> 定位原文
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-[11px]"
                        onClick={() =>
                          sendPromptToChatTab(
                            `深度体检指出「${risk.title}」（建议：${risk.action}）。请针对这个问题向我提问补充事实，再给一版不夸大的改写。`
                          )
                        }
                      >
                        <MessageSquareText className="size-3" /> 带入对话改写
                      </Button>
                    </div>
                  </div>
                ))}
                {deep.priorityActions.length > 0 && (
                  <div className="rounded-lg bg-primary/[0.06] p-3">
                    <p className="text-xs font-semibold text-primary">优先修改顺序</p>
                    <ol className="mt-1 space-y-1 text-xs">
                      {deep.priorityActions.map((item, i) => (
                        <li key={`${i}-${item}`}>
                          {i + 1}. {item}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
                {deep.edits.map((edit, idx) => {
                  const key = editKey(edit);
                  return (
                    <EditCard
                      key={`${idx}-${key}`}
                      edit={edit}
                      applied={appliedKeys.includes(key)}
                      onMarkApplied={markApplied}
                    />
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* Tab 2：对话改写 */}
          <TabsContent value="chat" className="space-y-3 pt-2">
            {!enabled && (
              <NoKeyActionBox
                featureName="对话改写"
                description="配置个人 API 密钥后，可通过一问一答补齐项目细节并生成对比改写稿；也可在下方输入想法后复制提示词到外部 AI 工具。"
                promptLabel="复制提示词"
                onCopyPrompt={() =>
                  void copyPromptText(
                    buildOfflineChatPrompt(resume, draft),
                    "对话提示词"
                  )
                }
                onConfigure={() => openGlobalConfig("开启多轮对话改写")}
              />
            )}

            <div className="max-h-72 space-y-2 overflow-y-auto rounded-lg border border-border bg-muted/20 p-3">
              {messages.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  例如：帮我看看项目经历哪里缺少细节，向我提问后再给一版改写。
                </p>
              )}
              {messages.map((message, index) => (
                <div
                  key={index}
                  className={
                    message.role === "user"
                      ? "ml-8 whitespace-pre-wrap rounded-lg bg-primary p-2.5 text-xs text-primary-foreground"
                      : "mr-8 whitespace-pre-wrap rounded-lg bg-background p-2.5 text-xs leading-relaxed ring-1 ring-border"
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
            {chatEdits.map((edit, idx) => {
              const key = editKey(edit);
              return (
                <EditCard
                  key={`${idx}-${key}`}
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
                placeholder="输入目标岗位、补充项目数据，或指定想改的那段经历…"
                rows={3}
                className="text-xs"
                onKeyDown={(event) => {
                  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                    sendMessage();
                  }
                }}
              />
              {enabled ? (
                <Button
                  className="self-stretch"
                  disabled={!draft.trim() || Boolean(loading)}
                  onClick={sendMessage}
                >
                  发送
                </Button>
              ) : (
                <Button
                  variant="outline"
                  className="self-stretch text-xs"
                  onClick={() =>
                    void copyPromptText(
                      buildOfflineChatPrompt(resume, draft),
                      "脱敏对话提示词"
                    )
                  }
                >
                  <Copy className="size-3.5" /> 复制提示词
                </Button>
              )}
            </div>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>
                {enabled
                  ? `${isApple ? "⌘ + Enter" : "Ctrl + Enter"} 发送`
                  : "配置个人 API 密钥后可在站内直接对话并替换改写稿"}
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

          {/* Tab 3：JD 语义分析 */}
          <TabsContent value="jd" className="space-y-3 pt-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="coach-jd-input" className="text-xs font-medium">
                  目标岗位要求（JD）
                </Label>
                {localJdBaseline && (
                  <Badge variant="secondary" className="text-[11px]">
                    关键词覆盖 {localJdBaseline.score}%（{localJdBaseline.matched.length}/
                    {localJdBaseline.jdKeywords.length}）
                  </Badge>
                )}
              </div>
              <Textarea
                id="coach-jd-input"
                value={sharedJdText}
                onChange={(event) => setActiveJdText(event.target.value)}
                placeholder="粘贴目标岗位的职责与任职要求"
                rows={4}
                className="text-xs leading-relaxed"
              />
            </div>

            {!enabled ? (
              <NoKeyActionBox
                featureName="JD 语义分析"
                description="上方已算出关键词覆盖率；配置个人 API 密钥后可拆解岗位硬性要求与加分项、找出漏写的能力点并给出改法，也可复制提示词到外部 AI 工具。"
                promptLabel="复制提示词"
                onCopyPrompt={() =>
                  void copyPromptText(
                    buildOfflineJdPrompt(resume, sharedJdText),
                    "岗位分析提示词"
                  )
                }
                onConfigure={() => openGlobalConfig("开启 JD 语义分析")}
              />
            ) : (
              <Button
                className="w-full"
                disabled={Boolean(loading) || sharedJdText.replace(/\s+/g, "").length < 30}
                onClick={() => {
                  const snapshotResumeHash = currentResumeHash;
                  const snapshotJdHash = currentJdHash;
                  void run(
                    "jd",
                    (signal, onDelta) =>
                      analyzeJdSemantic(resume, sharedJdText, localJdBaseline, {
                        signal,
                        onDelta,
                      }),
                    (result) => {
                      setSemantic(result);
                      setSemanticResumeHash(snapshotResumeHash);
                      setSemanticJdHash(snapshotJdHash);
                    }
                  );
                }}
              >
                {loading === "jd" ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Sparkles className="size-4" />
                )}
                {semantic ? "重新运行 JD 语义分析" : "运行 JD 语义分析"}
              </Button>
            )}

            {sharedJdText.trim().length > 0 && sharedJdText.replace(/\s+/g, "").length < 30 && (
              <p className="text-xs text-warning">
                JD 内容少于 30 字，请粘贴更完整的职责与任职要求后再分析。
              </p>
            )}

            {semantic && (
              <div className="space-y-3">
                {semanticStale && (
                  <div className="flex items-center gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning">
                    <AlertTriangle className="size-3.5 shrink-0" />
                    <span>简历或目标岗位 JD 已变动，以下为历史匹配结果，建议重新分析。</span>
                  </div>
                )}
                <div className="rounded-lg bg-muted/50 p-3">
                  <p className="text-2xl font-bold tabular-nums text-primary">
                    {semantic.fitScore}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed">{semantic.summary}</p>
                </div>
                {semantic.matchedStrengths.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-success">已体现的匹配点</p>
                    <ul className="mt-1 space-y-1 text-xs text-muted-foreground">
                      {semantic.matchedStrengths.map((item, idx) => (
                        <li key={`${idx}-${item}`}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {semantic.gaps.map((gap, index) => (
                  <div
                    key={`${gap.requirement}-${index}`}
                    className="rounded-lg border border-border p-3 text-xs"
                  >
                    <div className="flex justify-between gap-2">
                      <p className="font-semibold">{gap.requirement}</p>
                      <Badge variant="outline" className="text-[11px]">
                        优先级：{LEVEL_ZH[gap.priority] ?? gap.priority}
                      </Badge>
                    </div>
                    <p className="mt-1 text-muted-foreground">对应原文：{gap.evidence}</p>
                    <p className="mt-1 text-primary">改法：{gap.action}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {gap.sectionId && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-[11px]"
                          onClick={() => locateFromCoach(gap.sectionId, gap.itemId)}
                        >
                          <MapPin className="size-3" /> 定位原文
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-[11px]"
                        onClick={() =>
                          sendPromptToChatTab(
                            `目标 JD 要求「${gap.requirement}」，分析建议：${gap.action}。请先向我确认是否有对应真实经历，再帮我补充表达。`
                          )
                        }
                      >
                        <MessageSquareText className="size-3" /> 带入对话补证据
                      </Button>
                    </div>
                  </div>
                ))}
                {semantic.rewrites.map((edit, idx) => {
                  const key = editKey(edit);
                  return (
                    <EditCard
                      key={`${idx}-${key}`}
                      edit={edit}
                      applied={appliedKeys.includes(key)}
                      onMarkApplied={markApplied}
                    />
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* Tab 4：求职配套文案 */}
          <TabsContent value="copy" className="space-y-3 pt-2">
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {COPY_KINDS.map((kind) => {
                const meta = APPLICATION_COPY_META[kind];
                return (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => setCopyKind(kind)}
                    className={cn(
                      "rounded-lg border px-2.5 py-2 text-left transition-colors",
                      copyKind === kind
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <p className="text-xs font-semibold">{meta.label}</p>
                    <p className="mt-0.5 text-[11px] opacity-80">{meta.targetLength}</p>
                  </button>
                );
              })}
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="copy-company" className="text-xs">
                  目标公司 / 团队（可选）
                </Label>
                <Input
                  id="copy-company"
                  value={copyCompany}
                  onChange={(e) => setCopyCompany(e.target.value)}
                  placeholder="例：某互联网技术团队"
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="copy-role" className="text-xs">
                  目标岗位（可选）
                </Label>
                <Input
                  id="copy-role"
                  value={copyRole}
                  onChange={(e) => setCopyRole(e.target.value)}
                  placeholder="例：前端开发工程师"
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="copy-agent" className="text-xs">
                  参考招聘视角（可选）
                </Label>
                <select
                  id="copy-agent"
                  value={copyAgentId}
                  onChange={(e) => setCopyAgentId(e.target.value)}
                  className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">通用专业风格</option>
                  {AGENTS.map((agent) => (
                    <option key={agent.id} value={agent.id}>
                      {agent.displayName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <Button
              className="w-full"
              disabled={Boolean(loading)}
              onClick={handleGenerateCopy}
            >
              {loading === "copy" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <FileText className="size-4" />
              )}
              {enabled
                ? `生成${APPLICATION_COPY_META[copyKind].label}`
                : `生成${APPLICATION_COPY_META[copyKind].label}填空模板与提示词`}
            </Button>

            {copyResult && (
              <div className="space-y-2.5 rounded-xl border border-border bg-muted/20 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold">{copyResult.title}</p>
                  <Badge
                    variant={copyResult.isPreview ? "outline" : "secondary"}
                    className={cn(
                      "text-[11px]",
                      copyResult.isPreview && "border-warning/45 text-warning"
                    )}
                  >
                    {copyResult.modeLabel}
                  </Badge>
                </div>

                {copyResult.subject && (
                  <div className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-background px-2.5 py-2 text-xs">
                    <span className="min-w-0 flex-1 truncate">
                      <span className="text-muted-foreground">推荐主题：</span>
                      {copyResult.subject}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs"
                      onClick={() =>
                        void copyPromptText(copyResult.subject ?? "", "邮件主题")
                      }
                    >
                      <Copy className="size-3.5" /> 复制
                    </Button>
                  </div>
                )}

                <pre className="whitespace-pre-wrap rounded-lg border border-border/70 bg-background p-3 font-sans text-xs leading-relaxed text-foreground">
                  {copyResult.content}
                </pre>

                {copyResult.warnings.length > 0 && (
                  <div className="space-y-1 rounded-md border border-warning/30 bg-warning/10 p-2.5 text-xs text-warning">
                    {copyResult.warnings.map((w) => (
                      <p key={w}>• {w}</p>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="default"
                    className="text-xs"
                    onClick={() => void copyPromptText(copyResult.content, "文案正文")}
                  >
                    <Copy className="size-3.5" /> 复制文案
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-xs"
                    onClick={() =>
                      void copyPromptText(copyResult.promptToCopy, "提示词")
                    }
                  >
                    <Copy className="size-3.5" /> 复制提示词
                  </Button>
                  {copyResult.isPreview && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="text-xs"
                      onClick={() => openGlobalConfig("开启求职配套文案真实生成")}
                    >
                      <KeyRound className="size-3.5" /> 配置个人 API 密钥
                    </Button>
                  )}
                </div>
              </div>
            )}
          </TabsContent>

          {/* Tab 5：中英双语翻译 */}
          <TabsContent value="translate" className="space-y-3 pt-2">
            <div className="grid gap-2.5 sm:grid-cols-3">
              <div className="space-y-1">
                <span className="text-xs font-medium">翻译方向</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTranslateDirection("zh-to-en")}
                    className={cn(
                      "rounded-md border px-2 py-1.5 text-xs font-medium transition-colors",
                      translateDirection === "zh-to-en"
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground"
                    )}
                  >
                    中文 → 英文
                  </button>
                  <button
                    type="button"
                    onClick={() => setTranslateDirection("en-to-zh")}
                    className={cn(
                      "rounded-md border px-2 py-1.5 text-xs font-medium transition-colors",
                      translateDirection === "en-to-zh"
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground"
                    )}
                  >
                    英文 → 中文
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-xs font-medium">输出形态</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTranslateOutputMode("single")}
                    className={cn(
                      "rounded-md border px-2 py-1.5 text-xs font-medium transition-colors",
                      translateOutputMode === "single"
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground"
                    )}
                  >
                    单语译本
                  </button>
                  <button
                    type="button"
                    onClick={() => setTranslateOutputMode("bilingual")}
                    className={cn(
                      "rounded-md border px-2 py-1.5 text-xs font-medium transition-colors",
                      translateOutputMode === "bilingual"
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground"
                    )}
                  >
                    中英双语对照
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="translate-role" className="text-xs">
                  目标岗位术语参考（可选）
                </Label>
                <Input
                  id="translate-role"
                  value={translateRole}
                  onChange={(e) => setTranslateRole(e.target.value)}
                  placeholder="例：Senior Frontend Engineer"
                  className="h-8 text-xs"
                />
              </div>
            </div>

            <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              姓名、邮箱、电话与个人主页不会发给模型；翻译结果会保存为新简历副本，不覆盖当前原稿。
            </p>

            {!enabled ? (
              <NoKeyActionBox
                featureName="中英双语简历翻译"
                description="配置个人 API 密钥后可直接生成英文或中英双语简历副本；也可复制提示词到外部 AI 工具翻译。"
                promptLabel="复制提示词"
                onCopyPrompt={() =>
                  void copyPromptText(offlineTranslatePrompt.prompt, "翻译提示词")
                }
                onConfigure={() => openGlobalConfig("开启中英双语简历翻译")}
              />
            ) : (
              <Button
                className="w-full"
                disabled={Boolean(loading)}
                onClick={handleTranslate}
              >
                {loading === "translate" ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Languages className="size-4" />
                )}
                开始翻译并生成副本
              </Button>
            )}

            {translationDraft && !translationDraft.isPreview && (
              <div className="space-y-2.5 rounded-xl border border-border bg-muted/20 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold">翻译结果预览</p>
                  <Badge variant="secondary" className="text-[11px]">
                    {translationDraft.modeLabel}
                  </Badge>
                </div>
                <pre className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-lg border border-border/70 bg-background p-3 font-sans text-xs leading-relaxed">
                  {translationDraft.previewText}
                </pre>
                {translationDraft.warnings.length > 0 && (
                  <div className="space-y-1 rounded-md border border-warning/30 bg-warning/10 p-2.5 text-xs text-warning">
                    {translationDraft.warnings.map((w) => (
                      <p key={w}>• {w}</p>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {translationDraft.translatedResume && (
                    <>
                      <Button
                        size="sm"
                        className="text-xs"
                        disabled={savingTranslation}
                        onClick={() => void handleSaveTranslatedResume(true)}
                      >
                        {savingTranslation ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Check className="size-3.5" />
                        )}
                        保存为新版本并打开
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-xs"
                        disabled={savingTranslation}
                        onClick={() => void handleSaveTranslatedResume(false)}
                      >
                        仅保存到我的简历
                      </Button>
                    </>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-xs"
                    onClick={() =>
                      void copyPromptText(translationDraft.previewText, "译文文本")
                    }
                  >
                    <Copy className="size-3.5" /> 复制译文
                  </Button>
                </div>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
