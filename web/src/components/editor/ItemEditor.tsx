"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { RichTextEditor } from "./RichTextEditor";
import { ReviewSuggestionRail } from "./ReviewSuggestionRail";
import { useEditor } from "@/lib/store";
import { validateDateRange } from "@/lib/validate";
import { cn } from "@/lib/utils";
import type { ContentItem, SectionType } from "@/lib/types";

interface ItemEditorProps {
  sectionId: string;
  item: ContentItem;
  showDates: boolean;
  type: SectionType;
}

/**
 * 单条内容编辑器：名称 / 角色 / 起止时间 + 模块专属字段 + Tiptap 富文本正文。
 * 教育：专业 / 学历 / GPA；项目：链接 / 显示文字（对齐 Magic Resume 模块字段）。
 * 数据流：受控于 zustand store（实时预览 + 自动保存 + 撤销重做）。
 */
export function ItemEditor({ sectionId, item, showDates, type }: ItemEditorProps) {
  const updateItem = useEditor((s) => s.updateItem);
  const updateItemText = useEditor((s) => s.updateItemText);
  const syncItemTextWithoutHistory = useEditor((s) => s.syncItemTextWithoutHistory);
  const resumeId = useEditor((s) => s.resume?.id);
  const [dateError, setDateError] = useState<string | null>(null);

  const checkDates = () => setDateError(validateDateRange(item.dates?.start, item.dates?.end));

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <Input
          value={item.heading ?? ""}
          onChange={(e) => updateItem(sectionId, item.id, { heading: e.target.value })}
          placeholder={
            type === "education"
              ? "学校名称"
              : type === "work"
                ? "公司名称"
                : type === "project"
                  ? "项目名称"
                  : "名称（公司 / 学校 / 项目）"
          }
          className={type === "education" ? "col-span-2 h-8 text-sm" : "h-8 text-sm"}
        />
        {type !== "education" && (
          <Input
            value={item.subheading ?? ""}
            onChange={(e) => updateItem(sectionId, item.id, { subheading: e.target.value })}
            placeholder={type === "project" ? "项目角色" : "角色（职位 / 学位）"}
            className="h-8 text-sm"
          />
        )}
      </div>

      {type === "education" && (
        <div className="grid grid-cols-3 gap-2">
          <Input
            value={item.major ?? ""}
            onChange={(e) => updateItem(sectionId, item.id, { major: e.target.value })}
            placeholder="专业"
            className="h-8 text-sm"
          />
          <Input
            value={item.degree ?? ""}
            onChange={(e) => updateItem(sectionId, item.id, { degree: e.target.value })}
            placeholder="学历"
            className="h-8 text-sm"
          />
          <Input
            value={item.gpa ?? ""}
            onChange={(e) => updateItem(sectionId, item.id, { gpa: e.target.value })}
            placeholder="GPA（选填）"
            className="h-8 text-sm"
          />
        </div>
      )}

      {type === "project" && (
        <div className="grid grid-cols-2 gap-2">
          <Input
            value={item.link ?? ""}
            onChange={(e) => updateItem(sectionId, item.id, { link: e.target.value })}
            placeholder="项目链接 https://…（选填）"
            className="h-8 text-sm"
          />
          <Input
            value={item.linkLabel ?? ""}
            onChange={(e) => updateItem(sectionId, item.id, { linkLabel: e.target.value })}
            placeholder="链接显示文字（留空显示域名）"
            className="h-8 text-sm"
          />
        </div>
      )}

      {showDates && (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="month"
              value={item.dates?.start ?? ""}
              onChange={(e) => {
                updateItem(sectionId, item.id, {
                  dates: { ...item.dates, start: e.target.value },
                });
                if (dateError) setDateError(null);
              }}
              onBlur={checkDates}
              aria-invalid={!!dateError}
              className={cn(
                "h-8 min-w-[130px] flex-1 text-xs sm:w-40 sm:flex-none",
                dateError && "border-destructive focus-visible:ring-destructive/40"
              )}
              aria-label="开始时间"
            />
            <span className="text-xs text-muted-foreground">至</span>
            <Input
              type="month"
              value={item.dates?.end ?? ""}
              onChange={(e) => {
                updateItem(sectionId, item.id, {
                  dates: { ...item.dates, end: e.target.value },
                });
                if (dateError) setDateError(null);
              }}
              onBlur={checkDates}
              aria-invalid={!!dateError}
              className={cn(
                "h-8 min-w-[130px] flex-1 text-xs sm:w-40 sm:flex-none",
                dateError && "border-destructive focus-visible:ring-destructive/40"
              )}
              placeholder="留空 = 至今"
              aria-label="结束时间"
            />
          </div>
          {dateError && (
            <p role="alert" className="text-xs text-destructive">
              {dateError}
            </p>
          )}
        </div>
      )}

      <ReviewSuggestionRail
        resumeId={resumeId}
        sectionId={sectionId}
        itemId={item.id}
        currentItemHtml={item.text}
      />
      <RichTextEditor
        content={item.text}
        onChange={(html) => updateItemText(sectionId, item.id, html)}
        onHistorySync={(html) => syncItemTextWithoutHistory(sectionId, item.id, html)}
        resumeId={resumeId}
        sectionId={sectionId}
        itemId={item.id}
        placeholder={
          type === "education"
            ? "在校经历 / 荣誉，例如：GPA 3.7/4.0，获校级奖学金两次"
            : "用「动词 + 做了什么 + 量化结果」描述，例如：主导首屏性能优化，加载时间从 3.2s 降至 1.1s"
        }
      />
    </div>
  );
}
