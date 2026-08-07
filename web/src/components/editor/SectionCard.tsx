"use client";

import { useSortable, SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Eye, EyeOff, GripVertical, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ItemEditor } from "./ItemEditor";
import { CertificatesEditor } from "./CertificatesEditor";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { useEditor } from "@/lib/store";
import type { ContentItem, Section } from "@/lib/types";

const SHOW_DATES = new Set(["education", "work", "project", "custom"]);

function SortableItemRow({
  sectionId,
  item,
  showDates,
  type,
}: {
  sectionId: string;
  item: ContentItem;
  showDates: boolean;
  type: Section["type"];
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id });
  const removeItem = useEditor((s) => s.removeItem);
  const updateItem = useEditor((s) => s.updateItem);
  const visible = item.visible ?? true;

  return (
    <div
      ref={setNodeRef}
      data-item-id={item.id}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`group/item rounded-lg border border-border/60 bg-card p-3 ${
        isDragging ? "z-10 opacity-70 shadow-lg" : ""
      } ${!visible ? "opacity-50" : ""}`}
    >
      <div className="mb-2 flex items-center gap-1">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="cursor-grab rounded p-1 text-muted-foreground/50 hover:bg-muted hover:text-muted-foreground active:cursor-grabbing"
          aria-label="拖动排序"
        >
          <GripVertical className="size-4" />
        </button>
        <div className="flex-1" />
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={() => updateItem(sectionId, item.id, { visible: !visible })}
          aria-label={visible ? "隐藏条目" : "显示条目"}
        >
          {visible ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
        </Button>
        <ConfirmDialog
          title="删除这条内容？"
          description="此操作无法撤销。"
          trigger={
            <Button
              variant="ghost"
              size="icon-xs"
              className="opacity-0 transition-opacity group-hover/item:opacity-100"
              aria-label="删除条目"
            >
              <Trash2 className="size-3.5 text-destructive" />
            </Button>
          }
          onConfirm={() => removeItem(sectionId, item.id)}
        />
      </div>
      <ItemEditor sectionId={sectionId} item={item} showDates={showDates} type={type} />
    </div>
  );
}

export function SectionCard({ section }: { section: Section }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: section.id });
  const renameSection = useEditor((s) => s.renameSection);
  const removeSection = useEditor((s) => s.removeSection);
  const addItem = useEditor((s) => s.addItem);
  const toggleSectionVisible = useEditor((s) => s.toggleSectionVisible);
  const showDates = SHOW_DATES.has(section.type);
  const visible = section.visible ?? true;

  return (
    <section
      ref={setNodeRef}
      data-section-id={section.id}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`rounded-xl border border-border bg-card/50 p-3 ${
        isDragging ? "z-20 opacity-80 shadow-xl" : ""
      } ${!visible ? "opacity-60" : ""}`}
    >
      <div className="mb-3 flex items-center gap-1.5">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="cursor-grab rounded p-1 text-muted-foreground/50 hover:bg-muted hover:text-muted-foreground active:cursor-grabbing"
          aria-label="拖动分区排序"
        >
          <GripVertical className="size-4" />
        </button>
        <input
          value={section.title}
          onChange={(e) => renameSection(section.id, e.target.value)}
          className="flex-1 bg-transparent text-sm font-semibold outline-none focus:text-primary"
          aria-label="分区标题"
        />
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={() => toggleSectionVisible(section.id)}
          aria-label={visible ? "隐藏分区" : "显示分区"}
        >
          {visible ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
        </Button>
        <ConfirmDialog
          title={`删除「${section.title}」？`}
          description="确定要删除此模块吗？此操作无法撤销。"
          trigger={
            <Button variant="ghost" size="icon-xs" aria-label="删除分区">
              <Trash2 className="size-3.5 text-destructive" />
            </Button>
          }
          onConfirm={() => removeSection(section.id)}
        />
      </div>

      {section.type === "certificates" ? (
        <CertificatesEditor section={section} />
      ) : (
        <>
          <div className="space-y-3">
            <SortableContext
              items={section.items.map((i) => i.id)}
              strategy={verticalListSortingStrategy}
            >
              {section.items.map((item) => (
                <SortableItemRow
                  key={item.id}
                  sectionId={section.id}
                  item={item}
                  showDates={showDates}
                  type={section.type}
                />
              ))}
            </SortableContext>
          </div>

          <Button
            variant="ghost"
            size="sm"
            className="mt-2 w-full justify-start text-muted-foreground"
            onClick={() => addItem(section.id)}
          >
            <Plus className="size-4" /> 添加一条
          </Button>
        </>
      )}
    </section>
  );
}
