"use client";

import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const NO_DAY_VALUE = "__none__";

const MONTHS = Array.from({ length: 12 }, (_, idx) => {
  const num = idx + 1;
  return { value: String(num).padStart(2, "0"), label: `${num}月` };
});

export interface ParsedChineseDate {
  year: string;
  month: string;
  day: string;
}

export function parseChineseDate(value?: string): ParsedChineseDate {
  const raw = (value ?? "").trim();
  if (!raw) return { year: "", month: "", day: "" };
  const match = raw.match(/^(\d{4})(?:[-/.](\d{1,2})(?:[-/.](\d{1,2}))?)?$/);
  if (!match) return { year: "", month: "", day: "" };

  const year = match[1];
  const monthNum = match[2] ? Number(match[2]) : NaN;
  const month =
    Number.isInteger(monthNum) && monthNum >= 1 && monthNum <= 12
      ? String(monthNum).padStart(2, "0")
      : "";
  const dayNum = match[3] ? Number(match[3]) : NaN;
  const day =
    month && Number.isInteger(dayNum) && dayNum >= 1 && dayNum <= 31
      ? String(dayNum).padStart(2, "0")
      : "";
  return { year, month, day };
}

export function daysInChineseMonth(year: number, month: number): number {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return 31;
  }
  return new Date(year, month, 0).getDate();
}

export function formatChineseDate(
  year: string,
  month: string,
  day: string,
  allowDay: boolean
): string {
  if (!year) return "";
  if (!month) return year;
  if (allowDay && day) {
    const maxDay = daysInChineseMonth(Number(year), Number(month));
    const clamped = Math.min(Math.max(1, Number(day) || 1), maxDay);
    return `${year}-${month}-${String(clamped).padStart(2, "0")}`;
  }
  return `${year}-${month}`;
}

const DEFAULT_MAX_YEAR = new Date().getFullYear() + 6;

export interface ChineseDatePickerProps {
  /** 兼容既有存储格式：YYYY-MM、YYYY 或 YYYY-MM-DD（生日）；空字符串表示未填或至今 */
  value?: string;
  onChange: (value: string) => void;
  onClear?: () => void;
  onBlur?: () => void;
  ariaLabel: string;
  /** 允许额外选择「日」（用于生日：支持年/月或年/月/日） */
  allowDay?: boolean;
  /** 允许切换「至今」（用于经历结束时间） */
  allowPresent?: boolean;
  isPresent?: boolean;
  onPresentChange?: (present: boolean) => void;
  minYear?: number;
  maxYear?: number;
  invalid?: boolean;
  className?: string;
}

