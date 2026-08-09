"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Palette, X } from "lucide-react";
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
import { FONT_SIZE_OPTIONS } from "@/lib/schema";
import { cn } from "@/lib/utils";
import type { FontFamilyId } from "@/lib/types";

const ACCENT_PRESETS = ["#2563eb", "#0ea5e9", "#059669", "#f59e0b", "#dc2626", "#8b5cf6", "#0f172a"];

const MODES = [
  ["useIconMode", "图标模式", "基础信息用图标而非“标签:”前缀"],
  ["centerSubtitle", "副标题居中", "角色 / 专业内联在标题行"],
  ["flexibleHeaderLayout", "长标题模式", "标题取自然宽度，日期右对齐"],
  ["autoOnePage", "自动一页纸", "整体缩放至单页（预览 / PDF）"],
] as const;

/**
 * Q2：滑杆拖动不逐 tick 压历史——onValueChange 仅本地受控预览，
 * onValueCommit（松手/键盘结束）才走一次 setLayout（单步历史）。
 * 外部值变化（撤销/重做/其他入口）在渲染期同步回本地（React 派生状态模式）。
 */
function LayoutSlider({
  label,
  value,
  min,
  max,
  step,
  format,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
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
        onValueChange={([v]) => setLocal(v)}
        onValueCommit={([v]) => {
          setLocal(v);
          onCommit(v);
        }}
      />
    </div>
  );
}

/**
 * Q2：拾色器 onChange 高频触发，按 600ms 短时窗口合并为一次 commit；
 * blur 时立即兜底提交。预设色块为离散点击，直接单次 commit。
 */
function AccentColorField() {
  const accent = useEditor((s) => s.resume?.meta.theme.accentColor) ?? ACCENT_PRESETS[0];
  const setAccentColor = useEditor((s) => s.setAccentColor);
  const [local, setLocal] = useState(accent);
  const [syncedFrom, setSyncedFrom] = useState(accent);
  const timerRef = useRef<number | null>(null);
  const pendingRef = useRef<string | null>(null);

  // 外部值变化（撤销/预设点击落库）：渲染期同步本地（React 派生状态模式）
  if (accent !== syncedFrom) {
    setSyncedFrom(accent);
    setLocal(accent);
  }
  useEffect(() => {
    // 外部已有新值落库时，丢弃尚未合并的拾色中间值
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
    timerRef.current = window.setTimeout(flush, 600);
  };

  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">强调色</Label>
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
            aria-label={`强调色 ${c}`}
          />
        ))}
        <input
          type="color"
          value={local}
          onChange={(e) => handleChange(e.target.value)}
          onBlur={flush}
          className="size-7 cursor-pointer rounded border border-border bg-transparent"
          aria-label="自定义强调色"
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

