"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  ClipboardPaste,
  FileUp,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  FileText,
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
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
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
  PdfLimitError,
} from "@/lib/pdfPolicy";
import { migrateResume, createId } from "@/lib/schema";
import { saveResume, isDbUnavailable } from "@/lib/db";
import type { Resume } from "@/lib/types";

type Stage = "input" | "parsing" | "preview";

type ActivityPhase = "pdf" | "ocr" | "llm" | "saving";

interface ImportActivity {
  phase: ActivityPhase;
  label: string;
  detail?: string;
  /** 真实可计算进度；undefined 表示该阶段只能诚实展示不定进度。 */
  value?: number;
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

const SECTION_LABEL: Record<string, string> = {
  work: "工作经历",
  project: "项目经历",
  education: "教育经历",
  skill: "专业技能",
  selfEvaluation: "自我评价",
  certificates: "证书作品",
  custom: "自定义",
};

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
    <div className="w-full max-w-sm space-y-2" aria-live="polite">
      <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>{activity.label}</span>
        <span className="shrink-0">
          {value !== undefined ? `${value}%` : `处理中${elapsed}`}
        </span>
      </div>
      {value !== undefined ? (
        <Progress
          value={value}
          aria-label={activity.label}
          aria-valuetext={`${value}%`}
          className="h-1.5"
        />
      ) : (
        <Progress
          indeterminate
          aria-label={activity.label}
          aria-valuetext={`处理中${elapsed}`}
          className="h-1.5"
        />
      )}
      {activity.detail && (
        <p className="text-center text-xs text-muted-foreground">{activity.detail}</p>
      )}
    </div>
  );
}

/**
 * 导入旧简历（粘贴文本 / 上传 PDF）→ 解析 → 预览确认 → 导入为新简历。
 * 数据安全：解析结果先经 migrateResume 校验/迁移（与 JSON 导入同一入口），
 * 生成全新 id，绝不覆盖已有简历。
 */
