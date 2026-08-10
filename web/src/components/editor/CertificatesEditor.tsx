"use client";

/* eslint-disable @next/next/no-img-element -- Local certificate images need exact editor dimensions. */

import { useRef } from "react";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { toast } from "sonner";
import { GripVertical, ImagePlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { useEditor } from "@/lib/store";
import { fileToPhotoDataUrl } from "@/lib/photo";
import type { ContentItem, Section } from "@/lib/types";

function CertRow({ sectionId, item }: { sectionId: string; item: ContentItem }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: item.id });
  const updateItem = useEditor((s) => s.updateItem);
  const removeItem = useEditor((s) => s.removeItem);

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className="flex items-center gap-2 rounded-lg border border-border/60 bg-card p-2"
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="cursor-grab rounded p-1 text-muted-foreground/50 hover:bg-muted hover:text-muted-foreground active:cursor-grabbing"
        aria-label="拖动排序"
      >
        <GripVertical className="size-4" />
      </button>
      {item.photoUrl && (
        <img src={item.photoUrl} alt="证书" className="h-14 w-20 rounded object-cover ring-1 ring-border" />
      )}
      <div className="flex flex-1 items-center gap-2">
        <span className="shrink-0 text-xs text-muted-foreground">宽度</span>
        <Slider
          value={[item.photoWidth ?? 100]}
          min={10}
          max={100}
          step={5}
          onValueChange={([v]) => updateItem(sectionId, item.id, { photoWidth: v })}
        />
        <span className="w-10 text-right text-xs tabular-nums">{item.photoWidth ?? 100}%</span>
      </div>
      <Button variant="ghost" size="icon-xs" onClick={() => removeItem(sectionId, item.id)} aria-label="删除证书">
        <Trash2 className="size-3.5 text-destructive" />
      </Button>
    </div>
  );
}

/**
 * 证书作品编辑器（对齐 Magic Resume 证书作品模块）：
 * 点击上传 / Ctrl+V 粘贴图片，宽度滑块控制横向拼接占比，拖拽排序。
 */
export function CertificatesEditor({ section }: { section: Section }) {
  const addItem = useEditor((s) => s.addItem);
  const updateItem = useEditor((s) => s.updateItem);
  const fileRef = useRef<HTMLInputElement>(null);

  const addImages = async (files: File[]) => {
    for (const file of files) {
      if (!file.type.startsWith("image/")) continue;
      try {
        const dataUrl = await fileToPhotoDataUrl(file);
        const id = addItem(section.id);
        updateItem(section.id, id, { photoUrl: dataUrl, photoWidth: 100 });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "图片处理失败");
      }
    }
  };

  // 面板内（含其输入控件）粘贴图片时注入；不再挂 window 级监听，避免多证书分区重复注入
  const onPaste = (e: React.ClipboardEvent) => {
    const files = Array.from(e.clipboardData?.files ?? []);
    if (files.some((f) => f.type.startsWith("image/"))) {
      e.preventDefault();
      void addImages(files);
    }
  };

  return (
    <div className="space-y-2 outline-none" tabIndex={0} onPaste={onPaste}>
      <SortableContext items={section.items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <div className="space-y-2">
          {section.items.map((item) => (
            <CertRow key={item.id} sectionId={section.id} item={item} />
          ))}
        </div>
      </SortableContext>
      {section.items.length === 0 && (
        <p className="rounded border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
          暂无图片，请上传或粘贴（Ctrl/Cmd + V）图片
        </p>
      )}
      <Button
        variant="outline"
        size="sm"
        className="w-full border-dashed"
        onClick={() => fileRef.current?.click()}
      >
        <ImagePlus className="size-4" /> 添加照片或证书
      </Button>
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
      <p className="text-[10px] text-muted-foreground">
        支持点击上传或快捷键（Ctrl/Cmd + V）直接粘贴图片。拖动滑块可调整宽度实现横向拼接。
      </p>
    </div>
  );
}
