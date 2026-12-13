"use client";

/* eslint-disable @next/next/no-img-element -- Local data-URL photos need exact print dimensions. */

import { useRef, useState } from "react";
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { toast } from "sonner";
import {
  Camera,
  Eye,
  EyeOff,
  GripVertical,
  Plus,
  Settings2,
  Trash2,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useEditor } from "@/lib/store";
import { defaultFieldOrder } from "@/lib/schema";
import { fileToPhotoDataUrl } from "@/lib/photo";
import { webFontStack } from "@/lib/layout";
import { validateEmail, validatePhone } from "@/lib/validate";
import { useCoarsePointer } from "@/lib/use-media";
import { IconSelector } from "./IconSelector";
import { PhotoConfigDialog } from "./PhotoConfigDialog";
import { ChineseDatePicker } from "./ChineseDatePicker";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import type { BasicFieldKey, Basics } from "@/lib/types";
import { cn } from "@/lib/utils";

const FIELD_LABELS: Record<BasicFieldKey, string> = {
  name: "姓名",
  label: "求职意向",
  status: "状态",
  birthDate: "生日",
  email: "邮箱",
  phone: "电话",
  location: "所在城市",
  url: "个人主页",
  summary: "个人简介",
};

const FIXED_KEYS = new Set<BasicFieldKey>(["name", "label"]);
const CURRENT_YEAR = new Date().getFullYear();

function AlignButton({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={cn(
        "flex h-14 flex-1 items-center justify-center rounded-md border transition-colors",
        active
          ? "border-primary bg-primary/5 ring-1 ring-primary/40"
          : "border-border hover:border-primary/50"
      )}
    >
      {children}
    </button>
  );
}

/** 头像位置三选：居左 / 居中 / 居右 */
function LayoutPicker({ value, onChange }: { value: Basics["layout"]; onChange: (v: Basics["layout"]) => void }) {
  const dot = <span className="size-2 rounded-full bg-foreground/70" />;
  const lines = (
    <span className="flex flex-col gap-0.5">
      <span className="h-0.5 w-4 bg-foreground/50" />
      <span className="h-0.5 w-3 bg-foreground/40" />
    </span>
  );
  return (
    <div className="flex gap-2">
      <AlignButton active={value === "left"} onClick={() => onChange("left")} label="头像居左">
        <span className="flex items-center gap-1.5">{dot}{lines}</span>
      </AlignButton>
      <AlignButton active={value === "center"} onClick={() => onChange("center")} label="头像居中">
        <span className="flex flex-col items-center gap-1">{dot}{lines}</span>
      </AlignButton>
      <AlignButton active={value === "right"} onClick={() => onChange("right")} label="头像居右">
        <span className="flex items-center gap-1.5">{lines}{dot}</span>
      </AlignButton>
    </div>
  );
}

/** email/phone 字段 onBlur 即时校验，返回错误文案或 null */
function basicFieldError(key: BasicFieldKey, value: string): string | null {
  if (key === "email") return validateEmail(value);
  if (key === "phone") return validatePhone(value);
  return null;
}

