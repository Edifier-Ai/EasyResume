"use client";

import { Palette } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import { useEditor } from "@/lib/store";
import { FONT_OPTIONS } from "@/lib/layout";
import { FONT_SIZE_OPTIONS } from "@/lib/schema";
import type { FontFamilyId, TemplateId } from "@/lib/types";
import { cn } from "@/lib/utils";

const ACCENT_PRESETS = ["#2563eb", "#0ea5e9", "#059669", "#f59e0b", "#dc2626", "#8b5cf6", "#0f172a"];

function TemplateThumb({ id }: { id: TemplateId }) {
  // 静态缩略骨架，示意版式
  if (id === "modern")
    return (
      <div className="flex h-20 w-14 overflow-hidden rounded-sm border border-border bg-background">
        <div className="w-2/5 bg-primary/70" />
        <div className="flex-1 space-y-1 p-1">
          <div className="h-1 w-full bg-muted-foreground/50" />
          <div className="h-1 w-3/4 bg-muted-foreground/40" />
          <div className="h-1 w-full bg-muted-foreground/30" />
        </div>
      </div>
    );
  if (id === "minimal")
    return (
      <div className="h-20 w-14 space-y-1.5 rounded-sm border border-border bg-background p-1.5">
        <div className="mx-auto h-1.5 w-1/2 bg-foreground/70" />
        <div className="mx-auto h-0.5 w-2/3 bg-muted-foreground/40" />
        <div className="h-0.5 w-full bg-muted-foreground/30" />
        <div className="h-0.5 w-full bg-muted-foreground/30" />
      </div>
    );
  if (id === "elegant")
    return (
      <div className="h-20 w-14 space-y-1.5 rounded-sm border border-border bg-background p-1.5">
        <div className="h-1.5 w-2/3 bg-foreground/70" />
        <div className="h-0.5 w-full bg-primary/70" />
        <div className="h-0.5 w-full bg-muted-foreground/30" />
        <div className="h-0.5 w-3/4 bg-muted-foreground/30" />
      </div>
    );
  return (
    <div className="h-20 w-14 space-y-1.5 rounded-sm border border-border bg-background p-1.5">
      <div className="h-1.5 w-2/3 bg-foreground/70" />
      <div className="h-0.5 w-1/2 bg-primary/70" />
      <div className="h-0.5 w-full bg-muted-foreground/30" />
      <div className="h-0.5 w-full bg-muted-foreground/30" />
    </div>
  );
}

const TEMPLATES: { id: TemplateId; label: string; desc: string }[] = [
  { id: "classic", label: "经典单栏", desc: "最 ATS 友好" },
  { id: "modern", label: "现代双栏", desc: "侧栏强调" },
  { id: "minimal", label: "极简", desc: "无彩色·细线" },
  { id: "elegant", label: "典雅", desc: "宋体·居中" },
];

