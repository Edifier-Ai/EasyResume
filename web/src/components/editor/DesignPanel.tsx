"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TemplateGallery, TemplateThumb, TEMPLATES } from "@/components/shared/TemplateGallery";
import { subscribePageEstimate, type PageEstimate } from "@/components/preview/PreviewPane";
import { useEditor } from "@/lib/store";
import { FONT_OPTIONS } from "@/lib/layout";
import { DEFAULT_LAYOUT, FONT_SIZE_OPTIONS } from "@/lib/schema";
import { cn } from "@/lib/utils";
import type { FontFamilyId, LayoutSettings, Resume, TemplateId } from "@/lib/types";

const ACCENT_PRESETS = ["#2563eb", "#0ea5e9", "#059669", "#f59e0b", "#dc2626", "#8b5cf6", "#0f172a"];

const TWO_COLUMN_TEMPLATES = new Set<TemplateId>(["modern", "sidebar-left", "sidebar-right"]);

const DENSITY_PRESETS: Array<{
  id: string;
  label: string;
  patch: Partial<LayoutSettings>;
}> = [
  {
    id: "compact",
    label: "紧凑",
    patch: {
      fontSize: 12,
      lineHeight: 1.38,
      pageMargin: 28,
      sectionSpacing: 18,
      paragraphSpacing: 8,
    },
  },
  {
    id: "standard",
    label: "标准",
    patch: {
      fontSize: DEFAULT_LAYOUT.fontSize,
      lineHeight: DEFAULT_LAYOUT.lineHeight,
      pageMargin: DEFAULT_LAYOUT.pageMargin,
      sectionSpacing: DEFAULT_LAYOUT.sectionSpacing,
      paragraphSpacing: DEFAULT_LAYOUT.paragraphSpacing,
    },
  },
  {
    id: "relaxed",
    label: "宽松",
    patch: {
      fontSize: 13,
      lineHeight: 1.65,
      pageMargin: 46,
      sectionSpacing: 36,
      paragraphSpacing: 16,
    },
  },
];

const MODES = [
  ["useIconMode", "联系方式显示图标"],
  ["centerSubtitle", "职位 / 专业与主标题同行"],
  ["flexibleHeaderLayout", "长公司 / 学校名防折行"],
  ["autoOnePage", "自动缩放为一页纸"],
] as const;

/**
 * 节流缩略图样本：正文高频打字时不逐键重渲染 12 套模板缩略图，仅在停顿 600ms 或切模板/配色时刷新。
 */
function useThrottledThumbResume(resume: Resume | null): Resume | null {
  const [snap, setSnap] = useState<Resume | null>(resume);
  const lastMetaKey = snap
    ? `${snap.id}:${snap.meta.templateId}:${snap.meta.theme.accentColor}:${snap.meta.layout.fontFamily}`
    : "";
  const nextMetaKey = resume
    ? `${resume.id}:${resume.meta.templateId}:${resume.meta.theme.accentColor}:${resume.meta.layout.fontFamily}`
    : "";

  if (resume && (!snap || lastMetaKey !== nextMetaKey)) {
    setSnap(resume);
  }

  useEffect(() => {
    if (!resume) return;
    const t = window.setTimeout(() => setSnap(resume), 600);
    return () => window.clearTimeout(t);
  }, [resume]);

  return snap;
}

/**
 * 排版滑杆：拖动时通过 onPreview 实时刷新预览（不压入撤销栈），松手 onValueCommit 一次入栈。
 */
function LayoutSlider({
  label,
  value,
  min,
  max,
  step,
  format,
  onPreview,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onPreview: (v: number) => void;
  onCommit: (v: number) => void;
}) {
  const [local, setLocal] = useState(value);
  const [syncedFrom, setSyncedFrom] = useState(value);
  if (value !== syncedFrom) {
    setSyncedFrom(value);
    setLocal(value);
  }
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between">
        <Label className="text-xs text-muted-foreground">{label}</Label>
        <span className="text-xs tabular-nums">{format(local)}</span>
      </div>
      <Slider
        value={[local]}
        min={min}
        max={max}
        step={step}
        aria-label={label}
        onValueChange={([v]) => {
          setLocal(v);
          onPreview(v);
        }}
        onValueCommit={([v]) => {
          setLocal(v);
          onCommit(v);
        }}
      />
    </div>
  );
}

