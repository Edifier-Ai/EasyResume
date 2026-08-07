"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { motion } from "motion/react";
import { FadeIn } from "@/components/shared/Animated";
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
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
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
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  listResumeSummaries,
  getResume,
  saveResume,
  deleteResume,
} from "@/lib/db";
import { createResume, createSampleResume, createId } from "@/lib/schema";
import type { Resume, ResumeSummary } from "@/lib/types";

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

export function HomeClient() {
  const router = useRouter();
  const [summaries, setSummaries] = useState<ResumeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [renameTarget, setRenameTarget] = useState<ResumeSummary | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const refresh = useCallback(async () => {
    const list = await listResumeSummaries();
    setSummaries(list);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const openResume = (r: Resume) => {
    router.push(`/editor/${r.id}`);
  };

  const handleCreate = async () => {
    const resume = createResume("classic");
    await saveResume(resume);
    openResume(resume);
  };

  const handleSample = async () => {
    const resume = createSampleResume();
    await saveResume(resume);
    openResume(resume);
  };

  const handleDuplicate = async (s: ResumeSummary) => {
    const original = await getResume(s.id);
    if (!original) return;
    const copy: Resume = {
      ...structuredClone(original),
      id: createId(),
    };
    copy.basics = { ...copy.basics, name: `${copy.basics.name || "未命名"}（副本）` };
    copy.meta = { ...copy.meta, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    await saveResume(copy);
    toast.success("已复制一份简历");
    refresh();
  };

  const handleDelete = async (s: ResumeSummary) => {
    if (!window.confirm(`确定删除「${s.name}」？此操作不可恢复。`)) return;
    await deleteResume(s.id);
    toast.success("已删除");
    refresh();
  };

  const submitRename = async () => {
    if (!renameTarget) return;
    const resume = await getResume(renameTarget.id);
    if (resume) {
      resume.basics.name = renameValue.trim();
      await saveResume(resume);
      toast.success("已重命名");
    }
    setRenameTarget(null);
    refresh();
  };

  return (
    <div className="min-h-screen">
      {/* 顶栏 */}
      <header className="border-b border-border">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <FileText className="size-4" />
            </div>
            <span className="font-semibold">Easy Resume · 简单简历</span>
          </div>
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
            但过筛，需要真话。先体检，再让 5 位「大厂 HR」帮你挨打。
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Button size="lg" onClick={handleCreate}>
              <Plus className="size-4" /> 新建简历
            </Button>
            <Button size="lg" variant="outline" onClick={handleSample}>
              <Sparkles className="size-4" /> 用示例体验
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            数据全部存在你的浏览器本地，服务端零持久化
          </p>
        </FadeIn>

        {/* 简历列表（E1.10） */}
        {loading ? (
          <p className="text-center text-sm text-muted-foreground">加载中…</p>
        ) : summaries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-12 text-center text-muted-foreground">
            还没有简历，点击上方「新建简历」开始
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {summaries.map((s, i) => (
              <motion.div
                key={s.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: i * 0.05, ease: "easeOut" }}
              >
              <div
                className="group relative cursor-pointer rounded-xl border border-border bg-card p-4 transition-shadow hover:shadow-md"
                onClick={() => router.push(`/editor/${s.id}`)}
              >
                <div className="flex items-start justify-between">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{s.name}</p>
                    <p className="mt-0.5 truncate text-sm text-muted-foreground">
                      {s.label || "未填写求职意向"}
                    </p>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={(e) => e.stopPropagation()}
                        aria-label="更多操作"
                      >
                        <MoreHorizontal className="size-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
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
                        onClick={() => handleDelete(s)}
                      >
                        <Trash2 className="size-4" /> 删除
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <p className="mt-4 text-xs text-muted-foreground">
                  {s.templateId === "modern" ? "现代双栏" : "经典单栏"} · 更新于 {timeAgo(s.updatedAt)}
                </p>
              </div>
              </motion.div>
            ))}
          </div>
        )}
      </main>

      {/* 重命名 Dialog */}
      <Dialog open={Boolean(renameTarget)} onOpenChange={(v) => !v && setRenameTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>重命名简历</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label>姓名 / 标题</Label>
            <Input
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
