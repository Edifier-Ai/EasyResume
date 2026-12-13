"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Database,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChineseDatePicker } from "./ChineseDatePicker";
import { RichTextEditor } from "./RichTextEditor";
import { ReviewSuggestionRail } from "./ReviewSuggestionRail";
import { createId, useEditor } from "@/lib/store";
import { validateDateRange } from "@/lib/validate";
import type {
  ContentItem,
  ContentItemDates,
  ContentSource,
  Metric,
  SectionType,
} from "@/lib/types";

interface ItemEditorProps {
  sectionId: string;
  item: ContentItem;
  showDates: boolean;
  type: SectionType;
}

const SOURCE_OPTIONS: Array<{ value: ContentSource; label: string }> = [
  { value: "user", label: "本人撰写" },
  { value: "interview", label: "面试复盘补充" },
  { value: "ai", label: "AI 协助整理" },
];

const METRIC_COMMIT_DEBOUNCE_MS = 500;
const EMPTY_METRICS: Metric[] = [];
const MAX_ITEM_YEAR = new Date().getFullYear() + 6;

export function ItemEditor({ sectionId, item, showDates, type }: ItemEditorProps) {
  const updateItem = useEditor((s) => s.updateItem);
  const updateItemText = useEditor((s) => s.updateItemText);
  const syncItemTextWithoutHistory = useEditor((s) => s.syncItemTextWithoutHistory);
  const resumeId = useEditor((s) => s.resume?.id);
  const verifiedCheckboxId = useId();

  const [dateError, setDateError] = useState<string | null>(null);
  const [evidenceOpen, setEvidenceOpen] = useState(false);

  const storedMetrics = item.metrics ?? EMPTY_METRICS;
  const [draftMetrics, setDraftMetrics] = useState<Metric[]>(storedMetrics);
  const [syncedMetrics, setSyncedMetrics] = useState<Metric[]>(storedMetrics);
  const pendingMetricsRef = useRef<Metric[] | null>(null);
  const commitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (storedMetrics !== syncedMetrics) {
    setSyncedMetrics(storedMetrics);
    setDraftMetrics(storedMetrics);
  }

  const flushMetrics = useCallback(() => {
    if (commitTimerRef.current) {
      clearTimeout(commitTimerRef.current);
      commitTimerRef.current = null;
    }
    if (pendingMetricsRef.current) {
      const next = pendingMetricsRef.current;
      pendingMetricsRef.current = null;
      updateItem(sectionId, item.id, { metrics: next });
    }
  }, [item.id, sectionId, updateItem]);

  useEffect(() => {
    return () => {
      flushMetrics();
    };
  }, [flushMetrics]);

  const scheduleMetricsCommit = (next: Metric[]) => {
    setDraftMetrics(next);
    pendingMetricsRef.current = next;
    if (commitTimerRef.current) clearTimeout(commitTimerRef.current);
    commitTimerRef.current = setTimeout(() => {
      commitTimerRef.current = null;
      if (pendingMetricsRef.current) {
        const snapshot = pendingMetricsRef.current;
        pendingMetricsRef.current = null;
        updateItem(sectionId, item.id, { metrics: snapshot });
      }
    }, METRIC_COMMIT_DEBOUNCE_MS);
  };

  const commitDates = (nextDates: ContentItemDates) => {
    const cleaned: ContentItemDates = {};
    if (nextDates.start) cleaned.start = nextDates.start;
    if (nextDates.end !== undefined) cleaned.end = nextDates.end;
    updateItem(sectionId, item.id, {
      dates: Object.keys(cleaned).length > 0 ? cleaned : undefined,
    });
    setDateError(validateDateRange(cleaned.start, cleaned.end));
  };

  const checkDates = () =>
    setDateError(validateDateRange(item.dates?.start, item.dates?.end));

  const addMetric = () => {
    flushMetrics();
    const next: Metric[] = [
      ...draftMetrics,
      { id: createId(), label: "", value: "", baseline: "" },
    ];
    setDraftMetrics(next);
    updateItem(sectionId, item.id, { metrics: next });
  };

  const updateMetricField = (
    metricId: string,
    field: "label" | "value" | "baseline",
    value: string
  ) => {
    const next = draftMetrics.map((m) =>
      m.id === metricId ? { ...m, [field]: value } : m
    );
    scheduleMetricsCommit(next);
  };

  const removeMetric = (metricId: string) => {
    flushMetrics();
    const next = draftMetrics.filter((m) => m.id !== metricId);
    setDraftMetrics(next);
    updateItem(sectionId, item.id, { metrics: next });
  };

  const isPresent = item.dates?.end === "";
  const filledMetricCount = draftMetrics.filter(
    (m) => m.label.trim() || m.value.trim()
  ).length;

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
                ? "公司 / 实习单位名称"
                : type === "project"
                  ? "项目名称"
                  : "名称（学校 / 机构 / 项目）"
          }
          className={type === "education" ? "col-span-2 h-8 text-sm" : "h-8 text-sm"}
        />
        {type !== "education" && (
          <Input
            value={item.subheading ?? ""}
            onChange={(e) => updateItem(sectionId, item.id, { subheading: e.target.value })}
            placeholder={type === "project" ? "项目角色" : "职位 / 角色"}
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
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="shrink-0 text-xs text-muted-foreground">开始</span>
              <ChineseDatePicker
                value={item.dates?.start ?? ""}
                onChange={(nextStart) =>
                  commitDates({
                    ...item.dates,
                    start: nextStart || undefined,
                  })
                }
                onClear={() =>
                  commitDates({
                    ...item.dates,
                    start: undefined,
                  })
                }
                onBlur={checkDates}
                ariaLabel="开始时间"
                minYear={1970}
                maxYear={MAX_ITEM_YEAR}
                invalid={!!dateError}
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="shrink-0 text-xs text-muted-foreground">结束</span>
              <ChineseDatePicker
                value={item.dates?.end ?? ""}
                onChange={(nextEnd) =>
                  commitDates({
                    ...item.dates,
                    end: nextEnd || undefined,
                  })
                }
                onClear={() =>
                  commitDates({
                    ...item.dates,
                    end: undefined,
                  })
                }
                onPresentChange={(present) =>
                  commitDates({
                    ...item.dates,
                    end: present ? "" : undefined,
                  })
                }
                onBlur={checkDates}
                ariaLabel="结束时间"
                allowPresent
                isPresent={isPresent}
                minYear={1970}
                maxYear={MAX_ITEM_YEAR}
                invalid={!!dateError}
              />
            </div>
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
            ? "主修课程、学业表现或校内荣誉，例：专业前 10%，连续两年获校级奖学金"
            : type === "skill"
              ? "分条列出熟悉的工具、语言或专业能力，例：Excel 数据透视表、用户访谈、Python"
              : type === "selfEvaluation"
                ? "结合过往经历简述与目标岗位匹配的优势，避免空泛形容词"
                : "按「具体动作 + 负责内容 + 实际结果」填写，例：策划迎新招新活动，到场 600 余人，报名转化率提升 25%"
        }
      />

      <Collapsible
        open={evidenceOpen}
        onOpenChange={setEvidenceOpen}
        className="rounded-lg border border-border/60 bg-muted/20"
      >
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <Database className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">成果数据备忘</span>
            </span>
            <span className="flex shrink-0 items-center gap-1.5">
              {filledMetricCount > 0 && (
                <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] tabular-nums text-muted-foreground">
                  {filledMetricCount} 项数据
                </span>
              )}
              {item.verified && (
                <span className="inline-flex items-center gap-0.5 rounded bg-success/15 px-1.5 py-0.5 text-[11px] font-medium text-success">
                  <CheckCircle2 className="size-3" aria-hidden />
                  已核验
                </span>
              )}
              {evidenceOpen ? (
                <ChevronDown className="size-3.5 shrink-0" aria-hidden />
              ) : (
                <ChevronRight className="size-3.5 shrink-0" aria-hidden />
              )}
            </span>
          </button>
        </CollapsibleTrigger>

        <CollapsibleContent className="space-y-2.5 border-t border-border/60 px-2.5 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Label className="shrink-0 text-xs text-muted-foreground">内容来源</Label>
              <Select
                value={item.source ?? "user"}
                onValueChange={(next) =>
                  updateItem(sectionId, item.id, { source: next as ContentSource })
                }
              >
                <SelectTrigger aria-label="内容来源" className="h-7 w-[124px] px-2 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {SOURCE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value} className="text-xs">
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <label
              htmlFor={verifiedCheckboxId}
              className="flex cursor-pointer items-center gap-1.5 text-xs text-foreground select-none"
            >
              <input
                id={verifiedCheckboxId}
                type="checkbox"
                checked={Boolean(item.verified)}
                onChange={(e) =>
                  updateItem(sectionId, item.id, { verified: e.target.checked })
                }
                className="size-3.5 rounded accent-primary"
              />
              <span>已核验</span>
            </label>
          </div>

          <div className="space-y-1.5">
            {draftMetrics.map((metric) => (
              <div
                key={metric.id}
                className="space-y-1.5 rounded-md border border-border/60 bg-background/80 p-2"
              >
                <div className="flex items-center gap-1.5">
                  <Input
                    value={metric.label}
                    onChange={(e) => updateMetricField(metric.id, "label", e.target.value)}
                    onBlur={flushMetrics}
                    placeholder="数据项，例：活动报名转化率"
                    aria-label="数据项名称"
                    className="h-7 flex-1 text-xs"
                  />
                  <Input
                    value={metric.value}
                    onChange={(e) => updateMetricField(metric.id, "value", e.target.value)}
                    onBlur={flushMetrics}
                    placeholder="具体结果，例：提升至 28%"
                    aria-label="量化结果"
                    className="h-7 w-28 shrink-0 text-xs"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => removeMetric(metric.id)}
                    aria-label="删除这条数据"
                    title="删除这条数据"
                  >
                    <Trash2 className="size-3.5 text-destructive" />
                  </Button>
                </div>
                <Input
                  value={metric.baseline ?? ""}
                  onChange={(e) => updateMetricField(metric.id, "baseline", e.target.value)}
                  onBlur={flushMetrics}
                  placeholder="对比基准，例：往期平均 18%（选填）"
                  aria-label="对比基准"
                  className="h-7 text-xs"
                />
              </div>
            ))}

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 w-full border-dashed text-xs"
              onClick={addMetric}
            >
              <Plus className="size-3.5" /> 添加成果数据
            </Button>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