function AccentColorField() {
  const accent = useEditor((s) => s.resume?.meta.theme.accentColor) ?? ACCENT_PRESETS[0];
  const setAccentColor = useEditor((s) => s.setAccentColor);
  const [local, setLocal] = useState(accent);
  const [syncedFrom, setSyncedFrom] = useState(accent);
  const timerRef = useRef<number | null>(null);
  const pendingRef = useRef<string | null>(null);

  if (accent !== syncedFrom) {
    setSyncedFrom(accent);
    setLocal(accent);
  }
  useEffect(() => {
    pendingRef.current = null;
  }, [accent]);
  useEffect(
    () => () => {
      if (timerRef.current != null) window.clearTimeout(timerRef.current);
    },
    []
  );

  const flush = () => {
    if (timerRef.current != null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    if (pendingRef.current != null) {
      const c = pendingRef.current;
      pendingRef.current = null;
      setAccentColor(c);
    }
  };

  const handleChange = (c: string) => {
    setLocal(c);
    pendingRef.current = c;
    if (timerRef.current != null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(flush, 300);
  };

  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">主题色</Label>
      <div className="flex flex-wrap items-center gap-2">
        {ACCENT_PRESETS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => {
              flush();
              setAccentColor(c);
            }}
            className={cnRing(accent === c)}
            style={{ backgroundColor: c }}
            aria-label={`主题色 ${c}`}
          />
        ))}
        <input
          type="color"
          value={local}
          onChange={(e) => handleChange(e.target.value)}
          onBlur={flush}
          className="size-7 cursor-pointer rounded border border-border bg-transparent"
          aria-label="自定义主题色"
        />
      </div>
    </div>
  );
}

function cnRing(active: boolean): string {
  return `size-6 rounded-full ring-offset-2 transition-transform hover:scale-110 ${
    active ? "ring-2 ring-primary" : ""
  }`;
}

