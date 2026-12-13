"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ClipboardPaste,
  FileUp,
  FileJson,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  FileText,
  KeyRound,
  RefreshCw,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ChineseDatePicker } from "./ChineseDatePicker";
import { useGlobalAiConfig } from "@/components/settings/GlobalAiConfigProvider";
import {
  parseResumeByRules,
  enhanceResumeWithLlm,
  isResumeLlmEnabled,
  mergeParsedResumeResults,
  buildResumeFromParsed,
  type ParsedResume,
} from "@/lib/llm/parseResume";
import { LlmError } from "@/lib/llm/client";
import {
  extractPdfText,
  preloadPdfTextExtractor,
  type PdfTextProgress,
} from "@/lib/pdfExtract";
import { ocrPdf } from "@/lib/pdfOcr";
import {
  assertPdfFileSize,
  isAbortError,
  PDF_OCR_PAGE_MIN_CHARS,
  PdfLimitError,
} from "@/lib/pdfPolicy";
import { createResume, migrateResume, resumeDisplayName } from "@/lib/schema";
import { saveResume, restoreLocalBackup, isDbUnavailable } from "@/lib/db";
import {
  applyImportedResume,
  isFullBackupEnvelope,
  parseBackup,
  parseExternalResume,
  type ExternalImportFormat,
  type ImportMergeMode,
} from "@/lib/backup";
import { trackWorkspaceEvent } from "@/lib/workspaceEvents";
import { useEditor } from "@/lib/store";
import { htmlToText } from "@/lib/richtext";
import type { ContentItem, Resume, Section, TemplateId } from "@/lib/types";
import { cn } from "@/lib/utils";

type Stage = "input" | "parsing" | "preview";
type ActivityPhase = "pdf" | "ocr" | "llm" | "saving";

interface ImportActivity {
  phase: ActivityPhase;
  label: string;
  detail?: string;
  value?: number;
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** 在编辑器内打开时传入当前简历，开放「新建 / 覆盖 / 合并」选择 */
  targetResume?: Resume | null;
  /** 从空白草稿引导页打开时设为 true：复用当前空白草稿 ID 与已选模板 */
  reuseDraft?: boolean;
  /** 工作台新建流程选定模板后再导入时，保留所选模板 */
  preferredTemplateId?: TemplateId;
  /** 导入完成后额外回调（如刷新工作台列表） */
  onImported?: () => void;
}

const SECTION_LABEL: Record<string, string> = {
  work: "工作经历",
  project: "项目经历",
  education: "教育经历",
  skill: "专业技能",
  selfEvaluation: "自我评价",
  certificates: "证书与荣誉",
  custom: "自定义模块",
};

const FORMAT_LABELS: Record<ExternalImportFormat, string> = {
  "easy-resume": "Easy Resume JSON",
  "json-resume": "JSON Resume 标准格式",
  "linkedin-json": "LinkedIn JSON",
  "linkedin-text": "LinkedIn 导出文本",
};

const IMPORT_MODE_OPTIONS: ReadonlyArray<{
  mode: ImportMergeMode;
  label: string;
  desc: string;
}> = [
  { mode: "create", label: "新建简历", desc: "生成独立副本，不影响当前简历" },
  { mode: "overwrite", label: "覆盖当前简历", desc: "保留当前模板与排版，支持撤销" },
  { mode: "merge", label: "合并到当前简历", desc: "补齐空白字段并去重追加经历" },
];

const MAX_IMPORT_YEAR = new Date().getFullYear() + 6;

