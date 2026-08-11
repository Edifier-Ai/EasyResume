"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type MouseEvent,
} from "react";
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
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/shared/Brand";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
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
  restoreLocalBackup,
} from "@/lib/db";
import {
  createResume,
  createSampleResume,
  createId,
  migrateResume,
  hashResumeContent,
} from "@/lib/schema";
import { exportResumeJSON } from "@/lib/export";
import { isFullBackupEnvelope, parseBackup } from "@/lib/backup";
import { revokeShare } from "@/lib/share";
import { ImportResumeDialog } from "@/components/editor/ImportResumeDialog";
import type {
  CheckupSnapshot,
  Resume,
  ResumeSummary,
  ScreeningReport,
  TemplateId,
} from "@/lib/types";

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

// ---------------------------------------------------------------------------
// F5：新建前模板选择——复用 shared/TemplateGallery（I1 抽出的共享组件，
// 真实 ResumePreview 缩略 + 懒渲染），元数据单一来源，不与 DesignPanel 双份维护。
// ---------------------------------------------------------------------------

/** 列表卡片的模板名：由共享 TEMPLATES 元数据派生，避免第二份硬编码 */
const TEMPLATE_LABEL: Record<TemplateId, string> = Object.fromEntries(
  TEMPLATES.map((t) => [t.id, t.label])
) as Record<TemplateId, string>;

const LAST_TEMPLATE_KEY = "easy-resume:last-template";

function readLastTemplate(): TemplateId {
  if (typeof window === "undefined") return "classic";
  try {
    const v = window.localStorage.getItem(LAST_TEMPLATE_KEY);
    if (v === "classic" || v === "modern" || v === "minimal" || v === "elegant") {
      return v;
    }
  } catch {
    // localStorage 不可用（隐私模式等），回落默认值
  }
  return "classic";
}

// ---------------------------------------------------------------------------
// F3-3：dashboard 侧 join 体检快照 + 最新首筛报告
// ---------------------------------------------------------------------------

interface CardExtras {
  snapshot?: CheckupSnapshot;
  latest?: ScreeningReport;
  prev?: ScreeningReport;
  /** 最新快照/报告的内容哈希与当前简历不一致 → 「已过期 · 再测一次」 */
  stale: boolean;
}

/** 分数文字色（对比度过 AA）。与 I6-④ 的 --score-text-* 同源；
 *  shared 版 scoreTextColor 落地后可替换此本地函数。 */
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

/** F3-3：列表就绪后，dashboard 侧自行 join 体检快照与最新首筛报告（逐条防御，
 *  单条失败只丢该条徽章，不影响列表渲染）。纯函数，便于在订阅回调里消费。 */
