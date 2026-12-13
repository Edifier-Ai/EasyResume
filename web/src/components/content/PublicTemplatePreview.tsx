"use client";

import { useMemo } from "react";
import { TemplateThumb } from "@/components/shared/TemplateGallery";
import { createSampleResume } from "@/lib/schema";
import type { TemplateId } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * 公开模板列表/详情页的真实视觉缩略图。
 * 复用编辑器同款 TemplateThumb + createSampleResume，确保所见即所得且不发任何外网请求。
 */
export function PublicTemplatePreview({
  templateId,
  size = "card",
  className,
}: {
  templateId: TemplateId;
  size?: "card" | "detail";
  className?: string;
}) {
  const sample = useMemo(() => createSampleResume(templateId), [templateId]);

  return (
    <div
      aria-hidden="true"
      className={cn(
        "overflow-hidden rounded-lg border border-border/80 bg-muted/30 p-2",
        size === "detail" && "mx-auto max-w-[260px] shadow-md sm:mx-0",
        className
      )}
    >
      <TemplateThumb
        resume={sample}
        id={templateId}
        className="shadow-xs"
      />
    </div>
  );
}