export function ImportResumeDialog({ open, onOpenChange }: Props) {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("input");
  const [tab, setTab] = useState<"paste" | "pdf">("paste");
  const [text, setText] = useState("");
  const [pdfName, setPdfName] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedResume | null>(null);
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
    setPdfName(null);
    setParsed(null);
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
      label: "智能结构增强",
      detail: "本地结果已可导入；模型完成后会自动更新这份预览",
    });

    void enhanceResumeWithLlm(rawText, { signal: controller.signal })
      .then((enhanced) => {
        if (!enhanced || controller.signal.aborted || !isCurrentRun(runId)) return;
        setParsed(mergeParsedResumeResults(fallback, enhanced));
        setEnhancementMessage("智能结构增强已完成，预览已更新；本地已识别内容也已保留。");
      })
      .catch((err) => {
        if (controller.signal.aborted || !isCurrentRun(runId)) return;
        console.warn("[import] 智能结构增强失败，保留本地结果", err);
        const detail = err instanceof LlmError && err.kind === "http"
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
    showRulesThenEnhance(text, run.id, run.controller);
  };

  const prewarmPdf = () => {
    void preloadPdfTextExtractor().catch((error) => {
      console.warn("[import] PDF 解析器预热失败，将在选文件后重试", error);
    });
  };

  const handlePdfFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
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
      if (rawText.replace(/\s+/g, "").length < 80 ||
          pageTexts.some(page => page.replace(/\s+/g, "").length < 40)) {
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
        description: err instanceof PdfLimitError
          ? err.message
          : "文件可能已损坏、加密，或首次 OCR 字库下载失败。请检查网络后重试。",
      });
    }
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
    setParsed(null);
    setStage("input");
  };

  const handleImport = async () => {
    if (!parsed || importing) return;
    const current = parsed;
    invalidateRun();
    setEnhancing(false);
    setEnhanceStartedAt(null);
    setImporting(true);
    setActivity({
      phase: "saving",
      label: "保存到本机",
      detail: "正在创建一份新的简历，不会覆盖已有内容",
    });
    try {
      const merged = buildResumeFromParsed(current);
      const migrated = migrateResume(merged); // 与 JSON 导入同一套校验/迁移
      const fresh: Resume = { ...migrated, id: createId() };
      await saveResume(fresh);
      toast.success(`已导入「${fresh.basics.name?.trim() || "未命名简历"}」`, {
        description: current.mode === "rules" ? "本地规则解析 · 导入后请在编辑器里核对一遍" : "已生成新简历",
      });
      reset();
      onOpenChange(false);
      router.push(`/editor/${fresh.id}`);
    } catch (err) {
      console.warn("[import] 导入失败", err);
      toast.error("导入没成功", {
        description: isDbUnavailable(err) ? "本地存储暂不可用，稍后再试" : "请重试",
      });
      setImporting(false);
      setActivity(null);
    }
  };

  const b = parsed?.resume.basics;
  const sections = parsed?.resume.sections ?? [];

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        busy={busy}
        className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden sm:max-w-2xl"
      >
        <DialogHeader>
          <DialogTitle>导入旧简历</DialogTitle>
          <DialogDescription>
            {stage === "input" && "粘贴简历全文，或上传 PDF。识别成结构化内容后再确认导入。"}
            {stage === "parsing" && "正在解析，请稍候…"}
            {stage === "preview" && "确认识别结果，标红的字段建议导入后补全。"}
          </DialogDescription>
        </DialogHeader>

        {stage === "input" && (
          <Tabs
            value={tab}
            onValueChange={(v) => {
              const next = v as "paste" | "pdf";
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
            </TabsList>

            <TabsContent value="paste" className="mt-4 min-h-0 space-y-3 overflow-y-auto pr-1">
              <Textarea
                aria-label="旧简历全文"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="把旧简历的全文粘贴到这里（从 Word / PDF / 网页复制均可）…"
                className="field-sizing-fixed h-56 min-h-32 max-h-[40dvh] resize-none overflow-y-auto"
              />
              <p className="text-xs text-muted-foreground">
                未配置 API 时使用真正的本地规则解析，识别基础字段与常见模块；复杂排版可配置模型提升结构识别。
              </p>
              <Button size="sm" variant="outline" asChild>
                <Link href="/settings#ai-config">配置 API，启用智能结构识别</Link>
              </Button>
            </TabsContent>

            <TabsContent value="pdf" className="mt-4 min-h-0 space-y-3 overflow-y-auto pr-1">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                onPointerEnter={prewarmPdf}
                onFocus={prewarmPdf}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border p-10 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
              >
                <FileText className="size-8" aria-hidden />
                {pdfName ? `已选：${pdfName}` : "点击选择 PDF 文件"}
                <span className="text-xs">
                  文字版直接提取 · 扫描版浏览器本地 OCR · 最多 20 MB / 20 页
                </span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                tabIndex={-1}
                aria-hidden
                onChange={handlePdfFile}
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
          <div className="max-h-[50vh] space-y-4 overflow-y-auto pr-1">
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
                {parsed.mode === "llm" ? "模型解析" : "本地规则解析"}
              </Badge>
              <Badge variant={parsed.confidence >= 0.6 ? "secondary" : "destructive"}>
                置信度 {Math.round(parsed.confidence * 100)}%
              </Badge>
              {parsed.missing.map((m) => (
                <Badge key={m} variant="destructive">
                  <AlertTriangle className="size-3" /> 缺 {m}
                </Badge>
              ))}
            </div>

            {usedOcr && (
              <div className="rounded-lg border border-warning/30 bg-warning/10 p-2 text-xs leading-relaxed text-warning">
                <p>
                  这份 PDF 的扫描页已在浏览器本地 OCR
                  {ocrConfidence !== null ? `（文字识别平均置信度 ${ocrConfidence}%）` : ""}。
                  表格和双栏布局仍可能造成顺序错乱，请重点核对姓名、日期、数字和联系方式。
                </p>
                {lowConfidencePages.length > 0 && (
                  <p className="mt-1 font-medium">
                    第 {lowConfidencePages.join("、")} 页清晰度较低，建议对照原 PDF 逐项核对。
                  </p>
                )}
              </div>
            )}

            <div className="rounded-lg border border-border p-3 text-sm">
              <p className="font-medium">{b.name || "（未识别姓名）"}</p>
              {b.label && <p className="text-muted-foreground">{b.label}</p>}
              <p className="mt-1 text-xs text-muted-foreground">
                {[b.email, b.phone, b.location].filter(Boolean).join(" · ") || "（未识别联系方式）"}
              </p>
              {b.summary && <p className="mt-2 line-clamp-2 text-xs">{b.summary}</p>}
            </div>

            <div className="space-y-2">
              {sections.length === 0 ? (
                <p className="text-sm text-muted-foreground">未识别出任何模块，导入后请手动添加。</p>
              ) : (
                sections.map((s) => (
                  <div key={s.id} className="rounded-lg border border-border p-3">
                    <p className="flex items-center gap-2 text-sm font-medium">
                      <CheckCircle2 className="size-4 text-success" aria-hidden />
                      {SECTION_LABEL[s.type] ?? s.title}
                      <span className="text-xs font-normal text-muted-foreground">
                        {s.items.length} 条
                      </span>
                    </p>
                    <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                      {s.items.slice(0, 3).map((it) => (
                        <li key={it.id} className="truncate">
                          {[it.heading, it.subheading].filter(Boolean).join(" · ") ||
                            it.text.replace(/<[^>]+>/g, "").slice(0, 40)}
                        </li>
                      ))}
                      {s.items.length > 3 && <li>…</li>}
                    </ul>
                  </div>
                ))
              )}
            </div>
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
                  取消智能增强
                </Button>
              )}
              <Button onClick={handleImport} disabled={importing}>
                {importing ? <Loader2 className="size-4 animate-spin" /> : null}
                {enhancing ? "立即导入当前结果" : "导入为新简历"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
