"use client";

import {
  ArrowUpRight,
  ChartSpline,
  CheckCircle2,
  Info,
  SlidersHorizontal,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AnimatedBar, scoreTextColor } from "@/components/shared/Animated";
import {
  DIMENSION_LABELS,
  isPositiveNote,
} from "@/lib/checkup/engine";
import { cn } from "@/lib/utils";
import type {
  CheckupDimensionId,
  CheckupReport,
  DimensionScore,
} from "@/lib/types";

const SHORT_LABELS: Record<CheckupDimensionId, string> = {
  aiTaste: "可信",
  quantification: "成果",
  completeness: "完整",
  readability: "易读",
  ats: "ATS",
  timeline: "时间",
  length: "篇幅",
};

const RADAR_CX = 98;
const RADAR_CY = 92;
const RADAR_RADIUS = 50;

function radarPoint(index: number, count: number, ratio: number) {
  const angle = -Math.PI / 2 + (index * Math.PI * 2) / count;
  const radius = RADAR_RADIUS * ratio;
  return {
    x: RADAR_CX + Math.cos(angle) * radius,
    y: RADAR_CY + Math.sin(angle) * radius,
  };
}

function polygonPoints(dimensions: DimensionScore[], ratio: number) {
  return dimensions
    .map((_, index) => {
      const point = radarPoint(index, dimensions.length, ratio);
      return `${point.x.toFixed(1)},${point.y.toFixed(1)}`;
    })
    .join(" ");
}