function BasicFieldRow({
  field,
  basics,
  index,
  count,
  onMove,
}: {
  field: { key: BasicFieldKey; visible: boolean; icon: string };
  basics: Basics;
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: `field:${field.key}`,
    disabled: FIXED_KEYS.has(field.key),
  });
  const updateBasics = useEditor((s) => s.updateBasics);
  const updateFieldMeta = useEditor((s) => s.updateFieldMeta);
  const removeBasicField = useEditor((s) => s.removeBasicField);
  const coarse = useCoarsePointer();
  const fixed = FIXED_KEYS.has(field.key);
  const value = basics[field.key] ?? "";
  const [error, setError] = useState<string | null>(null);
  const showError = error && (field.key === "email" || field.key === "phone");

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("flex items-start gap-1", !field.visible && "opacity-50")}
    >
      {coarse && !fixed ? (
        /* 移动/触屏：拖拽降级为上移/下移按钮 */
        <div className="mt-1 flex flex-col">
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="上移字段"
            title="上移"
            disabled={index === 0}
            onClick={() => onMove(index, index - 1)}
          >
            <ArrowUp className="size-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="下移字段"
            title="下移"
            disabled={index === count - 1}
            onClick={() => onMove(index, index + 1)}
          >
            <ArrowDown className="size-3.5" />
          </Button>
        </div>
      ) : (
        <button
          type="button"
          {...attributes}
          {...listeners}
          disabled={fixed}
          className="mt-2 cursor-grab rounded p-0.5 text-muted-foreground/50 hover:bg-muted hover:text-muted-foreground active:cursor-grabbing disabled:invisible"
          aria-label="拖动排序"
        >
          <GripVertical className="size-3.5" />
        </button>
      )}
      {!fixed && (
        <div className="mt-1">
          <IconSelector value={field.icon} onChange={(icon) => updateFieldMeta(field.key, { icon })} />
        </div>
      )}
      <div className="flex-1 space-y-0.5">
        <Label className="text-xs text-muted-foreground">{FIELD_LABELS[field.key]}</Label>
        {field.key === "summary" ? (
          <Textarea
            value={value}
            onChange={(e) => updateBasics({ summary: e.target.value })}
            placeholder="一句话概括你的核心竞争力…"
            rows={2}
            className="resize-none text-sm"
          />
        ) : field.key === "birthDate" ? (
          <ChineseDatePicker
            value={value}
            onChange={(next) => updateBasics({ birthDate: next })}
            ariaLabel="生日"
            allowDay
            minYear={1950}
            maxYear={CURRENT_YEAR}
          />
        ) : (
          <>
            <Input
              type="text"
              value={value}
              onChange={(e) => {
                updateBasics({ [field.key]: e.target.value } as Partial<Basics>);
                if (error) setError(null);
              }}
              onBlur={() => setError(basicFieldError(field.key, value))}
              aria-invalid={!!showError}
              placeholder={
                field.key === "status"
                  ? "例：2026 届应届生 · 随时到岗"
                  : `请输入${FIELD_LABELS[field.key]}`
              }
              className={cn("h-8 text-sm", showError && "border-destructive focus-visible:ring-destructive/40")}
            />
            {showError && (
              <p role="alert" className="text-xs text-destructive">
                {error}
              </p>
            )}
          </>
        )}
      </div>
      <Button
        variant="ghost"
        size="icon-xs"
        className="mt-5"
        onClick={() => updateFieldMeta(field.key, { visible: !field.visible })}
        aria-label={field.visible ? "隐藏字段" : "显示字段"}
      >
        {field.visible ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
      </Button>
      {!fixed && (
        <ConfirmDialog
          title={`删除字段「${FIELD_LABELS[field.key]}」？`}
          description="删除后可点顶部「撤销」找回；也可用「隐藏」临时不显示。"
          trigger={
            <Button variant="ghost" size="icon-xs" className="mt-5" aria-label="删除字段">
              <Trash2 className="size-3.5 text-destructive" />
            </Button>
          }
          onConfirm={() => removeBasicField(field.key)}
        />
      )}
    </div>
  );
}

function CustomFieldRow({
  id,
  index,
  count,
  onMove,
}: {
  id: string;
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
}) {
  const field = useEditor((s) => s.resume?.basics.customFields.find((c) => c.id === id));
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: `custom:${id}` });
  const updateCustomField = useEditor((s) => s.updateCustomField);
  const removeCustomField = useEditor((s) => s.removeCustomField);
  const coarse = useCoarsePointer();
  if (!field) return null;

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "flex flex-wrap items-center gap-1.5 rounded-md border border-border/50 p-1.5 sm:flex-nowrap sm:border-0 sm:p-0",
        !field.visible && "opacity-50"
      )}
    >
      {coarse ? (
        /* 移动/触屏：拖拽降级为上移/下移按钮 */
        <div className="flex flex-col">
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="上移字段"
            title="上移"
            disabled={index === 0}
            onClick={() => onMove(index, index - 1)}
          >
            <ArrowUp className="size-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="下移字段"
            title="下移"
            disabled={index === count - 1}
            onClick={() => onMove(index, index + 1)}
          >
            <ArrowDown className="size-3.5" />
          </Button>
        </div>
      ) : (
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="cursor-grab rounded p-0.5 text-muted-foreground/50 hover:bg-muted hover:text-muted-foreground active:cursor-grabbing"
          aria-label="拖动排序"
        >
          <GripVertical className="size-3.5" />
        </button>
      )}
      <IconSelector value={field.icon} onChange={(icon) => updateCustomField(id, { icon })} />
      <Input
        value={field.label}
        onChange={(e) => updateCustomField(id, { label: e.target.value })}
        placeholder="标签"
        className="h-8 min-w-[76px] flex-1 text-xs sm:w-24 sm:flex-none"
      />
      <Input
        value={field.value}
        onChange={(e) => updateCustomField(id, { value: e.target.value })}
        placeholder="值，例：https://…"
        className="h-8 min-w-[140px] flex-[2] text-xs"
      />
      <div className="ml-auto flex shrink-0 items-center gap-1">
        <div className="flex items-center gap-1" title="预览中显示标签文字">
          <Switch
            checked={field.displayLabel}
            onCheckedChange={(v) => updateCustomField(id, { displayLabel: v })}
            className="scale-75"
          />
          <span className="text-[11px] text-muted-foreground">显示标签</span>
        </div>
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={() => updateCustomField(id, { visible: !field.visible })}
          aria-label={field.visible ? "隐藏字段" : "显示字段"}
        >
          {field.visible ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
        </Button>
        <Button variant="ghost" size="icon-xs" onClick={() => removeCustomField(id)} aria-label="删除字段">
          <Trash2 className="size-3.5 text-destructive" />
        </Button>
      </div>
    </div>
  );
}