function ActivityProgress({
  activity,
  elapsedSeconds,
}: {
  activity: ImportActivity;
  elapsedSeconds?: number;
}) {
  const determinate = typeof activity.value === "number";
  const value = determinate
    ? Math.max(0, Math.min(100, Math.round(activity.value ?? 0)))
    : undefined;
  const elapsed = elapsedSeconds !== undefined ? ` · 已用时 ${elapsedSeconds} 秒` : "";

  return (
    <div className="w-full max-w-sm space-y-2">
      <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <span role="status" aria-live="polite">
          {activity.label}
        </span>
        <span className="shrink-0" aria-live="off">
          {value !== undefined ? `${value}%` : `处理中${elapsed}`}
        </span>
      </div>
      {value !== undefined ? (
        <Progress value={value} aria-label={activity.label} className="h-1.5" />
      ) : (
        <Progress indeterminate aria-label={activity.label} className="h-1.5" />
      )}
      {activity.detail && (
        <p className="text-center text-xs text-muted-foreground">{activity.detail}</p>
      )}
    </div>
  );
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function textToParagraphHtml(text: string): string {
  return text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join("");
}

function detectMissingFields(resume: Resume): string[] {
  const missing: string[] = [];
  if (!resume.basics.name?.trim()) missing.push("姓名");
  if (!resume.basics.email?.trim() && !resume.basics.phone?.trim()) missing.push("联系方式");
  if (resume.sections.every((s) => s.items.length === 0)) missing.push("主要经历");
  return missing;
}

function ImportModeRadioGroup({
  value,
  onChange,
  overwriteConfirmed,
  onOverwriteConfirmedChange,
  name,
}: {
  value: ImportMergeMode;
  onChange: (mode: ImportMergeMode) => void;
  overwriteConfirmed: boolean;
  onOverwriteConfirmedChange: (checked: boolean) => void;
  name: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="导入方式"
      className="space-y-2 rounded-lg border border-border bg-muted/30 p-3 text-xs"
    >
      <p className="font-medium text-foreground">导入方式</p>
      <div className="grid gap-1.5 sm:grid-cols-3">
        {IMPORT_MODE_OPTIONS.map((opt) => {
          const checked = value === opt.mode;
          return (
            <label
              key={opt.mode}
              className={cn(
                "flex cursor-pointer items-start gap-2 rounded-md border px-2.5 py-2 transition-colors",
                checked
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border bg-background/70 text-muted-foreground hover:border-primary/40 hover:text-foreground"
              )}
            >
              <input
                type="radio"
                name={name}
                value={opt.mode}
                checked={checked}
                onChange={() => onChange(opt.mode)}
                className="mt-0.5 size-3.5 accent-primary"
              />
              <span className="min-w-0">
                <span className="block font-medium text-foreground">{opt.label}</span>
                <span className="mt-0.5 block text-[11px] text-muted-foreground">
                  {opt.desc}
                </span>
              </span>
            </label>
          );
        })}
      </div>
      {value === "overwrite" && (
        <label className="mt-1 flex cursor-pointer items-center gap-2 text-destructive">
          <input
            type="checkbox"
            checked={overwriteConfirmed}
            onChange={(e) => onOverwriteConfirmedChange(e.target.checked)}
            className="size-3.5 accent-destructive"
          />
          <span>我确认用导入内容覆盖当前简历（保留当前模板，且可通过撤销恢复）</span>
        </label>
      )}
    </div>
  );
}

/**
 * 统一导入弹窗：支持粘贴文本、拖拽上传 PDF（含扫描件本地 OCR）、
 * Easy Resume JSON、JSON Resume 标准格式与 LinkedIn 导出导入。
 */
export function ImportResumeDialog({
  open,
  onOpenChange,
  targetResume,
  reuseDraft = false,
  preferredTemplateId,
  onImported,
}: Props) {
  const router = useRouter();
  const setActive = useEditor((s) => s.setActive);
  const { openAiConfig } = useGlobalAiConfig();

  const [stage, setStage] = useState<Stage>("input");
  const [tab, setTab] = useState<"paste" | "pdf" | "json">("paste");
  const [text, setText] = useState("");
  const [rawExtractedText, setRawExtractedText] = useState("");
  const [showRawEditor, setShowRawEditor] = useState(false);
  const [pdfName, setPdfName] = useState<string | null>(null);
  const [draggingPdf, setDraggingPdf] = useState(false);
  const [parsed, setParsed] = useState<ParsedResume | null>(null);
  const [externalFormat, setExternalFormat] = useState<ExternalImportFormat | null>(null);
  const [importMode, setImportMode] = useState<ImportMergeMode>(
    reuseDraft ? "overwrite" : "create"
  );
  const [overwriteConfirmed, setOverwriteConfirmed] = useState(false);
  const [usedOcr, setUsedOcr] = useState(false);
  const [ocrConfidence, setOcrConfidence] = useState<number | null>(null);
  const [lowConfidencePages, setLowConfidencePages] = useState<number[]>([]);
  const [importing, setImporting] = useState(false);
  const [enhancing, setEnhancing] = useState(false);
  const [enhancementMessage, setEnhancementMessage] = useState<string | null>(null);
  const [activity, setActivity] = useState<ImportActivity | null>(null);
  const [enhanceStartedAt, setEnhanceStartedAt] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const fileRef = useRef<HTMLInputElement>(null);
  const jsonFileRef = useRef<HTMLInputElement>(null);
  const mountedRef = useRef(true);
  const runIdRef = useRef(0);
  const runAbortRef = useRef<AbortController | null>(null);
  const busy = stage === "parsing" || enhancing || importing;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      runIdRef.current += 1;
      runAbortRef.current?.abort();
      runAbortRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!enhancing || enhanceStartedAt === null) return;
    const update = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - enhanceStartedAt) / 1000)));
    };
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [enhanceStartedAt, enhancing]);

  const invalidateRun = () => {
    runIdRef.current += 1;
    runAbortRef.current?.abort();
    runAbortRef.current = null;
  };

  const beginRun = () => {
    invalidateRun();
    const controller = new AbortController();
    const id = runIdRef.current;
    runAbortRef.current = controller;
    return { id, controller };
  };

  const isCurrentRun = (id: number) => mountedRef.current && runIdRef.current === id;

  const reset = () => {
    setStage("input");
    setText("");
    setRawExtractedText("");
    setShowRawEditor(false);
    setPdfName(null);
    setDraggingPdf(false);
    setParsed(null);
    setExternalFormat(null);
    setImportMode(reuseDraft ? "overwrite" : "create");
    setOverwriteConfirmed(false);
    setUsedOcr(false);
    setOcrConfidence(null);
    setLowConfidencePages([]);
    setImporting(false);
    setEnhancing(false);
    setEnhancementMessage(null);
    setActivity(null);
    setEnhanceStartedAt(null);
  };

  const close = (v: boolean) => {
    if (!v && busy) return;
    if (!v) {
      invalidateRun();
      reset();
    }
    onOpenChange(v);
  };

  const startEnhancement = (
    rawText: string,
    fallback: ParsedResume,
    runId: number,
    controller: AbortController
  ) => {
    if (!isResumeLlmEnabled() || !isCurrentRun(runId)) return;

    setEnhancing(true);
    setEnhancementMessage(null);
    setElapsedSeconds(0);
    setEnhanceStartedAt(Date.now());
    setActivity({
      phase: "llm",
      label: "AI 结构增强",
      detail: "本地结果已可预览微调；模型完成后会自动补充细节（联系方式已自动脱敏）",
    });

    void enhanceResumeWithLlm(rawText, { signal: controller.signal })
      .then((enhanced) => {
        if (!enhanced || controller.signal.aborted || !isCurrentRun(runId)) return;
        setParsed(mergeParsedResumeResults(fallback, enhanced));
        setEnhancementMessage("AI 结构增强已完成，预览已更新；本地已识别内容也已保留。");
      })
      .catch((err) => {
        if (controller.signal.aborted || !isCurrentRun(runId)) return;
        console.warn("[import] 智能结构增强失败，保留本地结果", err);
        const detail =
          err instanceof LlmError && err.kind === "http"
            ? "模型服务暂时不可用，已保留本地解析结果，可直接导入。"
            : "智能增强未完成，已保留本地解析结果，可直接导入。";
        setEnhancementMessage(detail);
        toast.warning("智能增强未完成", { description: detail });
      })
      .finally(() => {
        if (!isCurrentRun(runId)) return;
        if (runAbortRef.current === controller) runAbortRef.current = null;
        setEnhancing(false);
        setEnhanceStartedAt(null);
        setActivity(null);
      });
  };

  const showRulesThenEnhance = (
    rawText: string,
    runId: number,
    controller: AbortController
  ) => {
    try {
      setRawExtractedText(rawText);
      setExternalFormat(null);
      const fallback = parseResumeByRules(rawText);
      if (!isCurrentRun(runId) || controller.signal.aborted) return;
      setParsed(fallback);
      setStage("preview");
      setActivity(null);
      startEnhancement(rawText, fallback, runId, controller);
    } catch (err) {
      if (controller.signal.aborted || !isCurrentRun(runId)) return;
      console.warn("[import] 本地解析失败", err);
      setStage("input");
      setActivity(null);
      toast.error("这次没解析出来", {
        description: "内容可能太长或格式异常，换一段文本重试",
      });
    }
  };

  const openExternalPreview = (
    resume: Resume,
    format: ExternalImportFormat,
    rawText: string
  ) => {
    setRawExtractedText(rawText);
    setExternalFormat(format);
    setParsed({
      resume,
      confidence: 1,
      mode: "rules",
      missing: detectMissingFields(resume),
    });
    setStage("preview");
    setActivity(null);
  };

  const handleParsePaste = () => {
    if (!text.trim()) {
      toast.error("先贴点内容", { description: "把简历全文粘贴到上面的文本框" });
      return;
    }
    const run = beginRun();
    setEnhancementMessage(null);
    setUsedOcr(false);
    setOcrConfidence(null);
    setLowConfidencePages([]);

    const external = parseExternalResume(text);
    if (external) {
      openExternalPreview(external.resume, external.format, text);
      return;
    }

    showRulesThenEnhance(text, run.id, run.controller);
  };

  const handleReparseRaw = () => {
    if (!rawExtractedText.trim()) return;
    const run = beginRun();
    setEnhancementMessage(null);
    const external = parseExternalResume(rawExtractedText);
    if (external) {
      openExternalPreview(external.resume, external.format, rawExtractedText);
      toast.success(`已按 ${FORMAT_LABELS[external.format]} 重新解析`);
      return;
    }
    showRulesThenEnhance(rawExtractedText, run.id, run.controller);
    toast.success("已按编辑后的原文重新解析");
  };

  const prewarmPdf = () => {
    void preloadPdfTextExtractor().catch((error) => {
      console.warn("[import] PDF 解析器预热失败，将在选文件后重试", error);
    });
  };

  const processPdfFile = async (file: File) => {
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      toast.error("只支持 PDF", { description: "请上传 PDF 格式的简历文件" });
      return;
    }
    try {
      assertPdfFileSize(file);
    } catch (error) {
      if (error instanceof PdfLimitError) {
        toast.error("PDF 超出处理范围", { description: error.message });
        return;
      }
      throw error;
    }
    const run = beginRun();
    setPdfName(file.name);
    setStage("parsing");
    setUsedOcr(false);
    setOcrConfidence(null);
    setLowConfidencePages([]);
    setEnhancing(false);
    setEnhancementMessage(null);
    setEnhanceStartedAt(null);
    setActivity({
      phase: "pdf",
      label: "读取 PDF 文字层",
      detail: "正在加载本地 PDF 解析器",
      value: 0,
    });
    try {
      let pageTexts: readonly string[] = [];
      let rawText = await extractPdfText(
        file,
        (progress: PdfTextProgress) => {
          if (!isCurrentRun(run.id)) return;
          if (progress.pageTexts) pageTexts = progress.pageTexts;
          setActivity({
            phase: "pdf",
            label: progress.status,
            detail: `已完成 ${progress.completedPages}/${progress.totalPages} 页`,
            value: progress.progress * 100,
          });
        },
        run.controller.signal
      );
      if (!isCurrentRun(run.id) || run.controller.signal.aborted) return;
      if (
        rawText.replace(/\s+/g, "").length < PDF_OCR_PAGE_MIN_CHARS ||
        pageTexts.some((page) => page.replace(/\s+/g, "").length < PDF_OCR_PAGE_MIN_CHARS)
      ) {
        setUsedOcr(true);
        setActivity({
          phase: "ocr",
          label: "准备本地 OCR",
          detail: "首次使用需要下载并缓存中英文字库",
          value: 0,
        });
        const ocr = await ocrPdf(
          file,
          (progress) => {
            if (!isCurrentRun(run.id)) return;
            setActivity({
              phase: "ocr",
              label: progress.status,
              detail: `第 ${progress.page}/${progress.totalPages} 页`,
              value: progress.progress * 100,
            });
          },
          run.controller.signal,
          pageTexts
        );
        if (!isCurrentRun(run.id) || run.controller.signal.aborted) return;
        rawText = ocr.text;
        setOcrConfidence(ocr.averageConfidence);
        setLowConfidencePages(ocr.lowConfidencePages);
      }
      if (!rawText.trim()) {
        setStage("input");
        setActivity(null);
        toast.error("没读到文字", {
          description: "已尝试文字层和本地 OCR，仍未识别到内容。可换更清晰的 PDF 或改用粘贴文本。",
        });
        return;
      }
      showRulesThenEnhance(rawText, run.id, run.controller);
    } catch (err) {
      if (run.controller.signal.aborted || isAbortError(err) || !isCurrentRun(run.id)) return;
      console.warn("[import] PDF 提取失败", err);
      setStage("input");
      setActivity(null);
      toast.error("PDF 读取失败", {
        description:
          err instanceof PdfLimitError
            ? err.message
            : "文件可能已损坏、加密，或首次 OCR 字库下载失败。请检查网络后重试。",
      });
    }
  };

  const handlePdfInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) await processPdfFile(file);
  };

  const handlePdfDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDraggingPdf(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (file.name.toLowerCase().endsWith(".json")) {
      void processJsonFile(file);
      return;
    }
    void processPdfFile(file);
  };

  const commitImportedResume = async (
    incoming: Resume,
    mode: ImportMergeMode,
    sourceNote?: string
  ) => {
    const templateId = targetResume?.meta.templateId ?? preferredTemplateId ?? "classic";
    const baseExisting = targetResume ?? createResume(templateId);

    if (targetResume && (reuseDraft || mode === "overwrite")) {
      const applied = applyImportedResume(baseExisting, incoming, "overwrite");
      const finalResume: Resume = {
        ...applied,
        meta: {
          ...applied.meta,
          templateId: targetResume.meta.templateId,
          title:
            targetResume.meta.title?.trim() ||
            applied.meta.title?.trim() ||
            applied.basics.name?.trim() ||
            "未命名简历",
        },
      };
      setActive(finalResume);
      await saveResume(finalResume);
      void trackWorkspaceEvent("resume_imported");
      toast.success(`已导入到当前简历「${resumeDisplayName(finalResume)}」`, {
        description: sourceNote,
      });
      onImported?.();
      reset();
      onOpenChange(false);
      return;
    }

    if (targetResume && mode === "merge") {
      const combined = applyImportedResume(targetResume, incoming, "merge");
      setActive(combined);
      await saveResume(combined);
      void trackWorkspaceEvent("resume_imported");
      toast.success(`已合并到当前简历「${resumeDisplayName(combined)}」`, {
        description: sourceNote ?? "保留原有非空字段，新增内容已去重合并",
      });
      onImported?.();
      reset();
      onOpenChange(false);
      return;
    }

    const fresh = applyImportedResume(baseExisting, incoming, "create");
    await saveResume(fresh);
    void trackWorkspaceEvent("resume_imported");
    try {
      sessionStorage.setItem("er:skip-onboarding", fresh.id);
    } catch {
      // ignore
    }
    toast.success(`已导入为新简历「${resumeDisplayName(fresh)}」`, {
      description: sourceNote ?? "不影响已有简历",
    });
    onImported?.();
    reset();
    onOpenChange(false);
    router.push(`/editor/${fresh.id}`);
  };

  const processJsonFile = async (file: File) => {
    setImporting(true);
    try {
      const rawText = await file.text();
      const raw: unknown = JSON.parse(rawText);

      if (isFullBackupEnvelope(raw)) {
        const backup = parseBackup(raw);
        if (!backup || backup.resumes.length + backup.reports.length === 0) {
          throw new Error("无法识别的完整备份文件");
        }
        const restored = await restoreLocalBackup(backup);
        void trackWorkspaceEvent("resume_imported");
        toast.success(
          `已还原 ${restored.resumes} 份简历、${restored.reports} 份首筛报告`,
          restored.skipped > 0
            ? { description: `${restored.skipped} 条无效数据已跳过` }
            : undefined
        );
        onImported?.();
        reset();
        onOpenChange(false);
        return;
      }

      const external = parseExternalResume(raw);
      const fallbackBackup = !external ? parseBackup(raw) : null;
      const incoming = external?.resume ?? (fallbackBackup?.resumes[0] ? migrateResume(fallbackBackup.resumes[0]) : null);
      if (!incoming) {
        throw new Error("无法识别的 JSON 格式");
      }

      const format = external?.format ?? "easy-resume";
      if (targetResume && !reuseDraft && importMode === "overwrite" && !overwriteConfirmed) {
        openExternalPreview(incoming, format, rawText);
        return;
      }

      await commitImportedResume(
        incoming,
        reuseDraft ? "overwrite" : importMode,
        FORMAT_LABELS[format]
      );
    } catch {
      toast.error("无法读取这个 JSON 文件", {
        description: "支持 Easy Resume 导出、完整备份、JSON Resume 及 LinkedIn JSON",
      });
    } finally {
      setImporting(false);
    }
  };

  const handleJsonInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) await processJsonFile(file);
  };

  const cancelParsing = () => {
    if (stage !== "parsing") return;
    invalidateRun();
    setStage("input");
    setActivity(null);
    setEnhancing(false);
    setEnhanceStartedAt(null);
    toast.info("已取消本次解析");
  };

  const cancelEnhancement = () => {
    if (!enhancing) return;
    invalidateRun();
    setEnhancing(false);
    setEnhanceStartedAt(null);
    setActivity(null);
    setEnhancementMessage("已停止智能增强，当前本地解析结果仍可直接导入。");
  };

  const handleBack = () => {
    invalidateRun();
    setEnhancing(false);
    setEnhanceStartedAt(null);
    setActivity(null);
    setEnhancementMessage(null);
    setExternalFormat(null);
    setParsed(null);
    setStage("input");
  };

  const updateParsedBasics = (
    field: "name" | "label" | "email" | "phone" | "location",
    value: string
  ) => {
    setParsed((prev) => {
      if (!prev?.resume.basics) return prev;
      return {
        ...prev,
        resume: {
          ...prev.resume,
          basics: { ...prev.resume.basics, [field]: value },
        },
      };
    });
  };

  const updateParsedSection = (
    sectionIdx: number,
    updater: (s: Section) => Section
  ) => {
    setParsed((prev) => {
      if (!prev?.resume.sections) return prev;
      const sections = prev.resume.sections.map((s, i) =>
        i === sectionIdx ? updater(s) : s
      );
      return { ...prev, resume: { ...prev.resume, sections } };
    });
  };

  const updateParsedItem = (
    sectionIdx: number,
    itemIdx: number,
    patch: Partial<ContentItem>
  ) => {
    updateParsedSection(sectionIdx, (sec) => ({
      ...sec,
      items: sec.items.map((cand, idx) =>
        idx === itemIdx ? { ...cand, ...patch } : cand
      ),
    }));
  };

  const handleImport = async () => {
    if (!parsed || importing) return;
    if (
      targetResume &&
      !reuseDraft &&
      importMode === "overwrite" &&
      !overwriteConfirmed
    ) {
      toast.error("请先勾选覆盖确认");
      return;
    }

    const current = parsed;
    invalidateRun();
    setEnhancing(false);
    setEnhanceStartedAt(null);
    setImporting(true);
    setActivity({
      phase: "saving",
      label: "保存到本机",
      detail:
        reuseDraft || importMode === "overwrite"
          ? "正在写入当前简历…"
          : importMode === "merge"
            ? "正在合并到当前简历…"
            : "正在创建一份新的简历，不会覆盖已有内容",
    });

    try {
      const templateId =
        targetResume?.meta.templateId ?? preferredTemplateId ?? "classic";
      const incoming = migrateResume(
        buildResumeFromParsed(current, {
          templateId,
          existingId: targetResume && (reuseDraft || importMode === "overwrite") ? targetResume.id : undefined,
        })
      );
      const sourceNote = externalFormat
        ? FORMAT_LABELS[externalFormat]
        : current.mode === "rules"
          ? "本地规则解析 · 导入后可在编辑器中微调"
          : "已生成新简历";

      await commitImportedResume(
        incoming,
        reuseDraft ? "overwrite" : importMode,
        sourceNote
      );
    } catch (err) {
      console.warn("[import] 导入失败", err);
      toast.error("导入未成功", {
        description: isDbUnavailable(err) ? "本地存储暂不可用，稍后再试" : "请重试",
      });
      setImporting(false);
      setActivity(null);
    }
  };

  const b = parsed?.resume.basics;
  const sections = parsed?.resume.sections ?? [];
  const showModeSelector = Boolean(targetResume && !reuseDraft);

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        busy={busy}
        className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden sm:max-w-2xl"
      >
        <DialogHeader>
          <DialogTitle>导入简历</DialogTitle>
          <DialogDescription>
            {stage === "input" &&
              "支持粘贴全文、上传 PDF（含扫描件本地识别）、JSON Resume 与 LinkedIn 导出。"}
            {stage === "parsing" && "正在解析，请稍候…"}
            {stage === "preview" &&
              "可直接微调识别结果（含教育专业、学历与起止时间），再确认导入。"}
          </DialogDescription>
        </DialogHeader>

        {stage === "input" && (
          <Tabs
            value={tab}
            onValueChange={(v) => {
              const next = v as "paste" | "pdf" | "json";
              setTab(next);
              if (next === "pdf") prewarmPdf();
            }}
            className="min-h-0 overflow-hidden"
          >
            <TabsList>
              <TabsTrigger value="paste">
                <ClipboardPaste className="size-4" /> 粘贴文本
              </TabsTrigger>
              <TabsTrigger
                value="pdf"
                onPointerEnter={prewarmPdf}
                onFocus={prewarmPdf}
              >
                <FileUp className="size-4" /> 上传 PDF
              </TabsTrigger>
              <TabsTrigger value="json">
                <FileJson className="size-4" /> JSON 备份
              </TabsTrigger>
            </TabsList>

            <TabsContent
              value="paste"
              className="mt-4 min-h-0 space-y-3 overflow-y-auto pr-1"
            >
              <Textarea
                aria-label="旧简历全文"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="粘贴旧简历全文、LinkedIn 个人主页文本，或 JSON Resume / LinkedIn JSON…"
                className="field-sizing-fixed h-56 min-h-32 max-h-[40dvh] resize-none overflow-y-auto"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  开箱免费使用本地规则解析；配置个人 API 密钥后可叠加 AI 结构增强（发送前自动脱敏）。
                </span>
                {!isResumeLlmEnabled() && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      openAiConfig({
                        reason: "导入简历时叠加 AI 结构增强",
                        returnLabel: "返回导入弹窗",
                      })
                    }
                  >
                    <KeyRound className="size-3.5" /> 快捷配置 API
                  </Button>
                )}
              </div>
            </TabsContent>

            <TabsContent
              value="pdf"
              className="mt-4 min-h-0 space-y-3 overflow-y-auto pr-1"
            >
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDraggingPdf(true);
                }}
                onDragLeave={() => setDraggingPdf(false)}
                onDrop={handlePdfDrop}
                onPointerEnter={prewarmPdf}
                className={cn(
                  "flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-10 text-sm text-muted-foreground transition-colors",
                  draggingPdf
                    ? "border-primary bg-primary/5 text-foreground"
                    : "border-border hover:border-primary hover:text-foreground"
                )}
                onClick={() => fileRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    fileRef.current?.click();
                  }
                }}
              >
                <FileText className="size-8" aria-hidden />
                <span>
                  {pdfName
                    ? `已选：${pdfName}`
                    : draggingPdf
                      ? "松开即可开始解析 PDF"
                      : "点击选择或将 PDF 文件拖拽到这里"}
                </span>
                <span className="text-xs">
                  文字版直接提取 · 扫描版浏览器本地 OCR · 最多 20 MB / 20 页
                </span>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                tabIndex={-1}
                aria-hidden
                onChange={handlePdfInput}
              />
            </TabsContent>

            <TabsContent
              value="json"
              className="mt-4 min-h-0 space-y-3 overflow-y-auto pr-1"
            >
              {showModeSelector && (
                <ImportModeRadioGroup
                  name="json-import-mode"
                  value={importMode}
                  onChange={(mode) => {
                    setImportMode(mode);
                    setOverwriteConfirmed(false);
                  }}
                  overwriteConfirmed={overwriteConfirmed}
                  onOverwriteConfirmedChange={setOverwriteConfirmed}
                />
              )}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDraggingPdf(true);
                }}
                onDragLeave={() => setDraggingPdf(false)}
                onDrop={handlePdfDrop}
                onClick={() => jsonFileRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    jsonFileRef.current?.click();
                  }
                }}
                className={cn(
                  "flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-8 text-sm text-muted-foreground transition-colors",
                  draggingPdf
                    ? "border-primary bg-primary/5 text-foreground"
                    : "border-border hover:border-primary hover:text-foreground"
                )}
              >
                <FileJson className="size-8" aria-hidden />
                <span>点击选择或拖拽 JSON 文件</span>
                <span className="text-center text-xs">
                  支持 Easy Resume 备份、JSON Resume 标准格式与 LinkedIn 导出 JSON
                </span>
              </div>
              <input
                ref={jsonFileRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                tabIndex={-1}
                aria-hidden
                onChange={handleJsonInput}
              />
            </TabsContent>
          </Tabs>
        )}

        {stage === "parsing" && (
          <div className="flex flex-col items-center justify-center gap-3 py-14">
            <Loader2 className="size-8 animate-spin text-primary" aria-hidden />
            {activity ? (
              <ActivityProgress activity={activity} />
            ) : (
              <p className="text-sm text-muted-foreground">准备本地解析…</p>
            )}
          </div>
        )}

        {stage === "preview" && parsed && b && (
          <div className="max-h-[54vh] space-y-4 overflow-y-auto pr-1">
            {activity && (
              <div className="rounded-lg border border-primary/20 bg-primary/5 p-3">
                <ActivityProgress
                  activity={activity}
                  elapsedSeconds={activity.phase === "llm" ? elapsedSeconds : undefined}
                />
              </div>
            )}

            {enhancementMessage && !activity && (
              <p className="rounded-lg border border-border bg-muted/50 p-2 text-xs text-muted-foreground">
                {enhancementMessage}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={parsed.mode === "llm" ? "default" : "secondary"}>
                <Sparkles className="size-3" />
                {externalFormat
                  ? FORMAT_LABELS[externalFormat]
                  : parsed.mode === "llm"
                    ? "AI 结构解析"
                    : "本地规则解析"}
              </Badge>
              <Badge variant={parsed.confidence >= 0.6 ? "secondary" : "destructive"}>
                识别完整度 {Math.round(parsed.confidence * 100)}%
              </Badge>
              {parsed.missing.map((m) => (
                <Badge key={m} variant="destructive">
                  <AlertTriangle className="size-3" /> 缺 {m}
                </Badge>
              ))}
              {rawExtractedText && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="ml-auto h-7 px-2 text-xs"
                  onClick={() => setShowRawEditor((v) => !v)}
                >
                  {showRawEditor ? "收起原文" : "查看 / 编辑提取原文"}
                </Button>
              )}
            </div>

            {showRawEditor && (
              <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
                <Label htmlFor="raw-extracted-text" className="text-xs">
                  提取原文（可先修正识别错字或换行，再重新解析）
                </Label>
                <Textarea
                  id="raw-extracted-text"
                  rows={6}
                  value={rawExtractedText}
                  onChange={(e) => setRawExtractedText(e.target.value)}
                  className="text-xs leading-relaxed"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleReparseRaw}
                  disabled={enhancing}
                >
                  <RefreshCw className="size-3.5" /> 按编辑后的原文重新解析
                </Button>
              </div>
            )}

            {usedOcr && (
              <div className="rounded-lg border border-warning/30 bg-warning/10 p-2 text-xs leading-relaxed text-warning">
                <p>
                  扫描页已在浏览器本地 OCR
                  {ocrConfidence !== null ? `（文字识别平均清晰度 ${ocrConfidence}%）` : ""}。
                  表格和双栏布局仍可能造成顺序错乱，可直接修改下方字段或点右上角「查看 / 编辑提取原文」。
                </p>
                {lowConfidencePages.length > 0 && (
                  <p className="mt-1 font-medium">
                    第 {lowConfidencePages.join("、")} 页清晰度较低，建议对照原 PDF 逐项核对。
                  </p>
                )}
              </div>
            )}

            {/* 可直接微调的基础信息 */}
            <div className="space-y-2.5 rounded-lg border border-border p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border/60 pb-2 text-xs">
                <span className="font-semibold text-foreground">
                  {b.name || "未识别姓名"}
                  {b.label ? (
                    <span className="font-normal text-muted-foreground"> · {b.label}</span>
                  ) : null}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {[b.email, b.phone, b.location].filter(Boolean).join(" · ") ||
                    "可直接补充联系方式"}
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <Label className="text-[11px] text-muted-foreground">姓名</Label>
                  <Input
                    value={b.name}
                    onChange={(e) => updateParsedBasics("name", e.target.value)}
                    placeholder="未识别，可直接补充"
                    className="mt-1 h-8 text-xs"
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-muted-foreground">求职意向</Label>
                  <Input
                    value={b.label}
                    onChange={(e) => updateParsedBasics("label", e.target.value)}
                    placeholder="例：前端工程师"
                    className="mt-1 h-8 text-xs"
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-muted-foreground">邮箱</Label>
                  <Input
                    value={b.email}
                    onChange={(e) => updateParsedBasics("email", e.target.value)}
                    placeholder="选填"
                    className="mt-1 h-8 text-xs"
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-muted-foreground">电话</Label>
                  <Input
                    value={b.phone}
                    onChange={(e) => updateParsedBasics("phone", e.target.value)}
                    placeholder="选填"
                    className="mt-1 h-8 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* 可微调的模块与条目预览（含教育专业/学历/起止时间） */}
            <div className="space-y-2">
              {sections.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  未识别出任何模块，可直接编辑原文重新解析或导入后手动添加。
                </p>
              ) : (
                sections.map((s, sIdx) => (
                  <div key={s.id} className="space-y-2 rounded-lg border border-border p-3">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden />
                      <Input
                        value={s.title}
                        onChange={(e) =>
                          updateParsedSection(sIdx, (sec) => ({
                            ...sec,
                            title: e.target.value,
                          }))
                        }
                        aria-label="模块名称"
                        className="h-7 max-w-44 text-xs font-medium"
                      />
                      <span className="text-[11px] text-muted-foreground">
                        {SECTION_LABEL[s.type] ?? s.type} · {s.items.length} 条
                      </span>
                    </div>
                    <div className="space-y-2">
                      {s.items.map((it, iIdx) => {
                        const isEdu = s.type === "education";
                        const hasDates =
                          s.type === "education" ||
                          s.type === "work" ||
                          s.type === "project" ||
                          s.type === "custom";
                        const headerLine = isEdu
                          ? [it.heading, it.major, it.degree].filter(Boolean).join(" · ")
                          : [it.heading, it.subheading].filter(Boolean).join(" · ");

                        return (
                          <div
                            key={it.id}
                            className="space-y-2 rounded-md bg-muted/30 p-2.5"
                          >
                            {headerLine ? (
                              <p className="text-[11px] font-medium text-foreground/85">
                                {headerLine}
                              </p>
                            ) : null}

                            {isEdu ? (
                              <div className="space-y-1.5">
                                <Input
                                  value={it.heading ?? ""}
                                  onChange={(e) =>
                                    updateParsedItem(sIdx, iIdx, { heading: e.target.value })
                                  }
                                  placeholder="学校名称"
                                  aria-label="学校名称"
                                  className="h-7 text-xs"
                                />
                                <div className="grid gap-1.5 sm:grid-cols-3">
                                  <Input
                                    value={it.major ?? ""}
                                    onChange={(e) =>
                                      updateParsedItem(sIdx, iIdx, { major: e.target.value })
                                    }
                                    placeholder="专业"
                                    aria-label="专业"
                                    className="h-7 text-xs"
                                  />
                                  <Input
                                    value={it.degree ?? ""}
                                    onChange={(e) =>
                                      updateParsedItem(sIdx, iIdx, { degree: e.target.value })
                                    }
                                    placeholder="学历，例：本科"
                                    aria-label="学历"
                                    className="h-7 text-xs"
                                  />
                                  <Input
                                    value={it.gpa ?? ""}
                                    onChange={(e) =>
                                      updateParsedItem(sIdx, iIdx, { gpa: e.target.value })
                                    }
                                    placeholder="GPA（选填）"
                                    aria-label="GPA"
                                    className="h-7 text-xs"
                                  />
                                </div>
                              </div>
                            ) : (
                              <div className="grid gap-1.5 sm:grid-cols-2">
                                <Input
                                  value={it.heading ?? ""}
                                  onChange={(e) =>
                                    updateParsedItem(sIdx, iIdx, { heading: e.target.value })
                                  }
                                  placeholder="公司 / 学校 / 项目 / 奖项名称"
                                  className="h-7 text-xs"
                                />
                                <Input
                                  value={it.subheading ?? ""}
                                  onChange={(e) =>
                                    updateParsedItem(sIdx, iIdx, {
                                      subheading: e.target.value,
                                    })
                                  }
                                  placeholder="职位 / 角色（选填）"
                                  className="h-7 text-xs"
                                />
                              </div>
                            )}

                            {hasDates && (
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[11px] text-muted-foreground">开始</span>
                                  <ChineseDatePicker
                                    value={it.dates?.start ?? ""}
                                    onChange={(start) =>
                                      updateParsedItem(sIdx, iIdx, {
                                        dates: {
                                          ...it.dates,
                                          start: start || undefined,
                                        },
                                      })
                                    }
                                    onClear={() =>
                                      updateParsedItem(sIdx, iIdx, {
                                        dates: { ...it.dates, start: undefined },
                                      })
                                    }
                                    ariaLabel="开始时间"
                                    minYear={1970}
                                    maxYear={MAX_IMPORT_YEAR}
                                  />
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[11px] text-muted-foreground">结束</span>
                                  <ChineseDatePicker
                                    value={it.dates?.end ?? ""}
                                    onChange={(end) =>
                                      updateParsedItem(sIdx, iIdx, {
                                        dates: {
                                          ...it.dates,
                                          end: end || undefined,
                                        },
                                      })
                                    }
                                    onClear={() =>
                                      updateParsedItem(sIdx, iIdx, {
                                        dates: { ...it.dates, end: undefined },
                                      })
                                    }
                                    onPresentChange={(present) =>
                                      updateParsedItem(sIdx, iIdx, {
                                        dates: {
                                          ...it.dates,
                                          end: present ? "" : undefined,
                                        },
                                      })
                                    }
                                    ariaLabel="结束时间"
                                    allowPresent
                                    isPresent={it.dates?.end === ""}
                                    minYear={1970}
                                    maxYear={MAX_IMPORT_YEAR}
                                  />
                                </div>
                              </div>
                            )}

                            <Textarea
                              rows={2}
                              value={htmlToText(it.text)}
                              onChange={(e) =>
                                updateParsedItem(sIdx, iIdx, {
                                  text: textToParagraphHtml(e.target.value),
                                })
                              }
                              placeholder="条目正文（每行一段）"
                              className="min-h-12 text-xs leading-relaxed"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {showModeSelector && (
              <ImportModeRadioGroup
                name="preview-import-mode"
                value={importMode}
                onChange={(mode) => {
                  setImportMode(mode);
                  setOverwriteConfirmed(false);
                }}
                overwriteConfirmed={overwriteConfirmed}
                onOverwriteConfirmedChange={setOverwriteConfirmed}
              />
            )}
          </div>
        )}

        <DialogFooter>
          {stage === "parsing" && (
            <Button variant="outline" onClick={cancelParsing}>
              取消解析
            </Button>
          )}
          {stage === "input" && tab === "paste" && (
            <Button onClick={handleParsePaste} disabled={!text.trim()}>
              开始解析
            </Button>
          )}
          {stage === "preview" && (
            <>
              <Button variant="outline" onClick={handleBack} disabled={importing}>
                返回重改
              </Button>
              {enhancing && (
                <Button variant="outline" onClick={cancelEnhancement}>
                  取消 AI 增强
                </Button>
              )}
              <Button
                onClick={handleImport}
                disabled={
                  importing ||
                  (showModeSelector &&
                    importMode === "overwrite" &&
                    !overwriteConfirmed)
                }
              >
                {importing ? <Loader2 className="size-4 animate-spin" /> : null}
                {reuseDraft
                  ? "填入当前草稿"
                  : importMode === "merge"
                    ? "合并到当前简历"
                    : importMode === "overwrite"
                      ? "覆盖当前简历"
                      : enhancing
                        ? "立即导入当前结果"
                        : "导入为新简历"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