async function buildExtras(
  list: ResumeSummary[]
): Promise<Record<string, CardExtras>> {
  const entries = await Promise.all(
    list.map(async (s): Promise<[string, CardExtras | undefined]> => {
      try {
        const [resume, snapshot, reports] = await Promise.all([
          getResume(s.id),
          getCheckupSnapshot(s.id),
          listReportsForResume(s.id), // 已按 createdAt 倒序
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

// ---------------------------------------------------------------------------
// F6：软删除。完整快照持于模块级 Map，撤销窗口（6s）结束才真正 deleteResume。
// 放模块级是为了用户删完立即离开页面时，定时器依然能跑完真删。
// ---------------------------------------------------------------------------

const UNDO_WINDOW_MS = 6000;

const pendingDeletes = new Map<
  string,
  { resume: Resume; timer: ReturnType<typeof setTimeout> }
>();

export function HomeClient() {
  const router = useRouter();
  const [summaries, setSummaries] = useState<ResumeSummary[]>([]);
  const [extras, setExtras] = useState<Record<string, CardExtras>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [lastTemplate, setLastTemplate] = useState<TemplateId>(() => readLastTemplate());
  const [renameTarget, setRenameTarget] = useState<ResumeSummary | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ResumeSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const importRef = useRef<HTMLInputElement>(null);
  const createOpenerRef = useRef<HTMLButtonElement | null>(null);
  const storageMode = useSyncExternalStore(
    subscribeStorageMode,
    getStorageMode,
    () => "persistent"
  );
  // F5：新建弹窗里 4 张真实缩略的内容样本（TemplateThumb 会覆盖 templateId，
  // 样本只出内容不出版式）；纯展示，不落库
  const sampleResume = useMemo(() => createSampleResume(), []);

  /** 触发一次重新加载（挂载 / 重试 / 增删改后回流）。
   *  实际拉取写在 useEffect 的 .then/.catch 回调里（订阅式），
   *  避免 react-hooks/set-state-in-effect 误伤。 */
  const bumpReload = useCallback(() => setAttempt((n) => n + 1), []);
  const openCreateDialog = (event: MouseEvent<HTMLButtonElement>) => {
    createOpenerRef.current = event.currentTarget;
    setCreateOpen(true);
  };

  // F8-7：列表加载失败不再静默——错误态 + 重试按钮
  useEffect(() => {
    let cancelled = false;
    listResumeSummaries()
      .then(async (list) => {
        if (cancelled) return;
        setSummaries(list);
        setError(null);
        setLoading(false);
        // F3-3：join 体检快照与首筛报告（仍在订阅回调内，失败不影响列表）
        const ex = list.length > 0 ? await buildExtras(list) : {};
        if (!cancelled) setExtras(ex);
      })
      .catch((err: unknown) => {
        console.warn("[dashboard] 刷新简历列表失败", err);
        if (cancelled) return;
        setError(
          isDbUnavailable(err)
            ? "本地存储暂不可用（可能是隐私模式或浏览器限制）。数据没有丢，恢复后点重试。"
            : "简历列表读取出了点问题，重试一下。"
        );
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const openResume = (r: Resume) => {
    router.push(`/editor/${r.id}`);
  };

  // ---- F5：新建前先挑模板；localStorage 记住上次所选作为默认 ----
  const handleCreateWith = async (templateId: TemplateId) => {
    setCreateOpen(false);
    setLastTemplate(templateId);
    try {
      window.localStorage.setItem(LAST_TEMPLATE_KEY, templateId);
    } catch {
      // 记不住也不影响新建
    }
    try {
      const resume = createResume(templateId);
      await saveResume(resume);
      openResume(resume);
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
      const resume = createSampleResume();
      await saveResume(resume);
      openResume(resume);
    } catch (err) {
      console.warn("[dashboard] 创建示例简历失败", err);
      toast.error("示例简历没建起来", {
        description: isDbUnavailable(err)
          ? "本地存储暂不可用，稍后再试"
          : "请重试",
      });
    }
  };

  const handleDuplicate = async (s: ResumeSummary) => {
    try {
      const original = await getResume(s.id);
      if (!original) {
        toast.error("复制失败", { description: "读不到这份简历，刷新页面试试" });
        return;
      }
      const copy: Resume = {
        ...structuredClone(original),
        id: createId(),
      };
      copy.basics = { ...copy.basics, name: `${copy.basics.name || "未命名"}（副本）` };
      copy.meta = { ...copy.meta, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
      await saveResume(copy);
      toast.success("已复制一份简历");
      bumpReload();
    } catch (err) {
      console.warn("[dashboard] 复制简历失败", err);
      toast.error("复制失败", {
        description: isDbUnavailable(err) ? "本地存储暂不可用，稍后再试" : "请重试",
      });
    }
  };

  // ---- F7-2：dashboard 级导入 = 「新建一份简历」（生成新 id），不复用编辑器覆盖逻辑 ----
  const handleImportClick = () => importRef.current?.click();

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // 允许再次选择同一文件
    if (!file) return;
    try {
      const raw: unknown = JSON.parse(await file.text());
      const backup = parseBackup(raw);
      if (!backup || backup.resumes.length + backup.reports.length === 0) {
        throw new Error("无法识别的 Easy Resume JSON");
      }

      if (isFullBackupEnvelope(raw)) {
        const restored = await restoreLocalBackup(backup);
        toast.success(
          `已还原 ${restored.resumes} 份简历、${restored.reports} 份首筛报告`,
          restored.skipped > 0
            ? { description: `${restored.skipped} 条无效或不可迁移的数据已跳过` }
            : undefined
        );
        bumpReload();
        return;
      }

      const candidate = backup.resumes[0];
      const migrated = migrateResume(candidate); // 缺损/旧版数据兜底
      const fresh: Resume = { ...migrated, id: createId() }; // 新 id，绝不覆盖现有简历
      await saveResume(fresh);
      toast.success(`已导入「${fresh.basics.name?.trim() || "未命名简历"}」`, {
        description: "作为新简历加入列表，不影响已有数据",
      });
      bumpReload();
    } catch (err) {
      console.warn("[dashboard] 导入失败", err);
      toast.error("这份文件读不懂", {
        description: "请选择 Easy Resume 导出的 JSON 备份（编辑器导出或设置页备份）",
      });
    }
  };

  // ---- F6：软删除 + 撤销 toast ----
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
        // 拿不到完整快照就没法保证可撤销：宁可取消，不做无法挽回的硬删
        setDeleteTarget(null);
        toast.error("删除已取消", { description: "读取简历失败，无法保证可撤销，请稍后重试" });
        return;
      }
      setDeleteTarget(null);
      setSummaries((prev) => prev.filter((x) => x.id !== target.id)); // 立即从列表移除
      const timer = setTimeout(() => {
        pendingDeletes.delete(target.id);
        // 窗口结束才真正删除；本地原子清理提交后，再有界尽力撤回公开分享。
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

            // 本地提交是删除的主成功条件；先级联删除，远端撤回随后有界尽力执行。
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
            toast.error("删除没有完成", {
              description: "本地存储写入失败，回到列表再删一次",
            });
            bumpReload();
          }
        })();
      }, UNDO_WINDOW_MS);
      pendingDeletes.set(target.id, { resume: snapshot, timer });
      const tid = toast.success(`已删除「${target.name}」`, {
        description: "6 秒内可撤销，窗口结束才真正删除",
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
      await saveResume(entry.resume); // 恢复完整快照
      toast.success("捞回来了，简历完好");
      bumpReload();
    } catch (err) {
      console.warn("[dashboard] 撤销删除失败", err);
      toast.error("恢复失败", { description: "本地存储写入失败，刷新页面后重试" });
    }
  };

  /** 删除确认弹窗里的「导出 JSON 备份」次级入口 */
  const exportBackup = async (id: string) => {
    try {
      const resume = await getResume(id);
      if (!resume) {
        toast.error("读不到这份简历", { description: "它可能已被删除，刷新页面试试" });
        return;
      }
      exportResumeJSON(resume);
    } catch (err) {
      console.warn("[dashboard] 导出备份失败", err);
      toast.error("导出备份失败", { description: "本地存储读取失败，请重试" });
    }
  };

  const submitRename = async () => {
    if (!renameTarget) return;
    try {
      const resume = await getResume(renameTarget.id);
      if (resume) {
        resume.basics.name = renameValue.trim();
        await saveResume(resume);
        toast.success("已重命名");
      }
    } catch (err) {
      console.warn("[dashboard] 重命名失败", err);
      toast.error("重命名没保存上", {
        description: isDbUnavailable(err) ? "本地存储暂不可用，稍后再试" : "请重试",
      });
    }
    setRenameTarget(null);
    bumpReload();
  };

  return (
    <div className="min-h-screen">
      {/* 隐藏的文件导入入口（F7-2）：渲染在组件树顶层，不随任何弹层卸载 */}
      <input
        ref={importRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        tabIndex={-1}
        aria-hidden
        onChange={handleImportFile}
      />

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
        <FadeIn className="mb-10 text-center">
          <h1 className="text-3xl font-bold tracking-tight">写简历，本该这么简单</h1>
          <p className="mt-2 text-muted-foreground">
            但过筛，需要真话。先体检，再让 5 位「大厂 HR」帮你挑刺。
          </p>
          {summaries.length > 0 && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Button size="lg" onClick={openCreateDialog}>
                <Plus className="size-4" /> 新建简历
              </Button>
              <Button size="lg" variant="outline" onClick={() => setImportOpen(true)}>
                <Download className="size-4" /> 导入旧简历
              </Button>
              <Button size="lg" variant="outline" onClick={handleSample}>
                <Sparkles className="size-4" /> 用示例体验
              </Button>
            </div>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            简历与设置保存在浏览器本地；只有你主动发布的脱敏分享会在服务端保留 30 天
          </p>
        </FadeIn>

        {storageMode === "ephemeral" && (
          <div
            className="mb-6 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm"
            role="status"
          >
            <p className="font-medium text-warning-foreground">当前为临时体验模式</p>
            <p className="mt-1 text-muted-foreground">
              这个浏览器未提供或阻止了 IndexedDB。你仍可新建和体验，但刷新或关闭页面后数据会丢失；请换用允许站点存储的浏览器完成正式简历。
            </p>
          </div>
        )}

        {/* 简历列表（E1.10） */}
        {loading ? (
          <p className="text-center text-sm text-muted-foreground">加载中…</p>
        ) : error ? (
          <div className="rounded-2xl border border-dashed border-destructive/40 p-12 text-center">
            <p className="font-medium">简历列表没加载出来</p>
            <p className="mt-1 text-sm text-muted-foreground">{error}</p>
            <Button variant="outline" className="mt-5" onClick={bumpReload}>
              <RefreshCw className="size-4" /> 重试
            </Button>
          </div>
        ) : summaries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-12 text-center">
            <p className="font-medium">5 位 HR 已就位，就差你的简历了</p>
            <p className="mt-1 text-sm text-muted-foreground">
              新建一份，或先用示例看看他们怎么毒舌。
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <Button onClick={openCreateDialog}>
                <Plus className="size-4" /> 新建简历
              </Button>
              <Button variant="outline" onClick={() => setImportOpen(true)}>
                <Download className="size-4" /> 导入旧简历
              </Button>
              <Button variant="outline" onClick={handleSample}>
                <Sparkles className="size-4" /> 用示例体验
              </Button>
            </div>
            <p className="mt-6 text-sm text-muted-foreground">
              换设备了？
              <button
                type="button"
                onClick={handleImportClick}
                className="mx-1 text-primary underline underline-offset-4 hover:opacity-80"
              >
                导入 JSON 备份
              </button>
              恢复你的简历
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {summaries.map((s, i) => {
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
                transition={{ duration: 0.3, delay: i * 0.05, ease: "easeOut" }}
              >
              {/* I6-1：卡片整体由简历名的 stretched-link 覆盖（after:absolute after:inset-0），
                  键盘可达且不嵌套 role=button；菜单容器 relative z-10 浮于链接之上 */}
              <div className="group relative rounded-xl border border-border bg-card p-4 transition-shadow hover:shadow-md">
                <div className="flex items-start justify-between">
                  <div className="min-w-0">
                    <Link
                      href={`/editor/${s.id}`}
                      className="block truncate rounded-sm font-semibold after:absolute after:inset-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none hover:text-primary"
                    >
                      {s.name}
                    </Link>
                    <p className="mt-0.5 truncate text-sm text-muted-foreground">
                      {s.label || "HR 还不知道你想投什么岗"}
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
                        <FileText className="size-4" /> 打开
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          setRenameTarget(s);
                          setRenameValue(s.name === "未命名简历" ? "" : s.name);
                        }}
                      >
                        <Pencil className="size-4" /> 重命名
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleDuplicate(s)}>
                        <Copy className="size-4" /> 复制
                      </DropdownMenuItem>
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

                {/* F3-3：体检分数 + 最近首筛 + 过期钩子（dashboard 侧 join） */}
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
                        {trend !== null && trend !== 0 && (
                          trend > 0 ? (
                            <ArrowUp className="size-3 text-success" aria-label="较上次上升" />
                          ) : (
                            <ArrowDown className="size-3 text-destructive" aria-label="较上次下降" />
                          )
                        )}
                      </span>
                    )}
                    {ex.stale && (
                      <span
                        className="inline-flex items-center rounded-md bg-warning px-1.5 py-0.5 text-xs font-medium text-warning-foreground"
                        title="简历内容已更新，上次结果不再作数——点卡片进去再测一次"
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

      {/* F5：新建前模板选择——复用 shared/TemplateGallery（I1 抽出的共享组件），
          真实缩略而非骨架示意；columns=4 为该组件面向新建弹窗的宽场景预设 */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent
          className="sm:max-w-2xl"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            createOpenerRef.current?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>先挑个模板</DialogTitle>
            <DialogDescription>
              12 套模板都能在编辑器里随时换，内容不会丢。上次用的是「
              {TEMPLATE_LABEL[lastTemplate]}」，已替你默认选中。
            </DialogDescription>
          </DialogHeader>
          <TemplateGallery
            resume={sampleResume}
            selected={lastTemplate}
            onSelect={handleCreateWith}
            columns={4}
          />
        </DialogContent>
      </Dialog>

      {/* 导入旧简历（粘贴文本 / 上传 PDF → 结构化识别 → 新建简历跳编辑器） */}
      <ImportResumeDialog open={importOpen} onOpenChange={setImportOpen} />

      {/* F6：删除确认（受控 Dialog；ConfirmDialog 为 trigger-based 不适配菜单项，此处受控自建） */}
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
              删除后 6 秒内可在提示里撤销，窗口结束才真正删除。稳妥起见，也可以先导出一份备份。
            </DialogDescription>
          </DialogHeader>
          <div className="-mt-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={deleting}
              onClick={() => deleteTarget && exportBackup(deleteTarget.id)}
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

      {/* 重命名 Dialog */}
      <Dialog open={Boolean(renameTarget)} onOpenChange={(v) => !v && setRenameTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>重命名简历</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="resume-rename">姓名 / 标题</Label>
            <Input
              id="resume-rename"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submitRename()}
              placeholder="例：王晓明"
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameTarget(null)}>
              取消
            </Button>
            <Button onClick={submitRename}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
