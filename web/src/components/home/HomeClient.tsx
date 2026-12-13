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
import { CreateResumeDialog, type CreateResumeMode } from "@/components/dashboard/CreateResumeDialog";
import { VersionDiffDialog } from "@/components/dashboard/VersionDiffDialog";
import { ApplicationTracker } from "@/components/dashboard/ApplicationTracker";
import { TEMPLATES } from "@/components/shared/TemplateGallery";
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
  Lock,
  X,
  BookOpen,
  LayoutTemplate,
  GitBranchPlus,
  GitCompareArrows,
  BriefcaseBusiness,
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
import { Textarea } from "@/components/ui/textarea";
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
  listApplications,
  forkResumeForJd,
  isDbUnavailable,
} from "@/lib/db";
import { runCheckup } from "@/lib/checkup/engine";
import { trackWorkspaceEvent } from "@/lib/workspaceEvents";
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
  checkupScore: number;
  checkupTitle: string;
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
        const snapshotValid =
          snapshot !== undefined && snapshot.contentHash === currentHash;
        const liveScore = snapshotValid ? snapshot.total : runCheckup(resume).total;
        const checkupTitle = snapshotValid
          ? `最近体检于 ${new Date(snapshot.computedAt).toLocaleString("zh-CN")}`
          : "实时本地七维体检分";
        const stale =
          latest !== undefined && latest.resumeVersionHash !== currentHash;
        return [
          s.id,
          { checkupScore: liveScore, checkupTitle, latest, prev: reports[1], stale },
        ];
      } catch (err) {
        console.warn(`[dashboard] 「${s.name}」体检/首筛数据读取失败`, err);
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

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function HomeClient() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"resumes" | "applications">("resumes");
  const [applicationCount, setApplicationCount] = useState(0);
  const [summaries, setSummaries] = useState<ResumeSummary[]>([]);
  const [extras, setExtras] = useState<Record<string, CardExtras>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createMode, setCreateMode] = useState<CreateResumeMode>("blank");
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
  const [forkTarget, setForkTarget] = useState<ResumeSummary | null>(null);
  const [forkCompany, setForkCompany] = useState("");
  const [forkRole, setForkRole] = useState("");
  const [forkJdText, setForkJdText] = useState("");
  const [forking, setForking] = useState(false);
  const [diffOpen, setDiffOpen] = useState(false);
  const [diffTargetId, setDiffTargetId] = useState<string | null>(null);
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
    defaultMode: CreateResumeMode = "blank"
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

  // 列表加载（同步加载投递记录数量供标签徽标展示）
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      listResumeSummaries(),
      listApplications().catch(() => []),
    ])
      .then(async ([list, apps]) => {
        if (cancelled) return;
        setSummaries(list);
        setApplicationCount(apps.length);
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
      void trackWorkspaceEvent("resume_created");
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
      void trackWorkspaceEvent("resume_created");
      openResume(resume, true);
    } catch (err) {
      console.warn("[dashboard] 创建示例简历失败", err);
      toast.error("创建示例简历失败", {
        description: isDbUnavailable(err) ? "本地存储暂不可用，稍后再试" : "请重试",
      });
    }
  };

  const openForkDialog = (s: ResumeSummary) => {
    setForkTarget(s);
    setForkCompany(s.targetCompany ?? "");
    setForkRole(s.targetRole ?? s.label ?? "");
    setForkJdText("");
  };

  const submitFork = async (openAfterFork: boolean) => {
    if (!forkTarget || forking) return;
    setForking(true);
    try {
      const forked = await forkResumeForJd(forkTarget.id, {
        targetCompany: forkCompany.trim() || undefined,
        targetRole: forkRole.trim() || undefined,
        targetJdText: forkJdText.trim() || undefined,
      });
      void trackWorkspaceEvent("resume_created");
      setForkTarget(null);
      toast.success(`已派生岗位定制版「${resumeDisplayName(forked)}」`);
      if (openAfterFork) {
        openResume(forked, true);
      } else {
        bumpReload();
      }
    } catch (err) {
      console.warn("[dashboard] 按 JD 派生版本失败", err);
      toast.error("派生版本失败，请稍后重试");
    } finally {
      setForking(false);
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
      toast.success("已复制简历（仅修改文档名，不影响简历抬头姓名）");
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
        toast.success("已更新文档名");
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
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4">
          <Brand />
          <nav aria-label="工作台导航" className="flex items-center gap-1">
            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
              <Link href="/resume-templates">
                <LayoutTemplate className="size-4" /> 模板库
              </Link>
            </Button>
            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
              <Link href="/guides">
                <BookOpen className="size-4" /> 写作指南
              </Link>
            </Button>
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
          <h1 className="text-3xl font-bold tracking-tight">我的简历</h1>
          <p className="mt-2 text-sm text-foreground/80">
            编辑排版、12 套模板、本地七维体检与全格式导出永久免费。
          </p>
          <p className="mt-1 text-sm text-foreground/80">
            配置个人 API 密钥（API Key）后，可开启 5 种招聘视角首筛、深度体检与对话改写。
          </p>
          {activeTab === "resumes" && summaries.length > 0 && (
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
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-foreground/75">
            <Link
              href="/privacy"
              className="inline-flex items-center gap-1 transition-colors hover:text-foreground hover:underline"
            >
              <Lock className="size-3" aria-hidden /> 简历与设置默认仅保存在当前浏览器 · 查看隐私说明
            </Link>
            <Link
              href="/resume-templates"
              className="inline-flex items-center gap-1 sm:hidden hover:text-foreground hover:underline"
            >
              <LayoutTemplate className="size-3" aria-hidden /> 模板库
            </Link>
            <Link
              href="/guides"
              className="inline-flex items-center gap-1 sm:hidden hover:text-foreground hover:underline"
            >
              <BookOpen className="size-3" aria-hidden /> 写作指南
            </Link>
          </div>
        </FadeIn>

        {/* 我的简历 / 投递看板标签切换 */}
        <div
          role="tablist"
          aria-label="工作台视图切换"
          className="mb-6 flex items-center gap-2 border-b border-border"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "resumes"}
            onClick={() => setActiveTab("resumes")}
            className={cn(
              "inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
              activeTab === "resumes"
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <FileText className="size-4" />
            我的简历
            <Badge variant="secondary" className="text-[11px] tabular-nums">
              {summaries.length}
            </Badge>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "applications"}
            onClick={() => setActiveTab("applications")}
            className={cn(
              "inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
              activeTab === "applications"
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <BriefcaseBusiness className="size-4" />
            投递看板
            <Badge variant="secondary" className="text-[11px] tabular-nums">
              {applicationCount}
            </Badge>
          </button>
        </div>

        {storageMode === "ephemeral" && (
          <div
            className="mb-6 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm"
            role="status"
          >
            <p className="font-medium text-warning-foreground">当前为临时体验模式</p>
            <p className="mt-1 text-foreground/80">
              当前浏览器限制了本地保存功能，刷新或关闭页面后修改会丢失；请换用常规窗口或导出 JSON 备份。
            </p>
          </div>
        )}

        {activeTab === "applications" ? (
          <ApplicationTracker
            summaries={summaries}
            onCountChange={setApplicationCount}
          />
        ) : (
          <>

        {/* 多简历搜索与标签筛选 */}
        {summaries.length > 1 && (
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <div className="relative min-w-52 flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索文档名、姓名、岗位或标签…"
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
          <p className="text-center text-sm text-foreground/80">加载中…</p>
        ) : error ? (
          <div className="rounded-2xl border border-dashed border-destructive/40 p-12 text-center">
            <p className="font-medium text-foreground">简历列表加载失败</p>
            <p className="mt-1 text-sm text-foreground/80">{error}</p>
            <Button variant="outline" className="mt-5" onClick={bumpReload}>
              <RefreshCw className="size-4" /> 重试
            </Button>
          </div>
        ) : summaries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/20 p-12 text-center">
            <p className="font-medium text-foreground">还没有简历，选一种方式立即开始</p>
            <p className="mt-1 text-sm text-foreground/80">
              支持从空白新建、导入已有 PDF / 文本 / JSON，或先载入官方范文体验体检流程。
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
          <div className="rounded-2xl border border-dashed border-border bg-muted/20 p-10 text-center">
            <p className="text-sm font-medium text-foreground/80">没有找到匹配的简历</p>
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
                            <Badge variant="secondary" className="shrink-0 text-[11px]">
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
                              <Pencil className="size-4" /> 修改文档名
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
                            <DropdownMenuItem onClick={() => openForkDialog(s)}>
                              <GitBranchPlus className="size-4" /> 按 JD 派生版本
                            </DropdownMenuItem>
                            {summaries.length > 1 && (
                              <DropdownMenuItem
                                onClick={() => {
                                  setDiffTargetId(s.id);
                                  setDiffOpen(true);
                                }}
                              >
                                <GitCompareArrows className="size-4" /> 对比版本差异
                              </DropdownMenuItem>
                            )}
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

                    {(s.targetCompany || s.targetRole) && (
                      <p className="mt-2 truncate text-xs text-primary">
                        定制目标：{[s.targetCompany, s.targetRole].filter(Boolean).join(" · ")}
                      </p>
                    )}

                    {s.tags && s.tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {s.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {ex && (
                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <span
                          className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium"
                          title={ex.checkupTitle}
                        >
                          <HeartPulse
                            className="size-3.5"
                            style={{ color: scoreTextVar(ex.checkupScore) }}
                          />
                          <span style={{ color: scoreTextVar(ex.checkupScore) }}>
                            体检 {ex.checkupScore}
                          </span>
                        </span>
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
                            title="简历内容已更新，上次首筛结果已过期，点击进入重新检测"
                          >
                            首筛已过期 · 再测一次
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
          </>
        )}
      </main>

      {/* 独立新建简历弹窗：消除双高亮歧义，默认突出经典单栏并标注点击即创建 */}
      <CreateResumeDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        mode={createMode}
        onModeChange={setCreateMode}
        sampleResume={sampleResume}
        onSelectTemplate={handleCreateWith}
        openerRef={createOpenerRef}
      />

      {/* 按 JD 派生定制版本 */}
      <Dialog
        open={Boolean(forkTarget)}
        onOpenChange={(v) => {
          if (!v && !forking) setForkTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <GitBranchPlus className="size-4 text-primary" />
              按 JD 派生定制版本
            </DialogTitle>
            <DialogDescription>
              基于「{forkTarget?.name}」生成独立副本，保留原简历不变；后续可随时对比版本差异。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="fork-company">目标公司（选填）</Label>
                <Input
                  id="fork-company"
                  value={forkCompany}
                  onChange={(e) => setForkCompany(e.target.value)}
                  placeholder="例：某互联网科技公司"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fork-role">目标岗位（选填）</Label>
                <Input
                  id="fork-role"
                  value={forkRole}
                  onChange={(e) => setForkRole(e.target.value)}
                  placeholder="例：2026 届前端工程师"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fork-jd">目标岗位 JD（选填，将同步到新简历的 JD 匹配面板）</Label>
              <Textarea
                id="fork-jd"
                rows={4}
                value={forkJdText}
                onChange={(e) => setForkJdText(e.target.value)}
                placeholder="粘贴目标岗位职责与任职要求，派生后进入编辑器可直接核对关键词匹配…"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={forking} onClick={() => setForkTarget(null)}>
              取消
            </Button>
            <Button variant="outline" disabled={forking} onClick={() => void submitFork(false)}>
              仅派生到列表
            </Button>
            <Button disabled={forking} onClick={() => void submitFork(true)}>
              派生并打开编辑
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 版本差异对比 */}
      <VersionDiffDialog
        open={diffOpen}
        onOpenChange={setDiffOpen}
        initialTargetId={diffTargetId}
        summaries={summaries}
      />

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

      {/* 修改文档名（解耦 basics.name） */}
      <Dialog open={Boolean(renameTarget)} onOpenChange={(v) => !v && setRenameTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>修改文档名</DialogTitle>
            <DialogDescription>
              仅用于我的简历列表识别，不会改动简历正文或导出文件里的个人姓名。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="resume-rename">文档名</Label>
            <Input
              id="resume-rename"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void submitRename()}
              placeholder="例：2026 届前端应届生-秋招投递版"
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
              placeholder="例：前端、秋招、应届生"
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