export function DesignPanel() {
  const resume = useEditor((s) => s.resume);
  const setTemplate = useEditor((s) => s.setTemplate);
  const setLayout = useEditor((s) => s.setLayout);
  const setAccentColor = useEditor((s) => s.setAccentColor);
  if (!resume) return null;

  const l = resume.meta.layout;
  const accent = resume.meta.theme.accentColor;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Palette className="size-4" />
          <span className="hidden sm:inline">设计</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>模板与排版</DialogTitle>
        </DialogHeader>

        <div className="grid gap-6 sm:grid-cols-2">
          {/* 模板库 */}
          <div>
            <Label className="mb-2 block text-xs text-muted-foreground">模板（一键切换不丢内容）</Label>
            <div className="grid grid-cols-2 gap-3">
              {TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTemplate(t.id)}
                  className={cn(
                    "flex flex-col items-center gap-1.5 rounded-lg border p-2 transition-colors",
                    resume.meta.templateId === t.id
                      ? "border-primary ring-2 ring-primary/30"
                      : "border-border hover:border-primary/50"
                  )}
                >
                  <TemplateThumb id={t.id} />
                  <span className="text-sm font-medium">{t.label}</span>
                  <span className="text-[11px] text-muted-foreground">{t.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 排版细调 */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">字体</Label>
              <Select value={l.fontFamily} onValueChange={(v) => setLayout({ fontFamily: v as FontFamilyId })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FONT_OPTIONS.map((f) => <SelectItem key={f.id} value={f.id}>{f.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">基础字号</Label>
                <Select value={String(l.fontSize)} onValueChange={(v) => setLayout({ fontSize: Number(v) })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {FONT_SIZE_OPTIONS.map((s) => <SelectItem key={s} value={String(s)}>{s}px</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">模块标题字号</Label>
                <Select value={String(l.headerSize)} onValueChange={(v) => setLayout({ headerSize: Number(v) })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {FONT_SIZE_OPTIONS.map((s) => <SelectItem key={s} value={String(s)}>{s}px</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">条目标题字号</Label>
                <Select value={String(l.subheaderSize)} onValueChange={(v) => setLayout({ subheaderSize: Number(v) })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {FONT_SIZE_OPTIONS.map((s) => <SelectItem key={s} value={String(s)}>{s}px</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between"><Label className="text-xs text-muted-foreground">行高</Label><span className="text-xs tabular-nums">{l.lineHeight.toFixed(2)}</span></div>
              <Slider value={[l.lineHeight]} min={1.2} max={2} step={0.05} onValueChange={([v]) => setLayout({ lineHeight: v })} />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between"><Label className="text-xs text-muted-foreground">页边距</Label><span className="text-xs tabular-nums">{l.pageMargin}px</span></div>
              <Slider value={[l.pageMargin]} min={0} max={100} step={2} onValueChange={([v]) => setLayout({ pageMargin: v })} />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between"><Label className="text-xs text-muted-foreground">模块间距</Label><span className="text-xs tabular-nums">{l.sectionSpacing}px</span></div>
              <Slider value={[l.sectionSpacing]} min={1} max={100} step={1} onValueChange={([v]) => setLayout({ sectionSpacing: v })} />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between"><Label className="text-xs text-muted-foreground">段落间距</Label><span className="text-xs tabular-nums">{l.paragraphSpacing}px</span></div>
              <Slider value={[l.paragraphSpacing]} min={1} max={100} step={1} onValueChange={([v]) => setLayout({ paragraphSpacing: v })} />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between"><Label className="text-xs text-muted-foreground">侧栏宽度（双栏）</Label><span className="text-xs tabular-nums">{l.sidebarWidthPct}%</span></div>
              <Slider value={[l.sidebarWidthPct]} min={26} max={42} step={1} onValueChange={([v]) => setLayout({ sidebarWidthPct: v })} />
            </div>

            {/* 模式（对齐 Magic Resume 模式卡片） */}
            <div className="space-y-2 rounded-lg border border-border/60 p-2">
              <Label className="text-xs font-medium">模式</Label>
              {(
                [
                  ["useIconMode", "图标模式", "基础信息用图标而非“标签:”前缀"],
                  ["centerSubtitle", "副标题居中", "角色 / 专业内联在标题行"],
                  ["flexibleHeaderLayout", "长标题模式", "标题取自然宽度，日期右对齐"],
                  ["autoOnePage", "自动一页纸", "整体缩放至单页（预览 / PDF）"],
                ] as const
              ).map(([key, label, hint]) => (
                <div key={key} className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs">{label}</p>
                    <p className="text-[10px] text-muted-foreground">{hint}</p>
                  </div>
                  <Switch checked={l[key]} onCheckedChange={(v) => setLayout({ [key]: v })} />
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">强调色</Label>
              <div className="flex flex-wrap items-center gap-2">
                {ACCENT_PRESETS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setAccentColor(c)}
                    className={cn("size-6 rounded-full ring-offset-2 transition-transform hover:scale-110", accent === c && "ring-2 ring-primary")}
                    style={{ backgroundColor: c }}
                    aria-label={`强调色 ${c}`}
                  />
                ))}
                <input
                  type="color"
                  value={accent}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="size-7 cursor-pointer rounded border border-border bg-transparent"
                  aria-label="自定义强调色"
                />
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
