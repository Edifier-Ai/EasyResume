"use client";

/* eslint-disable @next/next/no-img-element -- Local certificate images need exact editor dimensions. */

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
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  Award,
  Eye,
  EyeOff,
  GripVertical,
  ImagePlus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { ChineseDatePicker } from "./ChineseDatePicker";
import { useEditor } from "@/lib/store";
import { fileToPhotoDataUrl } from "@/lib/photo";
import { useCoarsePointer } from "@/lib/use-media";
import { htmlToText } from "@/lib/richtext";
import type { ContentItem, Section } from "@/lib/types";

/** 证书图片保留更高分辨率（1200px），避免打印或放大后发糊 */
const CERT_IMAGE_MAX_DIM = 1200;
const MAX_CERT_YEAR = new Date().getFullYear() + 1;

function CertRow({
  sectionId,
  item,
  index,
  count,
}: {
  sectionId: string;
  item: ContentItem;
  index: number;
  count: number;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id });
  const updateItem = useEditor((s) => s.updateItem);
  const updateItemText = useEditor((s) => s.updateItemText);
  const removeItem = useEditor((s) => s.removeItem);
  const reorderItems = useEditor((s) => s.reorderItems);
  const coarse = useCoarsePointer();

  const storedWidth = item.photoWidth ?? 100;
  const [localWidth, setLocalWidth] = useState(storedWidth);
  const [syncedWidth, setSyncedWidth] = useState(storedWidth);
  if (storedWidth !== syncedWidth) {
    setSyncedWidth(storedWidth);
    setLocalWidth(storedWidth);
  }

  const visible = item.visible ?? true;
  const isImage = Boolean(item.photoUrl);

  return (
    <div
      ref={setNodeRef}
      data-item-id={item.id}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`rounded-lg border border-border/60 bg-card p-2 ${
        isDragging ? "z-10 opacity-70 shadow-lg" : ""
      } ${!visible ? "opacity-50" : ""}`}
    >
      <div className="flex items-center gap-2">
        {coarse ? (
          <div className="flex flex-col">
            <Button
              variant="ghost"
              size="icon-xs"
              disabled={index === 0}
              onClick={() => reorderItems(sectionId, index, index - 1)}
              aria-label="上移条目"
              title="上移"
            >
              <ArrowUp className="size-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              disabled={index === count - 1}
              onClick={() => reorderItems(sectionId, index, index + 1)}
              aria-label="下移条目"
              title="下移"
            >
              <ArrowDown className="size-3.5" />
            </Button>
          </div>
        ) : (
          <button
            type="button"
            {...attributes}
            {...listeners}
            className="cursor-grab rounded p-1 text-muted-foreground/50 hover:bg-muted hover:text-muted-foreground active:cursor-grabbing"
            aria-label="拖动排序"
          >
            <GripVertical className="size-4" />
          </button>
        )}

        {isImage ? (
          <>
            <img
              src={item.photoUrl}
              alt={item.heading || "证书"}
              className="h-14 w-20 shrink-0 rounded object-cover ring-1 ring-border"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <Input
                value={item.heading ?? ""}
                onChange={(e) => updateItem(sectionId, item.id, { heading: e.target.value })}
                placeholder="证书与荣誉说明（选填）"
                className="h-7 text-xs"
              />
              <div className="flex items-center gap-2">
                <span className="shrink-0 text-xs text-muted-foreground">宽度</span>
                <Slider
                  value={[localWidth]}
                  min={10}
                  max={100}
                  step={5}
                  aria-label="证书宽度占比"
                  onValueChange={([v]) => setLocalWidth(v)}
                  onValueCommit={([v]) => {
                    setLocalWidth(v);
                    updateItem(sectionId, item.id, { photoWidth: v });
                  }}
                />
                <span className="w-10 text-right text-xs tabular-nums">{localWidth}%</span>
              </div>
            </div>
          </>
        ) : (
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <Input
                value={item.heading ?? ""}
                onChange={(e) => updateItem(sectionId, item.id, { heading: e.target.value })}
                placeholder="证书或奖项名称，例：大学英语六级（CET-6）/ 校一等奖学金"
                className="h-8 min-w-[140px] flex-1 text-xs"
              />
              <ChineseDatePicker
                value={item.dates?.start ?? ""}
                onChange={(next) =>
                  updateItem(sectionId, item.id, {
                    dates: next ? { ...item.dates, start: next } : undefined,
                  })
                }
                ariaLabel="获得时间"
                minYear={1970}
                maxYear={MAX_CERT_YEAR}
              />
            </div>
            <Input
              value={htmlToText(item.text).replace(/\n+/g, " ")}
              onChange={(e) => {
                const v = e.target.value;
                const esc = v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
                updateItemText(sectionId, item.id, v.trim() ? `<p>${esc}</p>` : "");
              }}
              placeholder="补充说明（颁发机构、名次或编号，选填）"
              className="h-7 text-xs"
            />
          </div>
        )}

        <Button
          variant="ghost"
          size="icon-xs"
          onClick={() => updateItem(sectionId, item.id, { visible: !visible })}
          aria-label={visible ? "隐藏条目" : "显示条目"}
        >
          {visible ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={() => removeItem(sectionId, item.id)}
          aria-label="删除条目"
        >
          <Trash2 className="size-3.5 text-destructive" />
        </Button>
      </div>
    </div>
  );
}

/**
 * 证书与荣誉编辑器：同时支持文字证书与荣誉条目及证书图片，内置独立 DndContext 排序。
 */
export function CertificatesEditor({ section }: { section: Section }) {
  const addItem = useEditor((s) => s.addItem);
  const updateItem = useEditor((s) => s.updateItem);
  const reorderItems = useEditor((s) => s.reorderItems);
  const fileRef = useRef<HTMLInputElement>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = section.items.findIndex((i) => i.id === String(active.id));
    const to = section.items.findIndex((i) => i.id === String(over.id));
    if (from >= 0 && to >= 0) reorderItems(section.id, from, to);
  };

  const addImages = async (files: File[]) => {
    for (const file of files) {
      if (!file.type.startsWith("image/")) continue;
      try {
        const dataUrl = await fileToPhotoDataUrl(file, CERT_IMAGE_MAX_DIM);
        const id = addItem(section.id);
        updateItem(section.id, id, { photoUrl: dataUrl, photoWidth: 100 });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "图片处理失败");
      }
    }
  };

  const onPaste = (e: React.ClipboardEvent) => {
    const files = Array.from(e.clipboardData?.files ?? []);
    if (files.some((f) => f.type.startsWith("image/"))) {
      e.preventDefault();
      void addImages(files);
    }
  };

  return (
    <div className="space-y-2 outline-none" tabIndex={0} onPaste={onPaste}>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={section.items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {section.items.map((item, idx) => (
              <CertRow
                key={item.id}
                sectionId={section.id}
                item={item}
                index={idx}
                count={section.items.length}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {section.items.length === 0 && (
        <p className="rounded border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
          暂无内容，可添加文字证书与荣誉，或上传证书图片
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          className="flex-1 border-dashed"
          onClick={() => addItem(section.id)}
        >
          <Award className="size-4" /> 添加文字证书与荣誉
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="flex-1 border-dashed"
          onClick={() => fileRef.current?.click()}
        >
          <ImagePlus className="size-4" /> 添加证书图片
        </Button>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          void addImages(files);
        }}
      />
      <p className="text-[11px] text-muted-foreground">
        支持上传或直接粘贴证书图片；拖动宽度滑块可横向并排。
      </p>
    </div>
  );
}