function DimensionRadar({ dimensions }: { dimensions: DimensionScore[] }) {
  const scores = dimensions
    .map((dimension, index) => {
      const point = radarPoint(index, dimensions.length, dimension.score / 100);
      return `${point.x.toFixed(1)},${point.y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 196 184"
      className="mx-auto w-full max-w-[196px] overflow-visible"
    >
      {[0.25, 0.5, 0.75, 1].map((ratio) => (
        <polygon
          key={ratio}
          points={polygonPoints(dimensions, ratio)}
          fill="none"
          stroke="currentColor"
          strokeWidth={ratio === 1 ? 1 : 0.75}
          className="text-border"
        />
      ))}
      {dimensions.map((dimension, index) => {
        const end = radarPoint(index, dimensions.length, 1);
        const label = radarPoint(index, dimensions.length, 1.28);
        const anchor =
          label.x < RADAR_CX - 12 ? "end" : label.x > RADAR_CX + 12 ? "start" : "middle";
        return (
          <g key={dimension.dimension}>
            <line
              x1={RADAR_CX}
              y1={RADAR_CY}
              x2={end.x}
              y2={end.y}
              stroke="currentColor"
              strokeWidth="0.75"
              className="text-border"
            />
            <text
              x={label.x}
              y={label.y + 4}
              textAnchor={anchor}
              fontSize={12}
              className="fill-muted-foreground text-xs font-medium"
            >
              {SHORT_LABELS[dimension.dimension]}
            </text>
          </g>
        );
      })}
      <polygon
        points={scores}
        fill="var(--primary)"
        fillOpacity="0.16"
        stroke="var(--primary)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {dimensions.map((dimension, index) => {
        const point = radarPoint(index, dimensions.length, dimension.score / 100);
        return (
          <circle
            key={dimension.dimension}
            cx={point.x}
            cy={point.y}
            r="2.8"
            fill="var(--background)"
            stroke="var(--primary)"
            strokeWidth="1.8"
          />
        );
      })}
    </svg>
  );
}

function explainBelowFullScore(dimension: DimensionScore): string {
  if (dimension.summary?.trim()) return dimension.summary.trim();
  const notes = dimension.issues.map((issue) => issue.message.trim()).filter(Boolean);
  const deficit = Math.max(1, 100 - dimension.score);
  if (dimension.dimension === "ats") {
    const prefix = notes[0] ? `${notes[0]}；` : "";
    return `${prefix}未达满分（-${deficit} 分）：当前仅检查排版结构，导出 PDF 后建议复制文字确认顺序正常`;
  }
  if (notes.length > 0) {
    return `${notes.join("；")}（当前 ${dimension.score} 分，距满分差 ${deficit} 分）`;
  }
  return `当前得分 ${dimension.score} 分（距满分差 ${deficit} 分），仍有细节可继续改进`;
}

function fallbackSummary(dimension: DimensionScore) {
  const actionable = dimension.issues.filter((issue) => !isPositiveNote(issue));
  if (actionable.length > 0) {
    return `有 ${actionable.length} 处可改进，点击查看具体位置与改法`;
  }
  if (dimension.score < 100) {
    return explainBelowFullScore(dimension);
  }
  return "各项检查均已通过（100 分）";
}

interface AnalysisProfileCardProps {
  report: CheckupReport;
  focusedDimension: CheckupDimensionId | null;
  onFocusDimension: (dimension: CheckupDimensionId | null) => void;
}

export function AnalysisProfileCard({
  report,
  focusedDimension,
  onFocusDimension,
}: AnalysisProfileCardProps) {
  const actionableIssues = report.dimensions
    .flatMap((dimension) => dimension.issues)
    .filter((issue) => !isPositiveNote(issue));
  const selectedDimension = focusedDimension
    ? report.dimensions.find((dimension) => dimension.dimension === focusedDimension)
    : [...report.dimensions].sort((a, b) => a.score - b.score)[0];
  const selectedIssues = selectedDimension?.issues.filter((issue) => !isPositiveNote(issue)) ?? [];
  const focusedBelowFull = Boolean(
    focusedDimension && selectedDimension && selectedDimension.score < 100
  );

  const chooseDimension = (dimension: CheckupDimensionId) => {
    onFocusDimension(focusedDimension === dimension ? null : dimension);
  };

  return (
    <section
      aria-labelledby="checkup-profile-title"
      className="rounded-xl border border-border/80 bg-background/65 p-2.5 [container-type:inline-size]"
    >
      <div className="flex items-center gap-2">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <ChartSpline className="size-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 id="checkup-profile-title" className="text-xs font-semibold">
              七维得分明细
            </h3>
            <Badge variant="secondary" className="h-5 px-1.5 text-[11px]">
              实时计算
            </Badge>
            {report.methodologyVersion && (
              <span className="text-[11px] text-muted-foreground">
                v{report.methodologyVersion}
              </span>
            )}
          </div>
        </div>
        <span className="shrink-0 whitespace-nowrap rounded-full bg-muted px-2 py-1 text-xs tabular-nums text-muted-foreground">
          {actionableIssues.length} 处待处理
        </span>
      </div>

      <div className="mt-2.5 grid gap-2.5 @min-[450px]:grid-cols-[172px_minmax(0,1fr)] @min-[450px]:items-center">
        <DimensionRadar dimensions={report.dimensions} />
        <div className="space-y-1" aria-label="七个体检维度分数">
          {report.dimensions.map((dimension) => {
            const issueCount = dimension.issues.filter((issue) => !isPositiveNote(issue)).length;
            const active = focusedDimension === dimension.dimension;
            const label = DIMENSION_LABELS[dimension.dimension];
            return (
              <button
                key={dimension.dimension}
                type="button"
                aria-pressed={active}
                aria-label={`${label} ${dimension.score} 分，权重 ${Math.round(dimension.weight * 100)}%，${issueCount} 处问题`}
                onClick={() => chooseDimension(dimension.dimension)}
                className={cn(
                  "grid w-full grid-cols-[112px_minmax(40px,1fr)_30px] items-center gap-x-2 rounded-md px-1.5 py-1 text-left transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active && "bg-primary/[0.08] ring-1 ring-primary/25"
                )}
              >
                <span className="inline-flex shrink-0 items-baseline gap-1 whitespace-nowrap text-xs font-medium">
                  <span className="whitespace-nowrap">{label}</span>
                  <span className="shrink-0 whitespace-nowrap text-[11px] font-normal tabular-nums text-muted-foreground">
                    {Math.round(dimension.weight * 100)}%
                  </span>
                </span>
                <span
                  role="progressbar"
                  aria-label={`${label}得分`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={dimension.score}
                >
                  <AnimatedBar value={dimension.score} className="h-1.5" />
                </span>
                <span
                  className="shrink-0 whitespace-nowrap text-right text-xs font-semibold tabular-nums"
                  style={{ color: `var(${scoreTextColor(dimension.score)})` }}
                >
                  {dimension.score}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {selectedDimension && (
        <div className="mt-2.5 rounded-lg border border-border/70 bg-muted/25 p-2.5">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="size-3.5 shrink-0 text-primary" />
            <p className="text-xs font-semibold">
              {DIMENSION_LABELS[selectedDimension.dimension]} · {selectedDimension.score} 分
            </p>
            <button
              type="button"
              onClick={() => onFocusDimension(null)}
              className={cn(
                "ml-auto shrink-0 whitespace-nowrap text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline",
                !focusedDimension && "invisible"
              )}
            >
              查看全部
            </button>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {selectedDimension.summary?.trim() || fallbackSummary(selectedDimension)}
          </p>
          {selectedDimension.facets && selectedDimension.facets.length > 0 && (
            <div className="mt-2 grid gap-1.5 @min-[450px]:grid-cols-3">
              {selectedDimension.facets.map((facet) => (
                <div key={facet.id} className="rounded-md bg-background/75 px-2 py-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="min-w-0 truncate text-muted-foreground">{facet.label}</span>
                    <span className="shrink-0 font-semibold tabular-nums">{facet.score}</span>
                  </div>
                  <span
                    role="progressbar"
                    aria-label={`${facet.label}得分`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={facet.score}
                  >
                    <AnimatedBar value={facet.score} className="mt-1 h-1" />
                  </span>
                </div>
              ))}
            </div>
          )}
          {focusedBelowFull && selectedIssues.length === 0 && (
            <div className="mt-2 flex items-start gap-2 rounded-md border border-warning/35 bg-warning/10 px-2 py-1.5 text-[11px] leading-relaxed text-foreground">
              <Info className="mt-0.5 size-3.5 shrink-0 text-warning" />
              <span>{explainBelowFullScore(selectedDimension)}</span>
            </div>
          )}
          {!focusedDimension && selectedDimension.score < 100 && (
            <button
              type="button"
              onClick={() => onFocusDimension(selectedDimension.dimension)}
              className="mt-2 inline-flex min-h-7 items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              筛选「{DIMENSION_LABELS[selectedDimension.dimension]}」建议
              <ArrowUpRight className="size-3.5" />
            </button>
          )}
          {actionableIssues.length === 0 && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-success">
              <CheckCircle2 className="size-3.5 shrink-0" />
              当前七维检查均已通过（100 分）
            </p>
          )}
        </div>
      )}
    </section>
  );
}
