"use client";

import type { RefObject } from "react";
import { FileText, FileUp, Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TEMPLATES, TemplateThumb } from "@/components/shared/TemplateGallery";
import { ATS_RISK_BADGE, type AtsRisk } from "@/lib/content/templates";
import type { Resume, TemplateId } from "@/lib/types";
import { cn } from "@/lib/utils";

export type CreateResumeMode = "blank" | "sample" | "import";

const MODE_OPTIONS: readonly {
  mode: CreateResumeMode;
  label: string;
  Icon: typeof FileText;
}[] = [
  { mode: "blank", label: "空白新建", Icon: FileText },
  { mode: "sample", label: "套用范文示例", Icon: Sparkles },
  { mode: "import", label: "导入 PDF / 文本 / JSON", Icon: FileUp },
];

const RISK_BADGE_CLASS: Record<AtsRisk, string> = {
  低: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300",
  中: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300",
  高: "border-red-200 bg-red-50 text-red-700 dark:border-red-800/60 dark:bg-red-950/60 dark:text-red-300",
};

export function CreateResumeDialog({
  open,
  onOpenChange,
  mode,
  onModeChange,
  sampleResume,
  onSelectTemplate,
  openerRef,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: CreateResumeMode;
  onModeChange: (mode: CreateResumeMode) => void;
  sampleResume: Resume;
  onSelectTemplate: (templateId: TemplateId) => void;
  openerRef?: RefObject<HTMLButtonElement | null>;
}) {
  const actionHint = mode === "import" ? "选此模板导入" : "点击即创建";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl"
        onCloseAutoFocus={(event) => {
          if (!openerRef?.current) return;
          event.preventDefault();
          openerRef.current.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>新建简历</DialogTitle>
          <DialogDescription>
            先选起步方式，再点击下方任意模板即可立即创建（编辑时随时可切换模板且不丢失内容）。
          </DialogDescription>
        </DialogHeader>

        {/* 步骤 1：柔和中性分段控件，避免与下方推荐模板产生双蓝色高亮歧义 */}
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-foreground/80">第一步：选择起步方式</p>
          <div
            role="radiogroup"
            aria-label="选择起步方式"
            className="grid grid-cols-1 gap-1.5 rounded-lg bg-muted p-1 sm:grid-cols-3"
          >
            {MODE_OPTIONS.map(({ mode: itemMode, label, Icon }) => {
              const active = mode === itemMode;
              return (
                <button
                  key={itemMode}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onModeChange(itemMode)}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors",
                    active
                      ? "bg-background text-foreground shadow-xs ring-1 ring-border"
                      : "text-foreground/75 hover:text-foreground"
                  )}
                >
                  <Icon className="size-3.5 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 步骤 2：模板卡片（默认仅推荐高亮经典单栏，每卡明确标注 ATS 风险等级与「点击即创建」） */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-foreground/80">
              第二步：点击模板直接开始（全部 12 套免费无水印）
            </p>
            <span className="text-xs text-emerald-800 dark:text-emerald-300">
              应届生与通用网申推荐：经典单栏
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {TEMPLATES.map((t, i) => {
              const isClassic = t.id === "classic";
              const riskBadge = ATS_RISK_BADGE[t.atsRisk];
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTemplate(t.id)}
                  className={cn(
                    "group flex flex-col items-center gap-1.5 rounded-lg border p-2 text-center transition-all hover:border-primary hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isClassic
                      ? "border-primary bg-primary/5 ring-1 ring-primary/40"
                      : "border-border bg-card"
                  )}
                >
                  {isClassic ? (
                    <span className="w-full truncate rounded bg-primary px-1.5 py-0.5 text-[11px] font-medium text-primary-foreground">
                      推荐 · 应届生/网申首选
                    </span>
                  ) : (
                    <span className="h-[22px] w-full" aria-hidden />
                  )}
                  <TemplateThumb resume={sampleResume} id={t.id} delay={i * 35} />
                  <span className="text-sm font-semibold text-foreground">{t.label}</span>
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium leading-tight",
                      RISK_BADGE_CLASS[t.atsRisk]
                    )}
                  >
                    {riskBadge.shortLabel}
                  </span>
                  <span className="text-[11px] font-medium text-primary group-hover:underline">
                    {actionHint}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