export function ChineseDatePicker({
  value,
  onChange,
  onClear,
  onBlur,
  ariaLabel,
  allowDay = false,
  allowPresent = false,
  isPresent = false,
  onPresentChange,
  minYear = 1970,
  maxYear = DEFAULT_MAX_YEAR,
  invalid = false,
  className,
}: ChineseDatePickerProps) {
  const parsed = useMemo(() => parseChineseDate(value), [value]);
  const [draftMonth, setDraftMonth] = useState("");
  const [syncedValue, setSyncedValue] = useState(value ?? "");

  // 外部撤销/重做或切换简历时清空未成型的月份草稿
  if ((value ?? "") !== syncedValue) {
    setSyncedValue(value ?? "");
    if (value) setDraftMonth("");
  }

  const effectiveYear = parsed.year;
  const effectiveMonth = parsed.year ? parsed.month : draftMonth;
  const effectiveDay = allowDay && parsed.year && parsed.month ? parsed.day : "";

  const years = useMemo(() => {
    const list: string[] = [];
    for (let y = maxYear; y >= minYear; y -= 1) {
      list.push(String(y));
    }
    if (effectiveYear && !list.includes(effectiveYear)) {
      list.push(effectiveYear);
      list.sort((a, b) => Number(b) - Number(a));
    }
    return list;
  }, [minYear, maxYear, effectiveYear]);

  const maxDay = useMemo(() => {
    if (!allowDay || !effectiveYear || !effectiveMonth) return 31;
    return daysInChineseMonth(Number(effectiveYear), Number(effectiveMonth));
  }, [allowDay, effectiveYear, effectiveMonth]);

  const days = useMemo(() => {
    if (!allowDay) return [];
    return Array.from({ length: maxDay }, (_, idx) => {
      const num = idx + 1;
      return { value: String(num).padStart(2, "0"), label: `${num}日` };
    });
  }, [allowDay, maxDay]);

  const handleYearChange = (nextYear: string) => {
    const monthToUse = effectiveMonth;
    setDraftMonth("");
    onChange(formatChineseDate(nextYear, monthToUse, effectiveDay, allowDay));
  };

  const handleMonthChange = (nextMonth: string) => {
    if (!effectiveYear) {
      setDraftMonth(nextMonth);
      return;
    }
    onChange(formatChineseDate(effectiveYear, nextMonth, effectiveDay, allowDay));
  };

  const handleDayChange = (nextDay: string) => {
    if (!effectiveYear || !effectiveMonth) return;
    const normalizedDay = nextDay === NO_DAY_VALUE ? "" : nextDay;
    onChange(formatChineseDate(effectiveYear, effectiveMonth, normalizedDay, allowDay));
  };

  const handlePresentToggle = () => {
    setDraftMonth("");
    if (onPresentChange) {
      onPresentChange(!isPresent);
      return;
    }
    onChange("");
  };

  const handleClear = () => {
    setDraftMonth("");
    if (onClear) {
      onClear();
      return;
    }
    onChange("");
  };

  const hasSelection = Boolean(effectiveYear || effectiveMonth || isPresent);
  const triggerInvalidClass = invalid
    ? "border-destructive focus-visible:ring-destructive/40"
    : undefined;

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          onBlur?.();
        }
      }}
      className={cn("flex flex-wrap items-center gap-1.5", className)}
    >
      <Select value={effectiveYear} onValueChange={handleYearChange}>
        <SelectTrigger
          aria-label={`${ariaLabel}年份`}
          aria-invalid={invalid || undefined}
          className={cn("h-8 w-[90px] px-2 text-xs tabular-nums", triggerInvalidClass)}
        >
          <SelectValue placeholder="年份" />
        </SelectTrigger>
        <SelectContent position="popper" className="max-h-60 min-w-[96px]">
          {years.map((y) => (
            <SelectItem key={y} value={y} className="text-xs tabular-nums">
              {y}年
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={effectiveMonth} onValueChange={handleMonthChange}>
        <SelectTrigger
          aria-label={`${ariaLabel}月份`}
          aria-invalid={invalid || undefined}
          className={cn("h-8 w-[76px] px-2 text-xs tabular-nums", triggerInvalidClass)}
        >
          <SelectValue placeholder="月份" />
        </SelectTrigger>
        <SelectContent position="popper" className="max-h-60 min-w-[84px]">
          {MONTHS.map((m) => (
            <SelectItem key={m.value} value={m.value} className="text-xs tabular-nums">
              {m.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {allowDay && (
        <Select
          value={effectiveDay}
          onValueChange={handleDayChange}
          disabled={!effectiveYear || !effectiveMonth}
        >
          <SelectTrigger
            aria-label={`${ariaLabel}日期`}
            className="h-8 w-[84px] px-2 text-xs tabular-nums"
          >
            <SelectValue placeholder="日(选填)" />
          </SelectTrigger>
          <SelectContent position="popper" className="max-h-60 min-w-[92px]">
            <SelectItem value={NO_DAY_VALUE} className="text-xs text-muted-foreground">
              不填日
            </SelectItem>
            {days.map((d) => (
              <SelectItem key={d.value} value={d.value} className="text-xs tabular-nums">
                {d.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {allowPresent && (
        <button
          type="button"
          aria-pressed={isPresent}
          onClick={handlePresentToggle}
          className={cn(
            "h-8 shrink-0 rounded-lg border px-2.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isPresent
              ? "border-primary bg-primary/10 font-medium text-primary"
              : "border-input bg-transparent text-muted-foreground hover:border-primary/50 hover:text-foreground"
          )}
        >
          至今
        </button>
      )}

      {hasSelection && (
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          onClick={handleClear}
          aria-label={`清除${ariaLabel}`}
          title={`清除${ariaLabel}`}
          className="text-muted-foreground hover:text-foreground"
        >
          <X className="size-3.5" />
        </Button>
      )}
    </div>
  );
}
