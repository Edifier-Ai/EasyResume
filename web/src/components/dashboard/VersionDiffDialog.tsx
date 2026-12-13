"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, GitCompareArrows, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { diffResumes, getResume } from "@/lib/db";
import type {
  DiffChangeKind,
  Resume,
  ResumeDiffResult,
  ResumeFieldDiff,
  ResumeSummary,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const KIND_META: Record<DiffChangeKind, { label: string; cls: string }> = {
  added: {
    label: "新增",
    cls: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  removed: {
    label: "删除",
    cls: "border-red-200 bg-red-50 text-red-700 dark:border-red-800/60 dark:bg-red-950/60 dark:text-red-300",
  },
  modified: {
    label: "修改",
    cls: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300",
  },
};

function FieldDiffRow({ diff }: { diff: ResumeFieldDiff }) {
  const meta = KIND_META[diff.kind];
  return (
    <div className="rounded-lg border border-border bg-background p-2.5 text-xs">
      <div className="flex items-center gap-2">
        <span className="font-medium text-foreground">{diff.label}</span>
        <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium", meta.cls)}>
          {meta.label}
        </span>
      </div>
      <div className="mt-1.5 space-y-1 leading-relaxed">
        {diff.before && (
          <p className="rounded bg-red-500/10 px-2 py-1 text-foreground/85 line-through decoration-red-500/60">
            {diff.before}
          </p>
        )}
        {diff.after && (
          <p className="rounded bg-emerald-500/10 px-2 py-1 text-foreground">
            {diff.after}
          </p>
        )}
      </div>
    </div>
  );
}

export function VersionDiffDialog({
  open,
  onOpenChange,
  initialTargetId,
  summaries,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTargetId: string | null;
  summaries: ResumeSummary[];
}) {
  const defaults = useMemo(() => {
    if (summaries.length === 0) return { baseId: "", targetId: "" };
    const chosenTarget =
      summaries.find((s) => s.id === initialTargetId) ?? summaries[0];
    const parentCandidate = chosenTarget.parentId
      ? summaries.find((s) => s.id === chosenTarget.parentId)
      : undefined;
    const fallbackBase =
      parentCandidate ??
      summaries.find((s) => s.id !== chosenTarget.id) ??
      summaries[0];
    return { baseId: fallbackBase.id, targetId: chosenTarget.id };
  }, [initialTargetId, summaries]);

  const [overridePair, setOverridePair] = useState<{
    scopeKey: string;
    baseId?: string;
    targetId?: string;
  }>({ scopeKey: "" });

  const scopeKey = `${open ? "open" : "closed"}:${initialTargetId ?? ""}`;
  const activeOverride = overridePair.scopeKey === scopeKey ? overridePair : undefined;
  const baseId = activeOverride?.baseId ?? defaults.baseId;
  const targetId = activeOverride?.targetId ?? defaults.targetId;

  const pairKey =
    open && baseId && targetId && baseId !== targetId
      ? `${baseId}::${targetId}`
      : "";

  const [loadedPair, setLoadedPair] = useState<{
    key: string;
    baseResume: Resume | null;
    targetResume: Resume | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    if (!pairKey) return;
    let cancelled = false;
    Promise.all([getResume(baseId), getResume(targetId)])
      .then(([base, target]) => {
        if (cancelled) return;
        if (!base || !target) {
          setLoadedPair({
            key: pairKey,
            baseResume: null,
            targetResume: null,
            error: "未读取到对应简历，请刷新列表后重试。",
          });
        } else {
          setLoadedPair({
            key: pairKey,
            baseResume: base,
            targetResume: target,
            error: null,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadedPair({
            key: pairKey,
            baseResume: null,
            targetResume: null,
            error: "读取简历失败，请稍后重试。",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [pairKey, baseId, targetId]);

  const loading = Boolean(pairKey) && loadedPair?.key !== pairKey;
  const error = loadedPair?.key === pairKey ? loadedPair.error : null;

  const diff: ResumeDiffResult | null = useMemo(() => {
    if (!pairKey || loadedPair?.key !== pairKey) return null;
    if (!loadedPair.baseResume || !loadedPair.targetResume) return null;
    return diffResumes(loadedPair.baseResume, loadedPair.targetResume);
  }, [pairKey, loadedPair]);

  const setBaseId = (nextBaseId: string) => {
    setOverridePair((prev) => ({
      scopeKey,
      baseId: nextBaseId,
      targetId: prev.scopeKey === scopeKey ? prev.targetId : undefined,
    }));
  };

  const setTargetId = (nextTargetId: string) => {
    setOverridePair((prev) => ({
      scopeKey,
      baseId: prev.scopeKey === scopeKey ? prev.baseId : undefined,
      targetId: nextTargetId,
    }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GitCompareArrows className="size-4 text-primary" />
            对比简历版本差异
          </DialogTitle>
          <DialogDescription>
            选择任意两份简历，查看文档设置、基本信息、模块与条目的新增、删除和修改。
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
          <div className="space-y-1.5">
            <Label htmlFor="diff-base-select">基准版本（原版）</Label>
            <Select value={baseId} onValueChange={setBaseId}>
              <SelectTrigger id="diff-base-select" aria-label="选择基准版本">
                <SelectValue placeholder="选择基准简历" />
              </SelectTrigger>
              <SelectContent>
                {summaries.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="hidden pb-2 text-muted-foreground sm:block">
            <ArrowRight className="size-4" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="diff-target-select">对比版本（新版 / 派生版）</Label>
            <Select value={targetId} onValueChange={setTargetId}>
              <SelectTrigger id="diff-target-select" aria-label="选择对比版本">
                <SelectValue placeholder="选择对比简历" />
              </SelectTrigger>
              <SelectContent>
                {summaries.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {baseId && targetId && baseId === targetId ? (
          <p className="rounded-lg border border-border bg-muted/30 p-4 text-center text-sm text-foreground/80">
            请选择两份不同的简历进行差异对比。
          </p>
        ) : loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-foreground/80">
            <Loader2 className="size-4 animate-spin text-primary" /> 正在对比内容差异…
          </div>
        ) : error ? (
          <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </p>
        ) : diff ? (
          <div className="space-y-4">
            {/* 汇总指标 */}
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs">
              <span className="font-medium text-foreground">变更汇总：</span>
              <Badge variant="secondary">文档与配置 {diff.summary.metaChanged}</Badge>
              <Badge variant="secondary">基本信息 {diff.summary.basicsChanged}</Badge>
              <Badge variant="secondary">
                模块 +{diff.summary.sectionsAdded} / -{diff.summary.sectionsRemoved} / 改{" "}
                {diff.summary.sectionsModified}
              </Badge>
              <Badge variant="secondary">
                条目 +{diff.summary.itemsAdded} / -{diff.summary.itemsRemoved} / 改{" "}
                {diff.summary.itemsModified}
              </Badge>
            </div>

            {!diff.hasChanges ? (
              <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-foreground/80">
                两份简历的内容与配置完全一致，未发现差异。
              </div>
            ) : (
              <div className="space-y-4">
                {diff.metaChanges.length > 0 && (
                  <section className="space-y-2">
                    <h3 className="text-sm font-semibold">文档与目标岗位信息</h3>
                    <div className="space-y-2">
                      {diff.metaChanges.map((item) => (
                        <FieldDiffRow key={item.field} diff={item} />
                      ))}
                    </div>
                  </section>
                )}

                {diff.basicsChanges.length > 0 && (
                  <section className="space-y-2">
                    <h3 className="text-sm font-semibold">基本信息变更</h3>
                    <div className="space-y-2">
                      {diff.basicsChanges.map((item) => (
                        <FieldDiffRow key={item.field} diff={item} />
                      ))}
                    </div>
                  </section>
                )}

                {diff.sectionChanges.length > 0 && (
                  <section className="space-y-3">
                    <h3 className="text-sm font-semibold">模块与条目变更</h3>
                    {diff.sectionChanges.map((sec) => {
                      const secMeta = KIND_META[sec.kind];
                      return (
                        <div
                          key={`${sec.sectionId}-${sec.kind}`}
                          className="space-y-2 rounded-xl border border-border bg-card p-3"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-foreground">
                              {sec.title}
                            </span>
                            <span
                              className={cn(
                                "rounded-full border px-2 py-0.5 text-[11px] font-medium",
                                secMeta.cls
                              )}
                            >
                              模块{secMeta.label}
                            </span>
                            {sec.titleChanged && (
                              <span className="text-xs text-foreground/75">
                                标题：{sec.titleChanged.before} → {sec.titleChanged.after}
                              </span>
                            )}
                            {sec.visibilityChanged && (
                              <span className="text-xs text-foreground/75">
                                显示状态：{sec.visibilityChanged.before ? "显示" : "隐藏"} →{" "}
                                {sec.visibilityChanged.after ? "显示" : "隐藏"}
                              </span>
                            )}
                          </div>
                          {sec.items.length > 0 && (
                            <div className="space-y-2">
                              {sec.items.map((item) => {
                                const itemMeta = KIND_META[item.kind];
                                return (
                                  <div
                                    key={`${item.itemId}-${item.kind}`}
                                    className="space-y-1.5 rounded-lg border border-border/80 bg-muted/20 p-2.5"
                                  >
                                    <div className="flex items-center gap-2 text-xs">
                                      <span className="font-medium text-foreground">
                                        {item.heading}
                                      </span>
                                      <span
                                        className={cn(
                                          "rounded-full border px-2 py-0.5 text-[11px] font-medium",
                                          itemMeta.cls
                                        )}
                                      >
                                        条目{itemMeta.label}
                                      </span>
                                    </div>
                                    {item.fields.map((field) => (
                                      <FieldDiffRow
                                        key={`${item.itemId}-${field.field}`}
                                        diff={field}
                                      />
                                    ))}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </section>
                )}
              </div>
            )}
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            关闭
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
