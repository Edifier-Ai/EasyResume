"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  BriefcaseBusiness,
  ExternalLink,
  FileText,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { APPLICATION_STATUS_LABELS } from "@/lib/copy";
import {
  createApplication,
  deleteApplication,
  listApplications,
  updateApplication,
} from "@/lib/db";
import type {
  ApplicationRecord,
  ApplicationStatus,
  ResumeSummary,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const STATUS_ORDER: readonly ApplicationStatus[] = [
  "saved",
  "applied",
  "screening",
  "interview",
  "offer",
  "rejected",
];

const STATUS_BADGE_CLASS: Record<ApplicationStatus, string> = {
  saved: "border-border bg-muted text-foreground/80",
  applied:
    "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-800/60 dark:bg-blue-950/60 dark:text-blue-300",
  screening:
    "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300",
  interview:
    "border-purple-200 bg-purple-50 text-purple-800 dark:border-purple-800/60 dark:bg-purple-950/60 dark:text-purple-300",
  offer:
    "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300",
  rejected: "border-border bg-muted/60 text-muted-foreground",
};

interface ApplicationFormState {
  company: string;
  role: string;
  resumeId: string;
  status: ApplicationStatus;
  salaryRange: string;
  link: string;
  notes: string;
  jdText: string;
}

function emptyForm(defaultResumeId: string): ApplicationFormState {
  return {
    company: "",
    role: "",
    resumeId: defaultResumeId,
    status: "applied",
    salaryRange: "",
    link: "",
    notes: "",
    jdText: "",
  };
}

function safeExternalUrl(raw?: string): string | null {
  if (!raw?.trim()) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function ApplicationTracker({
  summaries,
  onCountChange,
}: {
  summaries: ResumeSummary[];
  onCountChange?: (count: number) => void;
}) {
  const [records, setRecords] = useState<ApplicationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | "all">("all");
  const [query, setQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<ApplicationFormState>(() =>
    emptyForm(summaries[0]?.id ?? "")
  );

  const summaryMap = useMemo(
    () => new Map(summaries.map((s) => [s.id, s])),
    [summaries]
  );

  const reload = useCallback(() => {
    setReloadTick((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    listApplications()
      .then((list) => {
        if (cancelled) return;
        setRecords(list);
        onCountChange?.(list.length);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        toast.error("读取投递记录失败，请稍后重试");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick, onCountChange]);

  const counts = useMemo(() => {
    const map: Record<ApplicationStatus, number> = {
      saved: 0,
      applied: 0,
      screening: 0,
      interview: 0,
      offer: 0,
      rejected: 0,
    };
    for (const r of records) {
      map[r.status] += 1;
    }
    return map;
  }, [records]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.company.toLowerCase().includes(q) ||
        r.role.toLowerCase().includes(q) ||
        r.resumeTitle.toLowerCase().includes(q) ||
        r.notes.toLowerCase().includes(q)
      );
    });
  }, [records, statusFilter, query]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm(summaries[0]?.id ?? ""));
    setDialogOpen(true);
  };

  const openEdit = (record: ApplicationRecord) => {
    setEditingId(record.id);
    setForm({
      company: record.company,
      role: record.role,
      resumeId: record.resumeId,
      status: record.status,
      salaryRange: record.salaryRange ?? "",
      link: record.link ?? "",
      notes: record.notes,
      jdText: record.jdText ?? "",
    });
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (!form.company.trim() || !form.role.trim()) {
      toast.error("请填写目标公司与岗位名称");
      return;
    }
    setSaving(true);
    try {
      const linked = summaryMap.get(form.resumeId);
      const resumeTitle = linked?.name ?? (form.resumeId ? "已关联简历" : "未关联简历");
      if (editingId) {
        await updateApplication(editingId, {
          company: form.company,
          role: form.role,
          resumeId: form.resumeId,
          resumeTitle,
          status: form.status,
          salaryRange: form.salaryRange.trim() || undefined,
          link: form.link.trim() || undefined,
          notes: form.notes,
          jdText: form.jdText.trim() || undefined,
        });
        toast.success("已更新投递记录");
      } else {
        await createApplication({
          company: form.company,
          role: form.role,
          resumeId: form.resumeId,
          resumeTitle,
          status: form.status,
          salaryRange: form.salaryRange,
          link: form.link,
          notes: form.notes,
          jdText: form.jdText,
        });
        toast.success("已添加投递记录");
      }
      setDialogOpen(false);
      await reload();
    } catch {
      toast.error("保存投递记录失败，请重试");
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (id: string, nextStatus: ApplicationStatus) => {
    try {
      await updateApplication(id, { status: nextStatus });
      setRecords((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: nextStatus } : item))
      );
      toast.success(`状态已更新为「${APPLICATION_STATUS_LABELS[nextStatus]}」`);
    } catch {
      toast.error("更新状态失败，请重试");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteApplication(id);
      toast.success("已删除投递记录");
      await reload();
    } catch {
      toast.error("删除失败，请重试");
    }
  };

  return (
    <div className="space-y-5">
      {/* 顶部工具条 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-52 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索公司、岗位、简历或备注…"
            aria-label="搜索投递记录"
            className="h-9 pl-8 pr-8 text-sm"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="清空搜索"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
        <Button onClick={openCreate}>
          <Plus className="size-4" /> 新增投递记录
        </Button>
      </div>

      {/* 6 状态筛选条 */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setStatusFilter("all")}
          className={cn(
            "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
            statusFilter === "all"
              ? "border-primary bg-primary/10 text-primary"
              : "border-border text-foreground/75 hover:bg-muted"
          )}
        >
          全部（{records.length}）
        </button>
        {STATUS_ORDER.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              statusFilter === st
                ? "border-primary bg-primary/10 text-primary"
                : "border-border text-foreground/75 hover:bg-muted"
            )}
          >
            {APPLICATION_STATUS_LABELS[st]}（{counts[st]}）
          </button>
        ))}
      </div>

      {/* 列表内容 */}
      {loading ? (
        <p className="py-10 text-center text-sm text-foreground/80">加载投递记录中…</p>
      ) : records.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-muted/20 p-12 text-center">
          <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
            <BriefcaseBusiness className="size-5" aria-hidden />
          </span>
          <p className="mt-3 font-medium text-foreground">还没有投递记录</p>
          <p className="mt-1 text-sm text-foreground/80">
            记录已投岗位、使用的简历版本与面试进度，所有数据仅保存在当前浏览器。
          </p>
          <Button className="mt-5" onClick={openCreate}>
            <Plus className="size-4" /> 添加第一条投递
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-muted/20 p-10 text-center">
          <p className="text-sm font-medium text-foreground/80">当前筛选下没有投递记录</p>
          <Button
            variant="ghost"
            size="sm"
            className="mt-3"
            onClick={() => {
              setStatusFilter("all");
              setQuery("");
            }}
          >
            重置筛选
          </Button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {filtered.map((record) => {
            const linkedSummary = summaryMap.get(record.resumeId);
            const safeLink = safeExternalUrl(record.link);
            return (
              <div
                key={record.id}
                className="flex flex-col justify-between rounded-xl border border-border bg-card p-4 shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold text-foreground">
                        {record.company}
                      </p>
                      <p className="truncate text-sm text-foreground/80">
                        {record.role}
                        {record.salaryRange ? ` · ${record.salaryRange}` : ""}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium",
                        STATUS_BADGE_CLASS[record.status]
                      )}
                    >
                      {APPLICATION_STATUS_LABELS[record.status]}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-foreground/75">
                    {linkedSummary ? (
                      <Link
                        href={`/editor/${linkedSummary.id}`}
                        className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 font-medium text-foreground hover:text-primary"
                      >
                        <FileText className="size-3.5 text-primary" />
                        {linkedSummary.name}
                      </Link>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md bg-muted/60 px-2 py-1 text-muted-foreground">
                        <FileText className="size-3.5" />
                        {record.resumeTitle || "未关联简历"}
                      </span>
                    )}
                    {safeLink && (
                      <a
                        href={safeLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                      >
                        岗位链接 <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>

                  {record.notes.trim() && (
                    <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-foreground/80">
                      {record.notes}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                  <div className="flex items-center gap-2">
                    <Select
                      value={record.status}
                      onValueChange={(val) =>
                        void handleQuickStatus(record.id, val as ApplicationStatus)
                      }
                    >
                      <SelectTrigger
                        aria-label={`修改「${record.company}」投递状态`}
                        className="h-7 w-28 text-xs"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUS_ORDER.map((st) => (
                          <SelectItem key={st} value={st} className="text-xs">
                            {APPLICATION_STATUS_LABELS[st]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <span className="text-xs text-muted-foreground">
                      {record.appliedAt.slice(0, 10)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    {linkedSummary && (
                      <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" asChild>
                        <Link href={`/editor/${linkedSummary.id}`}>编辑简历</Link>
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`编辑「${record.company}」投递记录`}
                      onClick={() => openEdit(record)}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <ConfirmDialog
                      trigger={
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          className="text-destructive hover:text-destructive"
                          aria-label={`删除「${record.company}」投递记录`}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      }
                      title="删除这条投递记录？"
                      description={`将删除「${record.company} · ${record.role}」的本地记录，不影响已关联的简历文件。`}
                      confirmLabel="删除"
                      onConfirm={() => void handleDelete(record.id)}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 新增 / 编辑投递记录弹窗 */}
      <Dialog open={dialogOpen} onOpenChange={(o) => !saving && setDialogOpen(o)}>
        <DialogContent className="max-h-[88dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingId ? "编辑投递记录" : "新增投递记录"}</DialogTitle>
            <DialogDescription>
              关联你投递时使用的简历版本，便于复盘面试与按岗位迭代。
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="app-company">目标公司</Label>
                <Input
                  id="app-company"
                  value={form.company}
                  onChange={(e) => setForm((f) => ({ ...f, company: e.target.value }))}
                  placeholder="例：某互联网科技公司"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="app-role">目标岗位</Label>
                <Input
                  id="app-role"
                  value={form.role}
                  onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
                  placeholder="例：2026 届前端开发工程师（校招）"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="app-resume">关联简历版本</Label>
                <Select
                  value={form.resumeId || "__none__"}
                  onValueChange={(v) =>
                    setForm((f) => ({ ...f, resumeId: v === "__none__" ? "" : v }))
                  }
                >
                  <SelectTrigger id="app-resume" aria-label="选择关联简历">
                    <SelectValue placeholder="选择关联简历" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">暂不关联简历</SelectItem>
                    {summaries.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="app-status">当前进度</Label>
                <Select
                  value={form.status}
                  onValueChange={(v) =>
                    setForm((f) => ({ ...f, status: v as ApplicationStatus }))
                  }
                >
                  <SelectTrigger id="app-status" aria-label="选择投递进度">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_ORDER.map((st) => (
                      <SelectItem key={st} value={st}>
                        {APPLICATION_STATUS_LABELS[st]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="app-salary">薪资范围（选填）</Label>
                <Input
                  id="app-salary"
                  value={form.salaryRange}
                  onChange={(e) => setForm((f) => ({ ...f, salaryRange: e.target.value }))}
                  placeholder="例：18k–25k · 15 薪"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="app-link">岗位链接（选填）</Label>
                <Input
                  id="app-link"
                  value={form.link}
                  onChange={(e) => setForm((f) => ({ ...f, link: e.target.value }))}
                  placeholder="例：https://jobs.example.com/123"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="app-notes">跟进备注（选填）</Label>
              <Textarea
                id="app-notes"
                rows={3}
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="记录内推人、笔试时间、一面反馈或待准备的问题…"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" disabled={saving} onClick={() => setDialogOpen(false)}>
              取消
            </Button>
            <Button disabled={saving} onClick={() => void handleSubmit()}>
              {editingId ? "保存修改" : "添加记录"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