/** 设计面板内容（模板库 + 排版细调 + 强调色），供右侧面板与左侧栏复用 */
function DesignControls({ onClose }: { onClose?: () => void }) {
  const resume = useEditor((s) => s.resume);
  const setTemplate = useEditor((s) => s.setTemplate);
  const setLayout = useEditor((s) => s.setLayout);
  const [pageInfo, setPageInfo] = useState<PageEstimate | null>(null);
  // 12 套模板默认折叠态：只露当前模板缩略条，点击展开完整画廊，选择后自动收起
  const [templatesOpen, setTemplatesOpen] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribePageEstimate(setPageInfo);
    return unsubscribe;
  }, []);

  if (!resume) return null;

  const l = resume.meta.layout;
  // I4：autoOnePage 开关旁的页数估算提示（测量数据来自 PreviewPane 订阅）
  let autoOnePageHint: string | null = null;
  if (pageInfo && pageInfo.pages > 1) {
    if (!l.autoOnePage) autoOnePageHint = `当前内容约 ${pageInfo.pages} 页`;
    else if (pageInfo.clamped) autoOnePageHint = "缩放已达上限，仍有内容超出";
    else autoOnePageHint = "已压缩至一页";
  }

  const currentTemplate = TEMPLATES.find((t) => t.id === resume.meta.templateId);

  return (
    <div className="space-y-6">
      {/* 模板库（一键切换不丢内容，预览即时联动；默认折叠只露当前模板） */}
      <div>
        <Label className="mb-2 block text-xs text-muted-foreground">模板（一键切换不丢内容）</Label>
        <button
          type="button"
          onClick={() => setTemplatesOpen((o) => !o)}
          aria-expanded={templatesOpen}
          className="flex w-full items-center gap-3 rounded-lg border border-border p-2 text-left transition-colors hover:border-primary/50"
        >
          <TemplateThumb resume={resume} id={resume.meta.templateId} className="w-12 shrink-0" />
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
        {templatesOpen && (
          <div className="mt-3">
            <TemplateGallery
              resume={resume}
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
          onCommit={(v) => setLayout({ lineHeight: v })}
        />
        <LayoutSlider
          label="页边距"
          value={l.pageMargin}
          min={0}
          max={100}
          step={2}
          format={(v) => `${v}px`}
          onCommit={(v) => setLayout({ pageMargin: v })}
        />
        <LayoutSlider
          label="模块间距"
          value={l.sectionSpacing}
          min={1}
          max={100}
          step={1}
          format={(v) => `${v}px`}
          onCommit={(v) => setLayout({ sectionSpacing: v })}
        />
        <LayoutSlider
          label="段落间距"
          value={l.paragraphSpacing}
          min={1}
          max={100}
          step={1}
          format={(v) => `${v}px`}
          onCommit={(v) => setLayout({ paragraphSpacing: v })}
        />
        <LayoutSlider
          label="侧栏宽度（双栏）"
          value={l.sidebarWidthPct}
          min={26}
          max={42}
          step={1}
          format={(v) => `${v}%`}
          onCommit={(v) => setLayout({ sidebarWidthPct: v })}
        />

        {/* 模式（对齐 Magic Resume 模式卡片） */}
        <div className="space-y-2 rounded-lg border border-border/60 p-2">
          <Label className="text-xs font-medium">模式</Label>
          {MODES.map(([key, label, hint]) => (
            <div key={key} className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs">{label}</p>
                  <p className="text-[10px] text-muted-foreground">{hint}</p>
                </div>
                <Switch
                  checked={l[key]}
                  onCheckedChange={(v) => setLayout({ [key]: v })}
                  aria-label={label}
                />
              </div>
              {key === "autoOnePage" && autoOnePageHint && (
                <p className="text-[10px] font-medium text-primary">{autoOnePageHint}</p>
              )}
            </div>
          ))}
        </div>

        <AccentColorField />
      </div>
    </div>
  );
}

/** 左侧栏（三栏式）内联设计控件：主题色 + 排版 + 模板 */
export function DesignSidebarControls() {
  return <DesignControls />;
}

/**
 * 模板与排版面板（TopBar「设计」按钮 → 非模态右侧面板）。
 * 无遮罩：右侧 PreviewPane 保持可见，调排版即时可见反馈；ESC / 关闭按钮收起。
 * open/onOpenChange 受控时与外部（如左侧栏）共享开关。
 */
export function DesignPanel({
  open: openProp,
  onOpenChange,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = (v: boolean | ((o: boolean) => boolean)) => {
    const next = typeof v === "function" ? v(open) : v;
    if (openProp === undefined) setOpenState(next);
    onOpenChange?.(next);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="design-panel"
      >
        <Palette className="size-4" />
        <span className="hidden sm:inline">设计</span>
      </Button>

      {open && (
        <aside
          id="design-panel"
          role="dialog"
          aria-label="模板与排版"
          className="animate-enter-slide-x fixed right-0 top-14 z-30 h-[calc(100dvh-3.5rem)] w-full max-w-[400px] overflow-y-auto border-l border-border bg-background shadow-xl"
        >
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background/95 px-4 py-3 backdrop-blur">
            <h2 className="text-sm font-semibold">模板与排版</h2>
            <Button variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="关闭设计面板">
              <X className="size-4" />
            </Button>
          </div>

          <div className="p-4">
            <DesignControls onClose={() => setOpen(false)} />
          </div>
        </aside>
      )}
    </>
  );
}
