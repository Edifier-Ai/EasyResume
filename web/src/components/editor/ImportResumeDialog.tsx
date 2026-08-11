"use client";

import { useRef, useState } from "react";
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
import {
  parseResumeText,
  buildResumeFromParsed,
  type ParsedResume,
} from "@/lib/llm/parseResume";
import { LlmError } from "@/lib/llm/client";
import { extractPdfText } from "@/lib/pdfExtract";
import { ocrPdf, type OcrProgress } from "@/lib/pdfOcr";
import { migrateResume, createId } from "@/lib/schema";
import { saveResume, isDbUnavailable } from "@/lib/db";
import type { Resume } from "@/lib/types";

type Stage = "input" | "parsing" | "preview";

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
  const [ocrProgress, setOcrProgress] = useState<OcrProgress | null>(null);
  const [usedOcr, setUsedOcr] = useState(false);
  const [ocrConfidence, setOcrConfidence] = useState<number | null>(null);
  const [lowConfidencePages, setLowConfidencePages] = useState<number[]>([]);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setStage("input");
    setText("");
    setPdfName(null);
    setParsed(null);
    setOcrProgress(null);
    setUsedOcr(false);
    setOcrConfidence(null);
    setLowConfidencePages([]);
    setImporting(false);
  };

  const close = (v: boolean) => {
    if (!v) reset();
    onOpenChange(v);
  };

  const runParse = async (rawText: string) => {
    setStage("parsing");
    try {
      const result = await parseResumeText(rawText);
      setParsed(result);
      setStage("preview");
    } catch (err) {
      console.warn("[import] 解析失败", err);
      setStage("input");
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      toast.error("这次没解析出来", {
        description: offline
          ? "网络好像断了——粘贴文本可改用规则解析，或连网后重试"
          : err instanceof LlmError && err.kind === "http"
            ? "模型服务暂时不可用，稍后重试；也可先去设置检查 Key"
            : "内容可能太长或格式异常，换一段文本重试",
      });
    }
  };

  const handleParsePaste = () => {
    if (!text.trim()) {
      toast.error("先贴点内容", { description: "把简历全文粘贴到上面的文本框" });
      return;
    }
    void runParse(text);
  };

  const handlePdfFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      toast.error("只支持 PDF", { description: "请上传 PDF 格式的简历文件" });
      return;
    }
    setPdfName(file.name);
    setStage("parsing");
    setOcrProgress(null);
    setUsedOcr(false);
    setOcrConfidence(null);
    setLowConfidencePages([]);
    try {
      let rawText = await extractPdfText(file);
      if (rawText.replace(/\s+/g, "").length < 80) {
        setUsedOcr(true);
        const ocr = await ocrPdf(file, setOcrProgress);
        rawText = ocr.text;
        setOcrConfidence(ocr.averageConfidence);
        setLowConfidencePages(ocr.lowConfidencePages);
      }
      if (!rawText.trim()) {
        setStage("input");
        toast.error("没读到文字", {
          description: "已尝试文字层和本地 OCR，仍未识别到内容。可换更清晰的 PDF 或改用粘贴文本。",
        });
        return;
      }
      await runParse(rawText);
    } catch (err) {
      console.warn("[import] PDF 提取失败", err);
      setStage("input");
      toast.error("PDF 读取失败", {
        description: "文件可能已损坏、加密，或首次 OCR 字库下载失败。请检查网络后重试。",
      });
    }
  };

  const handleImport = async () => {
    if (!parsed || importing) return;
    setImporting(true);
    try {
      const merged = buildResumeFromParsed(parsed);
      const migrated = migrateResume(merged); // 与 JSON 导入同一套校验/迁移
      const fresh: Resume = { ...migrated, id: createId() };
      await saveResume(fresh);
      toast.success(`已导入「${fresh.basics.name?.trim() || "未命名简历"}」`, {
        description: parsed.mode === "rules" ? "本地规则解析 · 导入后请在编辑器里核对一遍" : "已生成新简历",
      });
      close(false);
      router.push(`/editor/${fresh.id}`);
    } catch (err) {
      console.warn("[import] 导入失败", err);
      toast.error("导入没成功", {
        description: isDbUnavailable(err) ? "本地存储暂不可用，稍后再试" : "请重试",
      });
      setImporting(false);
    }
  };

  const b = parsed?.resume.basics;
  const sections = parsed?.resume.sections ?? [];

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden sm:max-w-2xl">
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
            onValueChange={(v) => setTab(v as "paste" | "pdf")}
            className="min-h-0 overflow-hidden"
          >
            <TabsList>
              <TabsTrigger value="paste">
                <ClipboardPaste className="size-4" /> 粘贴文本
              </TabsTrigger>
              <TabsTrigger value="pdf">
                <FileUp className="size-4" /> 上传 PDF
              </TabsTrigger>
            </TabsList>

            <TabsContent value="paste" className="mt-4 min-h-0 space-y-3 overflow-y-auto pr-1">
              <Textarea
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
                className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border p-10 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
              >
                <FileText className="size-8" aria-hidden />
                {pdfName ? `已选：${pdfName}` : "点击选择 PDF 文件"}
                <span className="text-xs">文字版直接提取 · 扫描版自动在浏览器本地 OCR（中英文）</span>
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
            <p className="text-sm text-muted-foreground">
              {ocrProgress
                ? `${ocrProgress.status} · 第 ${ocrProgress.page}/${ocrProgress.totalPages} 页 · ${Math.round(ocrProgress.progress * 100)}%`
                : tab === "pdf"
                  ? "检测 PDF 文字层…"
                  : "解析简历结构中…"}
            </p>
            {ocrProgress && (
              <div className="h-1.5 w-56 overflow-hidden rounded-full bg-muted">
                <div className="h-full bg-primary transition-[width]" style={{ width: `${Math.round(ocrProgress.progress * 100)}%` }} />
              </div>
            )}
          </div>
        )}

        {stage === "preview" && parsed && b && (
          <div className="max-h-[50vh] space-y-4 overflow-y-auto pr-1">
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
                  这份扫描 PDF 已在浏览器本地 OCR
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
          {stage === "input" && tab === "paste" && (
            <Button onClick={handleParsePaste} disabled={!text.trim()}>
              开始解析
            </Button>
          )}
          {stage === "preview" && (
            <>
              <Button variant="outline" onClick={() => setStage("input")}>
                返回重改
              </Button>
              <Button onClick={handleImport} disabled={importing}>
                {importing ? <Loader2 className="size-4 animate-spin" /> : null}
                导入为新简历
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
