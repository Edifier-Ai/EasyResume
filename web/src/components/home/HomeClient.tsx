"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
} from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { motion } from "motion/react";
import { FadeIn } from "@/components/shared/Animated";
import { TemplateGallery, TEMPLATES } from "@/components/shared/TemplateGallery";
import {
  Plus,
  Sparkles,
  FileText,
  Copy,
  Pencil,
  Trash2,
  MoreHorizontal,
  ShieldCheck,
  Settings,
  HeartPulse,
  Users,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  Download,
  FileUp,
  Search,
  Tag,
  FileDown,
  FileJson,
  X,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Brand } from "@/components/shared/Brand";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  listResumeSummaries,
  getResume,
  saveResume,
  deleteResumeLocalBundle,
  getLocalShares,
  getStorageMode,
  subscribeStorageMode,
  getCheckupSnapshot,
  listReportsForResume,
  isDbUnavailable,
} from "@/lib/db";
import {
  createContentItem,
  createResume,
  createSampleResume,
  createSection,
  createId,
  hashResumeContent,
  isTemplateId,
  resumeDisplayName,
} from "@/lib/schema";
import { exportResumeJSON } from "@/lib/export";
import { revokeShare } from "@/lib/share";
import { buildResumeFromExample, getResumeExample } from "@/lib/content/examples";
import type {
  CheckupSnapshot,
  Resume,
  ResumeSummary,
  ScreeningReport,
  TemplateId,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const ImportResumeDialog = dynamic(
  () =>
    import("@/components/editor/ImportResumeDialog").then(
      (m) => m.ImportResumeDialog
    ),
  { ssr: false }
);

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "刚刚";
  if (min < 60) return `${min} 分钟前`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} 小时前`;
  const d = Math.floor(h / 24);
  return `${d} 天前`;
}

const TEMPLATE_LABEL: Record<TemplateId, string> = Object.fromEntries(
  TEMPLATES.map((t) => [t.id, t.label])
) as Record<TemplateId, string>;

const LAST_TEMPLATE_KEY = "easy-resume:last-template";

/** 校验全部 12 套模板；首次访问未记录过时返回 null，避免误提示「上次用的是经典单栏」 */
function readLastTemplate(): TemplateId | null {
  if (typeof window === "undefined") return null;
  try {
    const v = window.localStorage.getItem(LAST_TEMPLATE_KEY);
    if (isTemplateId(v)) return v;
  } catch {
    // ignore
  }
  return null;
}

interface CardExtras {
  snapshot?: CheckupSnapshot;
  latest?: ScreeningReport;
  prev?: ScreeningReport;
  stale: boolean;
}

function scoreTextVar(score: number): string {
  if (score >= 80) return "var(--score-text-high)";
  if (score >= 60) return "var(--score-text-good)";
  if (score >= 40) return "var(--score-text-mid)";
  return "var(--score-text-bad)";
}

function avgImpression(r: ScreeningReport): number {
  if (r.results.length === 0) return 0;
  return Math.round(
    r.results.reduce((sum, x) => sum + x.firstImpressionScore, 0) / r.results.length
  );
}

async function buildExtras(
  list: ResumeSummary[]
): Promise<Record<string, CardExtras>> {
  const entries = await Promise.all(
    list.map(async (s): Promise<[string, CardExtras | undefined]> => {
      try {
        const [resume, snapshot, reports] = await Promise.all([
          getResume(s.id),
          getCheckupSnapshot(s.id),
          listReportsForResume(s.id),
        ]);
        if (!resume) return [s.id, undefined];
        const currentHash = hashResumeContent(resume);
        const latest = reports[0];
        const stale =
          (snapshot !== undefined && snapshot.contentHash !== currentHash) ||
          (latest !== undefined && latest.resumeVersionHash !== currentHash);
        return [s.id, { snapshot, latest, prev: reports[1], stale }];
      } catch (err) {
        console.warn(`[dashboard] 「${s.name}」体检/首筛数据读取失败，卡片不显示徽章`, err);
        return [s.id, undefined];
      }
    })
  );
  const next: Record<string, CardExtras> = {};
  for (const [id, ex] of entries) if (ex) next[id] = ex;
  return next;
}

const UNDO_WINDOW_MS = 6000;

const pendingDeletes = new Map<
  string,
  { resume: Resume; timer: ReturnType<typeof setTimeout> }
>();

type CreateMode = "blank" | "sample" | "import";

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function HomeClient() {
  const router = useRouter();
  const [summaries, setSummaries] = useState<ResumeSummary[]>([]);
  const [extras, setExtras] = useState<Record<string, CardExtras>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createMode, setCreateMode] = useState<CreateMode>("blank");
  const [importOpen, setImportOpen] = useState(false);
  const [importPreferredTemplate, setImportPreferredTemplate] =
    useState<TemplateId>("classic");
  const [lastTemplate, setLastTemplate] = useState<TemplateId | null>(() =>
    readLastTemplate()
  );
  const [renameTarget, setRenameTarget] = useState<ResumeSummary | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [tagTarget, setTagTarget] = useState<ResumeSummary | null>(null);
  const [tagInput, setTagInput] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ResumeSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const createOpenerRef = useRef<HTMLButtonElement | null>(null);
  const handledQueryRef = useRef(false);

  const storageMode = useSyncExternalStore(
    subscribeStorageMode,
    getStorageMode,
    () => "persistent"
  );
  const sampleResume = useMemo(() => createSampleResume(), []);
  const activeTemplateChoice: TemplateId = lastTemplate ?? "classic";

  const bumpReload = useCallback(() => setAttempt((n) => n + 1), []);
  const openCreateDialog = (
    event: MouseEvent<HTMLButtonElement>,
    defaultMode: CreateMode = "blank"
  ) => {
    createOpenerRef.current = event.currentTarget;
    setCreateMode(defaultMode);
    setCreateOpen(true);
  };

  const openResume = useCallback(
    (r: Resume, skipOnboarding = false) => {
      if (skipOnboarding) {
        try {
          window.sessionStorage.setItem("er:skip-onboarding", r.id);
        } catch {
          // ignore
        }
      }
      router.push(`/editor/${r.id}`);
    },
    [router]
  );

  // 公开页上下文透传：处理 ?template= / ?example= / ?from=try，一步直达编辑器
  useEffect(() => {
    if (handledQueryRef.current || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const templateParam = params.get("template");
    const exampleParam = params.get("example");
    const fromParam = params.get("from");
    if (!templateParam && !exampleParam && fromParam !== "try") return;

    handledQueryRef.current = true;
    const chosenTemplate: TemplateId = isTemplateId(templateParam)
      ? templateParam
      : readLastTemplate() ?? "classic";

    void (async () => {
      try {
        if (exampleParam) {
          const example = getResumeExample(exampleParam);
          if (example) {
            const draft = buildResumeFromExample(example, chosenTemplate);
            await saveResume(draft);
            openResume(draft, true);
            return;
          }
        }
        if (fromParam === "try") {
          let pendingText = "";
          try {
            pendingText = window.sessionStorage.getItem("er:pending-try-text") ?? "";
            window.sessionStorage.removeItem("er:pending-try-text");
          } catch {
            // ignore
          }
          if (pendingText.trim()) {
            const draft = createResume(chosenTemplate);
            draft.meta.title = "首页试体检草稿";
            const html = pendingText
              .trim()
              .split(/\n{2,}/)
              .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
              .join("");
            const workSec = draft.sections.find((s) => s.type === "work");
            if (workSec) {
              workSec.items = [createContentItem({ heading: "工作经历", text: html })];
            } else {
              draft.sections.unshift(
                createSection("work", {
                  items: [createContentItem({ heading: "工作经历", text: html })],
                })
              );
            }
            await saveResume(draft);
            openResume(draft, true);
            return;
          }
        }
        if (templateParam && isTemplateId(templateParam)) {
          try {
            window.localStorage.setItem(LAST_TEMPLATE_KEY, templateParam);
          } catch {
            // ignore
          }
          const draft = createResume(templateParam);
          await saveResume(draft);
          openResume(draft, true);
        }
      } catch (err) {
        console.warn("[dashboard] 上下文透传建稿失败", err);
        toast.error("自动建稿失败，请在列表中手动新建");
      }
    })();
  }, [openResume]);

  // 列表加载
  useEffect(() => {
    let cancelled = false;
    listResumeSummaries()
      .then(async (list) => {
        if (cancelled) return;
        setSummaries(list);
        setError(null);
        setLoading(false);
        const ex = list.length > 0 ? await buildExtras(list) : {};
        if (!cancelled) setExtras(ex);
      })
      .catch((err: unknown) => {
        console.warn("[dashboard] 刷新简历列表失败", err);
        if (cancelled) return;
        setError(
          isDbUnavailable(err)
            ? "浏览器本地存储暂不可用（可能是无痕模式或存储限制）。数据未丢失，恢复后请点击重试。"
            : "简历列表读取失败，请重试。"
        );
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const s of summaries) {
      for (const t of s.tags ?? []) {
        if (t.trim()) set.add(t.trim());
      }
    }
    return [...set];
  }, [summaries]);

  const filteredSummaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return summaries.filter((s) => {
      if (selectedTag && !(s.tags ?? []).includes(selectedTag)) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.title ?? "").toLowerCase().includes(q) ||
        s.label.toLowerCase().includes(q) ||
        (s.tags ?? []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [summaries, searchQuery, selectedTag]);

  // 合并后的「新建简历」：一次选定起步方式与模板，不再在编辑器二次弹引导
  const handleCreateWith = async (templateId: TemplateId) => {
    setCreateOpen(false);
    setLastTemplate(templateId);
    try {
      window.localStorage.setItem(LAST_TEMPLATE_KEY, templateId);
    } catch {
      // ignore
    }
    if (createMode === "import") {
      setImportPreferredTemplate(templateId);
      setImportOpen(true);
      return;
    }
    try {
      const resume =
        createMode === "sample"
          ? createSampleResume(templateId)
          : createResume(templateId);
      await saveResume(resume);
      openResume(resume, true);
    } catch (err) {
      console.warn("[dashboard] 新建简历失败", err);
      toast.error("新建简历失败", {
        description: isDbUnavailable(err)
          ? "本地存储暂不可用，稍后再试"
          : "请重试，或刷新页面后再建",
      });
    }
  };

  const handleSample = async () => {
    try {
      const resume = createSampleResume(activeTemplateChoice);
      await saveResume(resume);
      openResume(resume, true);
    } catch (err) {
      console.warn("[dashboard] 创建示例简历失败", err);
      toast.error("创建示例简历失败", {
        description: isDbUnavailable(err) ? "本地存储暂不可用，稍后再试" : "请重试",
      });
    }
  };

  // 复制仅更新 meta.title，绝不污染简历抬头 basics.name（避免「（副本）」进入 PDF）
  const handleDuplicate = async (s: ResumeSummary) => {
    try {
      const original = await getResume(s.id);
      if (!original) {
        toast.error("复制失败", { description: "无法读取该简历，请刷新后重试" });
        return;
      }
      const now = new Date().toISOString();
      const copy: Resume = {
        ...structuredClone(original),
        id: createId(),
        meta: {
          ...structuredClone(original.meta),
          title: `${resumeDisplayName(original)}（副本）`,
          createdAt: now,
          updatedAt: now,
        },
      };
      await saveResume(copy);
      toast.success("已复制简历（仅修改文档标题，不影响简历抬头姓名）");
      bumpReload();
    } catch (err) {
      console.warn("[dashboard] 复制简历失败", err);
      toast.error("复制失败", {
        description: isDbUnavailable(err) ? "本地存储暂不可用，稍后再试" : "请重试",
      });
    }
  };

  const handleQuickExportPdf = async (s: ResumeSummary) => {
    if (exportingPdfId) return;
    setExportingPdfId(s.id);
    try {
      const resume = await getResume(s.id);
      if (!resume) {
        toast.error("读取简历失败，请刷新重试");
        return;
      }
      const { exportResumePDF } = await import("@/lib/pdf");
      const res = await exportResumePDF(resume);
      if (!res.fittedToOnePage) {
        toast.warning(`PDF 已导出为 ${res.pageCount} 页`, {
          description: "内容在 60% 可读性下限仍无法压进一页，未截断任何内容。",
        });
      } else {
        toast.success(`已导出「${s.name}」PDF`);
      }
    } catch (err) {
      console.warn("[dashboard] 快捷导出 PDF 失败", err);
      toast.error("PDF 导出失败，请打开简历后重试");
    } finally {
      setExportingPdfId(null);
    }
  };

  const confirmDelete = async () => {
    const target = deleteTarget;
    if (!target || deleting) return;
    setDeleting(true);
    try {
      let snapshot: Resume | undefined;
      try {
        snapshot = await getResume(target.id);
      } catch (err) {
        console.warn("[dashboard] 删除前读取简历失败", err);
      }
      if (!snapshot) {
        setDeleteTarget(null);
        toast.error("删除已取消", { description: "读取简历失败，无法保证可撤销，请稍后重试" });
        return;
      }
      setDeleteTarget(null);
      setSummaries((prev) => prev.filter((x) => x.id !== target.id));
      const timer = setTimeout(() => {
        pendingDeletes.delete(target.id);
        void (async () => {
          try {
            let ownedShares: Awaited<ReturnType<typeof getLocalShares>> = [];
            try {
              ownedShares = (await getLocalShares()).filter(
                (share) => share.resumeId === target.id
              );
            } catch (err) {
              console.warn("[dashboard] 删除前读取分享记录失败，将继续删除本地数据", err);
            }
            await deleteResumeLocalBundle(target.id);
            const revokeResults = await Promise.allSettled(
              ownedShares.map((share) => revokeShare(share.code))
            );
            const revokeFailures = revokeResults.filter(
              (result) => result.status === "rejected"
            ).length;
            if (revokeFailures > 0) {
              toast.warning("本地数据已删除，但有分享未能撤回", {
                description: `${revokeFailures} 条旧链接可能仍可访问，最迟会在原到期时间自动失效。`,
              });
            }
          } catch (err) {
            console.warn("[dashboard] 物理删除失败", err);
            toast.error("删除未完成", {
              description: "本地存储写入失败，请重新尝试删除",
            });
            bumpReload();
          }
        })();
      }, UNDO_WINDOW_MS);
      pendingDeletes.set(target.id, { resume: snapshot, timer });
      const tid = toast.success(`已删除「${target.name}」`, {
        description: "6 秒内可撤销，窗口结束才彻底删除",
        duration: UNDO_WINDOW_MS,
        action: {
          label: "撤销",
          onClick: () => undoDelete(target.id, tid),
        },
      });
    } finally {
      setDeleting(false);
    }
  };

  const undoDelete = async (id: string, tid?: number | string) => {
    const entry = pendingDeletes.get(id);
    if (!entry) return;
    clearTimeout(entry.timer);
    pendingDeletes.delete(id);
    if (tid !== undefined) toast.dismiss(tid);
    try {
      await saveResume(entry.resume);
      toast.success("已恢复简历");
      bumpReload();
    } catch (err) {
      console.warn("[dashboard] 撤销删除失败", err);
      toast.error("恢复失败", { description: "本地存储写入失败，刷新页面后重试" });
    }
  };

  const exportBackup = async (id: string) => {
    try {
      const resume = await getResume(id);
      if (!resume) {
        toast.error("读取简历失败", { description: "它可能已被删除，刷新页面试试" });
        return;
      }
      exportResumeJSON(resume);
    } catch (err) {
      console.warn("[dashboard] 导出备份失败", err);
      toast.error("导出备份失败", { description: "本地存储读取失败，请重试" });
    }
  };

  // 重命名仅修改 meta.title，绝不覆盖简历抬头 basics.name
  const submitRename = async () => {
    if (!renameTarget) return;
    try {
      const resume = await getResume(renameTarget.id);
      if (resume) {
        const nextTitle = renameValue.trim();
        await saveResume({
          ...resume,
          meta: { ...resume.meta, title: nextTitle || undefined },
        });
        toast.success("已更新文档标题");
      }
    } catch (err) {
      console.warn("[dashboard] 重命名失败", err);
      toast.error("重命名未保存", {
        description: isDbUnavailable(err) ? "本地存储暂不可用，稍后再试" : "请重试",
      });
    }
    setRenameTarget(null);
    bumpReload();
  };

  const submitTags = async () => {
    if (!tagTarget) return;
    const tags = Array.from(
      new Set(
        tagInput
          .split(/[,，、\s]+/)
          .map((t) => t.trim())
          .filter(Boolean)
      )
    ).slice(0, 6);
    try {
      const resume = await getResume(tagTarget.id);
      if (resume) {
        await saveResume({
          ...resume,
          meta: { ...resume.meta, tags },
        });
        toast.success("已更新投递标签");
      }
    } catch {
      toast.error("标签更新失败，请重试");
    }
    setTagTarget(null);
    bumpReload();
  };

  return (
    <div className="min-h-screen">
      {/* 顶栏 */}
      <header className="border-b border-border">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Brand />
          <nav className="flex items-center gap-1">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/privacy">
                <ShieldCheck className="size-4" /> 隐私
              </Link>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/settings">
                <Settings className="size-4" /> 设置
              </Link>
            </Button>
            <ThemeToggle />
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10">
        {/* Hero */}
        <FadeIn className="mb-8 text-center">
          <h1 className="text-3xl font-bold tracking-tight">我的简历工作台</h1>
          <p className="mt-2 text-muted-foreground">
            开箱免费使用编辑器、12 套模板、本地七维体检与 JD 匹配；配置个人 API 密钥后可运行 5 种招聘视角首筛与深度改写。
          </p>
          {summaries.length > 0 && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Button size="lg" onClick={(e) => openCreateDialog(e, "blank")}>
                <Plus className="size-4" /> 新建简历
              </Button>
              <Button
                size="lg"
                variant="outline"
                onClick={() => {
                  setImportPreferredTemplate(activeTemplateChoice);
                  setImportOpen(true);
                }}
              >
                <FileUp className="size-4" /> 导入旧简历 / JSON
              </Button>
              <Button size="lg" variant="outline" onClick={handleSample}>
                <Sparkles className="size-4" /> 用示例体验
              </Button>
            </div>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            简历与设置仅保存在当前浏览器本地；只有你主动发布的脱敏分享会在服务端保留 30 天
          </p>
        </FadeIn>

        {storageMode === "ephemeral" && (
          <div
            className="mb-6 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm"
            role="status"
          >
            <p className="font-medium text-warning-foreground">当前为临时体验模式</p>
            <p className="mt-1 text-muted-foreground">
              当前浏览器阻止了本地数据库，刷新或关闭页面后修改会丢失；请换用常规窗口或导出 JSON 备份。
            </p>
          </div>
        )}

        {/* 多简历搜索与标签筛选 */}
        {summaries.length > 1 && (
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <div className="relative min-w-52 flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索简历标题、姓名、岗位或标签…"
                className="h-9 pl-8 pr-8 text-sm"
                aria-label="搜索简历"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="清空搜索"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
            {allTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedTag(null)}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-xs transition-colors",
                    selectedTag === null
                      ? "border-primary bg-primary/10 font-medium text-primary"
                      : "border-border text-muted-foreground hover:bg-muted"
                  )}
                >
                  全部
                </button>
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setSelectedTag((cur) => (cur === tag ? null : tag))}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-xs transition-colors",
                      selectedTag === tag
                        ? "border-primary bg-primary/10 font-medium text-primary"
                        : "border-border text-muted-foreground hover:bg-muted"
                    )}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 简历列表 */}
        {loading ? (
          <p className="text-center text-sm text-muted-foreground">加载中…</p>
        ) : error ? (
          <div className="rounded-2xl border border-dashed border-destructive/40 p-12 text-center">
            <p className="font-medium">简历列表加载失败</p>
            <p className="mt-1 text-sm text-muted-foreground">{error}</p>
            <Button variant="outline" className="mt-5" onClick={bumpReload}>
              <RefreshCw className="size-4" /> 重试
            </Button>
          </div>
        ) : summaries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-12 text-center">
            <p className="font-medium">还没有简历，选一种方式立即开始</p>
            <p className="mt-1 text-sm text-muted-foreground">
              从空白模板起笔、导入已有 PDF/文本/JSON，或先用官方示例熟悉体检流程。
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <Button onClick={(e) => openCreateDialog(e, "blank")}>
                <Plus className="size-4" /> 新建简历
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setImportPreferredTemplate(activeTemplateChoice);
                  setImportOpen(true);
                }}
              >
                <FileUp className="size-4" /> 导入旧简历 / JSON
              </Button>
              <Button variant="outline" onClick={handleSample}>
                <Sparkles className="size-4" /> 用示例体验
              </Button>
            </div>
          </div>
        ) : filteredSummaries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-10 text-center">
            <p className="text-sm text-muted-foreground">没有找到匹配的简历</p>
            <Button
              variant="ghost"
              size="sm"
              className="mt-3"
              onClick={() => {
                setSearchQuery("");
                setSelectedTag(null);
              }}
            >
              重置筛选
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredSummaries.map((s, i) => {
              const ex = extras[s.id];
              const passCount = ex?.latest
                ? ex.latest.results.filter((r) => r.passed).length
                : 0;
              const trend =
                ex?.latest && ex.prev
                  ? avgImpression(ex.latest) - avgImpression(ex.prev)
                  : null;
              return (
                <motion.div
                  key={s.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, delay: i * 0.04, ease: "easeOut" }}
                >
                  <div className="group relative rounded-xl border border-border bg-card p-4 transition-shadow hover:shadow-md">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Link
                            href={`/editor/${s.id}`}
                            className="block truncate rounded-sm font-semibold after:absolute after:inset-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none hover:text-primary"
                          >
                            {s.name}
                          </Link>
                          {s.isSample && (
                            <Badge variant="secondary" className="shrink-0 text-[10px]">
                              示例
                            </Badge>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-sm text-muted-foreground">
                          {s.label || "尚未填写求职方向"}
                        </p>
                      </div>
                      <div className="relative z-10">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`「${s.name}」更多操作`}
                            >
                              <MoreHorizontal className="size-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => router.push(`/editor/${s.id}`)}>
                              <FileText className="size-4" /> 打开编辑
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => {
                                setRenameTarget(s);
                                setRenameValue(s.title ?? (s.name === "未命名简历" ? "" : s.name));
                              }}
                            >
                              <Pencil className="size-4" /> 重命名文档
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => {
                                setTagTarget(s);
                                setTagInput((s.tags ?? []).join("、"));
                              }}
                            >
                              <Tag className="size-4" /> 管理投递标签
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleDuplicate(s)}>
                              <Copy className="size-4" /> 复制副本
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              disabled={exportingPdfId === s.id}
                              onClick={() => void handleQuickExportPdf(s)}
                            >
                              <FileDown className="size-4" /> 导出 PDF
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => void exportBackup(s.id)}>
                              <FileJson className="size-4" /> 导出 JSON
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-destructive"
                              onClick={() => setDeleteTarget(s)}
                            >
                              <Trash2 className="size-4" /> 删除
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>

                    {s.tags && s.tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {s.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {ex && (ex.snapshot || ex.latest) && (
                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        {ex.snapshot && (
                          <span
                            className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium"
                            title={`体检于 ${new Date(ex.snapshot.computedAt).toLocaleString()}`}
                          >
                            <HeartPulse
                              className="size-3.5"
                              style={{ color: scoreTextVar(ex.snapshot.total) }}
                            />
                            <span style={{ color: scoreTextVar(ex.snapshot.total) }}>
                              体检 {ex.snapshot.total}
                            </span>
                          </span>
                        )}
                        {ex.latest && (
                          <span
                            className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground"
                            title={`首筛于 ${timeAgo(ex.latest.createdAt)}`}
                          >
                            <Users className="size-3.5" />
                            首筛 {passCount}/{ex.latest.results.length}
                            {trend !== null &&
                              trend !== 0 &&
                              (trend > 0 ? (
                                <ArrowUp className="size-3 text-success" aria-label="较上次上升" />
                              ) : (
                                <ArrowDown className="size-3 text-destructive" aria-label="较上次下降" />
                              ))}
                          </span>
                        )}
                        {ex.stale && (
                          <span
                            className="inline-flex items-center rounded-md bg-warning px-1.5 py-0.5 text-xs font-medium text-warning-foreground"
                            title="简历内容已更新，上次结果已过期，点击进入重新检测"
                          >
                            已过期 · 再测一次
                          </span>
                        )}
                      </div>
                    )}

                    <p className="mt-4 text-xs text-muted-foreground">
                      {TEMPLATE_LABEL[s.templateId]} · 更新于 {timeAgo(s.updatedAt)}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </main>

      {/* 合并后的新建简历弹窗：一次选定起步方式 + 模板，不再在编辑器二次打断 */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent
          className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            createOpenerRef.current?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>新建简历</DialogTitle>
            <DialogDescription>
              一步选好起步方式与版式模板，进入编辑器即可直接编写（模板随时可切换，内容不丢失）。
              {lastTemplate ? ` 上次用的是「${TEMPLATE_LABEL[lastTemplate]}」，已默认定位。` : ""}
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["blank", "空白开始", "从零填写", FileText],
                ["sample", "从示例开始", "填好范文再改", Sparkles],
                ["import", "导入旧简历", "粘贴/PDF/JSON", FileUp],
              ] as const
            ).map(([mode, title, desc, Icon]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setCreateMode(mode)}
                className={cn(
                  "flex flex-col items-start gap-1 rounded-lg border p-2.5 text-left transition-colors",
                  createMode === mode
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "border-border hover:bg-muted/50"
                )}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <Icon className="size-3.5 text-primary" />
                  {title}
                </div>
                <span className="text-[11px] text-muted-foreground">{desc}</span>
              </button>
            ))}
          </div>

          <TemplateGallery
            resume={sampleResume}
            selected={activeTemplateChoice}
            onSelect={handleCreateWith}
            columns={4}
          />
        </DialogContent>
      </Dialog>

      {/* 统一导入弹窗（粘贴 / PDF+OCR / JSON） */}
      <ImportResumeDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        preferredTemplateId={importPreferredTemplate}
        onImported={bumpReload}
      />

      {/* 删除确认 */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(v) => {
          if (!v && !deleting) setDeleteTarget(null);
        }}
      >
        <DialogContent busy={deleting} className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>删除这份简历？</DialogTitle>
            <DialogDescription>
              {deleteTarget
                ? `「${deleteTarget.name}」· 更新于 ${timeAgo(deleteTarget.updatedAt)}。`
                : ""}
              删除后 6 秒内可撤销，窗口结束将彻底删除。也可先导出 JSON 备份。
            </DialogDescription>
          </DialogHeader>
          <div className="-mt-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={deleting}
              onClick={() => deleteTarget && void exportBackup(deleteTarget.id)}
            >
              <Download className="size-4" /> 导出 JSON 备份
            </Button>
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={deleting} onClick={() => setDeleteTarget(null)}>
              取消
            </Button>
            <Button variant="destructive" disabled={deleting} onClick={confirmDelete}>
              删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 重命名文档标题（解耦 basics.name） */}
      <Dialog open={Boolean(renameTarget)} onOpenChange={(v) => !v && setRenameTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>重命名文档标题</DialogTitle>
            <DialogDescription>
              仅用于工作台列表识别，不会改写简历正文或导出 PDF 里的个人姓名。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="resume-rename">文档名称</Label>
            <Input
              id="resume-rename"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void submitRename()}
              placeholder="例：前端岗-大厂投递版"
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameTarget(null)}>
              取消
            </Button>
            <Button onClick={() => void submitRename()}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 投递标签管理 */}
      <Dialog open={Boolean(tagTarget)} onOpenChange={(v) => !v && setTagTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>管理投递标签</DialogTitle>
            <DialogDescription>
              用逗号或空格分隔多个标签（最多 6 个），便于按岗位或投递批次筛选。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="resume-tags">标签</Label>
            <Input
              id="resume-tags"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void submitTags()}
              placeholder="例：前端、春招、B端"
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTagTarget(null)}>
              取消
            </Button>
            <Button onClick={() => void submitTags()}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