function DesignControls() {
  const resume = useEditor((s) => s.resume);
  const setTemplate = useEditor((s) => s.setTemplate);
  const setLayout = useEditor((s) => s.setLayout);
  const previewLayout = useEditor((s) => s.previewLayout);
  const [pageInfo, setPageInfo] = useState<PageEstimate | null>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const thumbResume = useThrottledThumbResume(resume);

  useEffect(() => {
    return subscribePageEstimate(setPageInfo);
  }, []);

  if (!resume) return null;

  const l = resume.meta.layout;
  const isTwoColumn = TWO_COLUMN_TEMPLATES.has(resume.meta.templateId);

  let autoOnePageHint: string | null = null;
  if (pageInfo && pageInfo.pages > 1) {
    if (!l.autoOnePage) autoOnePageHint = `当前内容约 ${pageInfo.pages} 页`;
    else if (pageInfo.clamped) autoOnePageHint = "已缩至最小可读比例，内容仍超出一页";
    else autoOnePageHint = "已缩放为一页";
  }

  const currentTemplate = TEMPLATES.find((t) => t.id === resume.meta.templateId);

  return (
    <div className="space-y-6">
      {/* 模板库 */}
      <div>
        <Label className="mb-2 block text-xs text-muted-foreground">模板（一键切换不丢内容）</Label>
        <button
          type="button"
          onClick={() => setTemplatesOpen((o) => !o)}
          aria-expanded={templatesOpen}
          className="flex w-full items-center gap-3 rounded-lg border border-border p-2 text-left transition-colors hover:border-primary/50"
        >
          {thumbResume && (
            <TemplateThumb resume={thumbResume} id={resume.meta.templateId} delay={0} className="w-12 shrink-0" />
          )}
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium">{currentTemplate?.label ?? "经典单栏"}</span>
            <span className="block text-[11px] text-muted-foreground">
              {currentTemplate?.desc ?? ""} · 共 {TEMPLATES.length} 套
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
            更换模板
            <ChevronDown
              className={cn("size-4 transition-transform", templatesOpen && "rotate-180")}
              aria-hidden
            />
          </span>
        </button>
        {templatesOpen && thumbResume && (
          <div className="mt-3">
            <TemplateGallery
              resume={thumbResume}
              selected={resume.meta.templateId}
              onSelect={(id) => {
                setTemplate(id);
                setTemplatesOpen(false);
              }}
              columns={3}
            />
          </div>
        )}
      </div>

      {/* 密度预设与一键恢复默认 */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-xs text-muted-foreground">排版疏密</Label>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 px-1.5 text-[11px] text-muted-foreground hover:text-foreground"
            onClick={() => {
              setLayout({ ...DEFAULT_LAYOUT });
              toast.success("已恢复默认排版");
            }}
          >
            <RotateCcw className="size-3" /> 恢复默认
          </Button>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {DENSITY_PRESETS.map((preset) => (
            <Button
              key={preset.id}
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={() => setLayout(preset.patch)}
            >
              {preset.label}
            </Button>
          ))}
        </div>
      </div>

      {/* 排版细调 */}
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">字体</Label>
          <Select value={l.fontFamily} onValueChange={(v) => setLayout({ fontFamily: v as FontFamilyId })}>
            <SelectTrigger aria-label="字体"><SelectValue /></SelectTrigger>
            <SelectContent>
              {FONT_OPTIONS.map((f) => <SelectItem key={f.id} value={f.id}>{f.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">基础字号</Label>
            <Select value={String(l.fontSize)} onValueChange={(v) => setLayout({ fontSize: Number(v) })}>
              <SelectTrigger aria-label="基础字号"><SelectValue /></SelectTrigger>
              <SelectContent>
                {FONT_SIZE_OPTIONS.map((s) => <SelectItem key={s} value={String(s)}>{s}px</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">模块标题字号</Label>
            <Select value={String(l.headerSize)} onValueChange={(v) => setLayout({ headerSize: Number(v) })}>
              <SelectTrigger aria-label="模块标题字号"><SelectValue /></SelectTrigger>
              <SelectContent>
                {FONT_SIZE_OPTIONS.map((s) => <SelectItem key={s} value={String(s)}>{s}px</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">条目标题字号</Label>
            <Select value={String(l.subheaderSize)} onValueChange={(v) => setLayout({ subheaderSize: Number(v) })}>
              <SelectTrigger aria-label="条目标题字号"><SelectValue /></SelectTrigger>
              <SelectContent>
                {FONT_SIZE_OPTIONS.map((s) => <SelectItem key={s} value={String(s)}>{s}px</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        <LayoutSlider
          label="行高"
          value={l.lineHeight}
          min={1.2}
          max={2}
          step={0.05}
          format={(v) => v.toFixed(2)}
          onPreview={(v) => previewLayout({ lineHeight: v })}
          onCommit={(v) => setLayout({ lineHeight: v })}
        />
        <LayoutSlider
          label="页边距"
          value={l.pageMargin}
          min={0}
          max={100}
          step={2}
          format={(v) => `${v}px`}
          onPreview={(v) => previewLayout({ pageMargin: v })}
          onCommit={(v) => setLayout({ pageMargin: v })}
        />
        <LayoutSlider
          label="模块间距"
          value={l.sectionSpacing}
          min={1}
          max={100}
          step={1}
          format={(v) => `${v}px`}
          onPreview={(v) => previewLayout({ sectionSpacing: v })}
          onCommit={(v) => setLayout({ sectionSpacing: v })}
        />
        <LayoutSlider
          label="段落间距"
          value={l.paragraphSpacing}
          min={1}
          max={100}
          step={1}
          format={(v) => `${v}px`}
          onPreview={(v) => previewLayout({ paragraphSpacing: v })}
          onCommit={(v) => setLayout({ paragraphSpacing: v })}
        />
        {isTwoColumn && (
          <LayoutSlider
            label="侧栏宽度（双栏）"
            value={l.sidebarWidthPct}
            min={26}
            max={42}
            step={1}
            format={(v) => `${v}%`}
            onPreview={(v) => previewLayout({ sidebarWidthPct: v })}
            onCommit={(v) => setLayout({ sidebarWidthPct: v })}
          />
        )}

        <div className="space-y-2.5 rounded-lg border border-border/60 p-2.5">
          <Label className="text-xs font-medium">版式选项</Label>
          {MODES.map(([key, label]) => (
            <div key={key} className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-foreground">{label}</p>
                <Switch
                  checked={l[key]}
                  onCheckedChange={(v) => setLayout({ [key]: v })}
                  aria-label={label}
                />
              </div>
              {key === "autoOnePage" && autoOnePageHint && (
                <p className="text-[11px] font-medium text-primary">{autoOnePageHint}</p>
              )}
            </div>
          ))}
        </div>

        <AccentColorField />
      </div>
    </div>
  );
}

export function DesignSidebarControls() {
  return <DesignControls />;
}
