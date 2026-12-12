"use client";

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
  useSortable,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  GripVertical,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ItemEditor } from "./ItemEditor";
import { CertificatesEditor } from "./CertificatesEditor";
import { ReviewSuggestionRail } from "./ReviewSuggestionRail";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { useEditor } from "@/lib/store";
import { useCoarsePointer } from "@/lib/use-media";
import type { ContentItem, Section } from "@/lib/types";

const SHOW_DATES = new Set(["education", "work", "project", "custom"]);

/** 分区副标题（分块导航的模块摘要行用，对齐预览渲染口径） */
export function itemSubheading(item: ContentItem, type: Section["type"]): string {
  if (type === "education") {
    return [item.major, item.degree].filter(Boolean).join(" · ") || item.subheading || "";
  }
  return item.subheading || "";
}

/** 模块分块导航：可复用的分区标题编辑（选中卡 + 模块块）。阻止冒泡避免触发外层折叠或吞键。 */
export function TitleField({
  section,
  className,
  placeholder = "模块标题",
}: {
  section: Section;
  className?: string;
  placeholder?: string;
}) {
  const renameSection = useEditor((s) => s.renameSection);
  const selectModuleForEdit = useEditor((s) => s.selectModuleForEdit);
  return (
    <input
      value={section.title}
      onClick={(e) => e.stopPropagation()}
      onFocus={() => selectModuleForEdit(section.id)}
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.stopPropagation();
          if (e.key === "Enter") e.currentTarget.blur();
        }
      }}
      onChange={(e) => renameSection(section.id, e.target.value)}
      className={`min-w-0 flex-1 bg-transparent font-semibold outline-none focus:text-primary ${className ?? ""}`}
      placeholder={placeholder}
      aria-label="分区标题"
    />
  );
}

function SortableItemRow({
  sectionId,
  item,
  showDates,
  type,
  index,
  count,
}: {
  sectionId: string;
  item: ContentItem;
  showDates: boolean;
  type: Section["type"];
  index: number;
  count: number;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id });
  const removeItem = useEditor((s) => s.removeItem);
  const updateItem = useEditor((s) => s.updateItem);
  const reorderItems = useEditor((s) => s.reorderItems);
  const coarse = useCoarsePointer();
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
        {coarse ? (
          <div className="flex items-center gap-0.5">
            <Button
              variant="ghost"
              size="icon-xs"
              disabled={index === 0}
              onClick={() => reorderItems(sectionId, index, index - 1)}
              aria-label="上移条目"
              title="上移条目"
            >
              <ArrowUp className="size-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              disabled={index === count - 1}
              onClick={() => reorderItems(sectionId, index, index + 1)}
              aria-label="下移条目"
              title="下移条目"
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
        <div className="flex-1" />
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={() => updateItem(sectionId, item.id, { visible: !visible })}
          title={visible ? "隐藏条目" : "显示条目"}
          aria-label={visible ? "隐藏条目" : "显示条目"}
        >
          {visible ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
        </Button>
        <ConfirmDialog
          title="删除这条内容？"
          description="删除后可点顶部「撤销」找回（撤销栈最多 60 步，刷新页面会清空）。"
          trigger={
            <Button
              variant="ghost"
              size="icon-xs"
              className="opacity-100 transition-opacity md:opacity-0 md:group-hover/item:opacity-100 md:focus-within:opacity-100 md:focus-visible:opacity-100"
              aria-label="删除条目"
            >
              <Trash2 className="size-3.5 text-destructive" />
            </Button>
          }
          onConfirm={() => {
            removeItem(sectionId, item.id);
            toast.success("已删除，可点顶部「撤销」找回");
          }}
        />
      </div>
      <ItemEditor sectionId={sectionId} item={item} showDates={showDates} type={type} />
    </div>
  );
}

export function SectionCard({ section }: { section: Section }) {
  const removeSection = useEditor((s) => s.removeSection);
  const addItem = useEditor((s) => s.addItem);
  const reorderItems = useEditor((s) => s.reorderItems);
  const toggleSectionVisible = useEditor((s) => s.toggleSectionVisible);
  const resumeId = useEditor((s) => s.resume?.id);
  const showDates = SHOW_DATES.has(section.type);
  const visible = section.visible ?? true;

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

  return (
    <section
      data-section-id={section.id}
      className="rounded-xl border border-border bg-card p-3"
    >
      <div className="mb-3 flex items-center gap-1.5">
        <TitleField section={section} className="text-sm" />
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={() => toggleSectionVisible(section.id)}
          title={visible ? "隐藏模块" : "显示模块"}
          aria-label={visible ? "隐藏模块" : "显示模块"}
        >
          {visible ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
        </Button>
        <ConfirmDialog
          title={`删除「${section.title}」？`}
          description="确定要删除此模块吗？删除后可点顶部「撤销」找回（撤销栈最多 60 步，刷新页面会清空）。"
          trigger={
            <Button variant="ghost" size="icon-xs" aria-label="删除模块">
              <Trash2 className="size-3.5 text-destructive" />
            </Button>
          }
          onConfirm={() => {
            removeSection(section.id);
            toast.success("已删除，可点顶部「撤销」找回");
          }}
        />
      </div>

      <ReviewSuggestionRail resumeId={resumeId} sectionId={section.id} />

      {section.type === "custom" && (
        <p className="mb-2 text-[11px] text-muted-foreground">
          自由模块：标题与条目均可自定义，条目正文支持富文本编辑。
        </p>
      )}
      {section.type === "certificates" && (
        <p className="mb-2 text-[11px] text-muted-foreground">
          支持文字证书/荣誉与图片作品混排；图片部分不参与文本检测。
        </p>
      )}

      {section.type === "certificates" ? (
        <CertificatesEditor section={section} />
      ) : (
        <>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <div className="space-y-3">
              <SortableContext
                items={section.items.map((i) => i.id)}
                strategy={verticalListSortingStrategy}
              >
                {section.items.map((item, idx) => (
                  <SortableItemRow
                    key={item.id}
                    sectionId={section.id}
                    item={item}
                    showDates={showDates}
                    type={section.type}
                    index={idx}
                    count={section.items.length}
                  />
                ))}
              </SortableContext>
            </div>
          </DndContext>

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