/**
 * 基本信息（对齐 Magic Resume 基础信息面板）：
 * 布局三选 / 头像（上传+设置+显隐）/ 基础字段管理（排序+图标+显隐+删除）/
 * 自定义字段（图标+标签+值+显示标签+显隐）/ GitHub 贡献。
 *
 * bare：模块分块导航（E①）下外层已由 SelectedBasicsCard 提供卡片+标题，
 * 此时只渲染内容、去掉自带 section 壳与标题（EditorShell 全览仍用默认壳）。
 */
export function BasicsEditor({ bare = false }: { bare?: boolean }) {
  const basics = useEditor((s) => s.resume?.basics);
  const fontFamily = useEditor((s) => s.resume?.meta.layout.fontFamily);
  const updateBasics = useEditor((s) => s.updateBasics);
  const setPhoto = useEditor((s) => s.setPhoto);
  const setPhotoConfig = useEditor((s) => s.setPhotoConfig);
  const setFieldOrder = useEditor((s) => s.setFieldOrder);
  const restoreBasicField = useEditor((s) => s.restoreBasicField);
  const reorderCustomFields = useEditor((s) => s.reorderCustomFields);
  const addCustomField = useEditor((s) => s.addCustomField);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [photoDialog, setPhotoDialog] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  if (!basics) return null;

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId.startsWith("field:") && overId.startsWith("field:")) {
      const from = basics.fieldOrder.findIndex((f) => `field:${f.key}` === activeId);
      const to = basics.fieldOrder.findIndex((f) => `field:${f.key}` === overId);
      if (from < 0 || to < 0) return;
      moveBasicField(from, to);
    } else if (activeId.startsWith("custom:") && overId.startsWith("custom:")) {
      const from = basics.customFields.findIndex((c) => `custom:${c.id}` === activeId);
      const to = basics.customFields.findIndex((c) => `custom:${c.id}` === overId);
      if (from >= 0 && to >= 0) reorderCustomFields(from, to);
    }
  };

  /** 基础字段移动（拖拽 onDragEnd 与移动端上移/下移共用） */
  const moveBasicField = (from: number, to: number) => {
    if (to < 0 || to >= basics.fieldOrder.length || from === to) return;
    const next = basics.fieldOrder.slice();
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setFieldOrder(next);
  };

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      setUploading(true);
      const dataUrl = await fileToPhotoDataUrl(file);
      setPhoto(dataUrl);
      toast.success("证件照已添加");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "图片处理失败");
    } finally {
      setUploading(false);
    }
  };

  const content = (
    <>
      <div className="mb-3 space-y-1" style={{ fontFamily: webFontStack(fontFamily ?? "sans") }}>
        <Label className="text-xs text-muted-foreground">头像布局</Label>
        <LayoutPicker value={basics.layout} onChange={(layout) => updateBasics({ layout })} />
      </div>

      {/* 头像 */}
      <div className="mb-3 flex items-center gap-2 rounded-lg border border-border/60 bg-card p-2">
        {basics.photo && basics.photoConfig.visible ? (
          <img
            src={basics.photo}
            alt="证件照"
            className="object-cover ring-1 ring-border"
            style={{ width: 40, height: Math.round((40 * basics.photoConfig.height) / basics.photoConfig.width) }}
          />
        ) : (
          <div className="flex size-10 items-center justify-center rounded-md border border-dashed border-border text-muted-foreground">
            <Camera className="size-4" />
          </div>
        )}
        <div className="flex flex-1 items-center justify-end gap-1">
          <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={uploading}>
            {uploading ? "处理中…" : basics.photo ? "更换" : "上传证件照"}
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setPhotoDialog(true)} aria-label="头像设置">
            <Settings2 className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setPhotoConfig({ visible: !basics.photoConfig.visible })}
            aria-label={basics.photoConfig.visible ? "隐藏头像" : "显示头像"}
          >
            {basics.photoConfig.visible ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
          </Button>
          {basics.photo && (
            <Button variant="ghost" size="icon" onClick={() => setPhoto(undefined)} aria-label="移除照片">
              <Trash2 className="size-4 text-destructive" />
            </Button>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhoto} />
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        {/* 基础字段管理 */}
        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">基础字段</Label>
          <SortableContext
            items={basics.fieldOrder.map((f) => `field:${f.key}`)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-2">
              {basics.fieldOrder.map((f, idx) => (
                <BasicFieldRow
                  key={f.key}
                  field={f}
                  basics={basics}
                  index={idx}
                  count={basics.fieldOrder.length}
                  onMove={moveBasicField}
                />
              ))}
            </div>
          </SortableContext>
          {(() => {
            const presentKeys = new Set(basics.fieldOrder.map((f) => f.key));
            const missingFields = defaultFieldOrder().filter((f) => !presentKeys.has(f.key));
            if (missingFields.length === 0) return null;
            return (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] text-muted-foreground">恢复已删字段：</span>
                {missingFields.map((f) => (
                  <Button
                    key={f.key}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-6 px-2 text-[11px]"
                    onClick={() => restoreBasicField(f.key)}
                  >
                    <Plus className="size-3" /> {FIELD_LABELS[f.key]}
                  </Button>
                ))}
              </div>
            );
          })()}
        </div>

        {/* 自定义字段 */}
        <div className="mt-4 space-y-2">
          <Label className="text-xs text-muted-foreground">自定义字段</Label>
          <SortableContext
            items={basics.customFields.map((c) => `custom:${c.id}`)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-2">
              {basics.customFields.map((c, idx) => (
                <CustomFieldRow
                  key={c.id}
                  id={c.id}
                  index={idx}
                  count={basics.customFields.length}
                  onMove={reorderCustomFields}
                />
              ))}
            </div>
          </SortableContext>
          <Button
            variant="outline"
            size="sm"
            className="w-full border-dashed"
            onClick={() => addCustomField()}
          >
            <Plus className="size-4" /> 添加自定义字段
          </Button>
        </div>
      </DndContext>

      {/* GitHub 贡献 */}
      <div className="mt-4 space-y-2 border-t border-border/60 pt-3">
        <div className="flex items-center justify-between">
          <Label className="text-xs font-medium">GitHub 贡献</Label>
          <Switch
            checked={basics.githubContributionsVisible}
            onCheckedChange={(v) => updateBasics({ githubContributionsVisible: v })}
          />
        </div>
        {basics.githubContributionsVisible && (
          <div className="space-y-1.5">
            <Input
              value={basics.githubKey}
              onChange={(e) => updateBasics({ githubKey: e.target.value })}
              placeholder="GitHub 访问令牌（仅存本机）"
              type="password"
              className="h-8 text-xs"
            />
            <Input
              value={basics.githubUsername}
              onChange={(e) => updateBasics({ githubUsername: e.target.value })}
              placeholder="GitHub 用户名"
              className="h-8 text-xs"
            />
            <p className="text-[11px] text-muted-foreground">
              贡献图由浏览器直连 GitHub 获取，访问令牌仅保存在本机。
            </p>
          </div>
        )}
      </div>

      <PhotoConfigDialog open={photoDialog} onOpenChange={setPhotoDialog} />
    </>
  );

  if (bare) return <div>{content}</div>;
  return (
    <section className="rounded-xl border border-border bg-card/50 p-3">
      <h2 className="mb-3 text-sm font-semibold">基本信息</h2>
      {content}
    </section>
  );
}
