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
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Plus,
  GraduationCap,
  Briefcase,
  FolderKanban,
  Wrench,
  Type,
  MessageSquare,
  Trophy,
  UserRound,
  Eye,
  EyeOff,
  GripVertical,
  Trash2,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SectionCardBody, TitleField, itemSubheading } from "./SectionCard";
import { BasicsEditor } from "./BasicsEditor";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { clearPreviewFocus, pinPreviewTarget } from "@/lib/previewFocus";
import { useEditor } from "@/lib/store";
import { useCoarsePointer } from "@/lib/use-media";
import type { Section, SectionType } from "@/lib/types";
import { cn } from "@/lib/utils";

const SECTION_OPTIONS: { type: SectionType; label: string; icon: React.ReactNode }[] = [
  { type: "work", label: "工作经历", icon: <Briefcase className="size-4" /> },
  { type: "project", label: "项目经历", icon: <FolderKanban className="size-4" /> },
  { type: "education", label: "教育经历", icon: <GraduationCap className="size-4" /> },
  { type: "skill", label: "专业技能", icon: <Wrench className="size-4" /> },
  { type: "selfEvaluation", label: "自我评价", icon: <MessageSquare className="size-4" /> },
  { type: "certificates", label: "证书与荣誉", icon: <Trophy className="size-4" /> },
  { type: "custom", label: "自定义模块", icon: <Type className="size-4" /> },
];

export function AddModuleMenu({
  label = "添加模块",
  variant = "outline",
  align = "start",
  triggerClassName,
  onAdded,
}: {
  label?: string;
  variant?: "outline" | "ghost" | "secondary";
  align?: "start" | "end";
  triggerClassName?: string;
  onAdded?: (id: string) => void;
}) {
  const addSection = useEditor((s) => s.addSection);
  const selectModuleForEdit = useEditor((s) => s.selectModuleForEdit);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant={variant}
          size="sm"
          aria-label={label}
          title={label}
          className={triggerClassName}
        >
          <Plus className="size-3.5 shrink-0" aria-hidden />
          <span>{label}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-44">
        {SECTION_OPTIONS.map((opt) => (
          <DropdownMenuItem
            key={opt.type}
            onClick={() => {
              const id = addSection(opt.type);
              selectModuleForEdit(id);
              onAdded?.(id);
            }}
          >
            {opt.icon} {opt.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const stripTags = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

function sectionSummary(section: Section): { summary: string; hidden: number } {
  const vis = section.items.filter((i) => i.visible ?? true);
  const hidden = section.items.length - vis.length;
  if (vis.length === 0) {
    return { summary: section.items.length === 0 ? "暂无内容" : "内容已隐藏", hidden };
  }
  if (section.type === "certificates") {
    const imgCount = vis.filter((i) => Boolean(i.photoUrl)).length;
    const textCount = vis.length - imgCount;
    const parts: string[] = [];
    if (textCount > 0) parts.push(`${textCount} 条文字`);
    if (imgCount > 0) parts.push(`${imgCount} 张图片`);
    return { summary: parts.join(" · ") || `${vis.length} 项`, hidden };
  }
  const first = vis[0];
  let text = first.heading || itemSubheading(first, section.type) || stripTags(first.text);
  if (!text) text = "未填写标题";
  if (vis.length > 1) text += ` 等 ${vis.length} 条`;
  return { summary: text, hidden };
}

function BasicsAccordionCard({
  expanded,
  onToggle,
}: {
  expanded: boolean;
  onToggle: () => void;
}) {
  const basics = useEditor((s) => s.resume?.basics);
  if (!basics) return null;
  const summary =
    [basics.name, basics.label].filter(Boolean).join(" · ") || "姓名 / 求职意向 · 联系方式";

  return (
    <section
      data-section-id="basics"
      className={cn(
        "overflow-hidden rounded-xl border bg-card transition-colors",
        expanded
          ? "border-primary/45 shadow-xs"
          : "border-border hover:border-primary/40"
      )}
    >
      <button
        type="button"
        aria-expanded={expanded}
        onClick={onToggle}
        className="flex w-full items-center gap-2 px-3 py-2.5 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted/70 text-muted-foreground">
          <UserRound className="size-3.5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">基本信息</span>
          {!expanded && (
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{summary}</p>
          )}
        </div>
        <span className="flex size-6 shrink-0 items-center justify-center" aria-hidden>
          {expanded ? (
            <ChevronDown className="size-4 text-primary" />
          ) : (
            <ChevronRight className="size-4 text-muted-foreground" />
          )}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-border/70 p-3.5">
          <BasicsEditor bare />
        </div>
      )}
    </section>
  );
}

function SortableSectionAccordionCard({
  section,
  expanded,
  onToggle,
  index,
  count,
}: {
  section: Section;
  expanded: boolean;
  onToggle: () => void;
  index: number;
  count: number;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: section.id,
  });
  const removeSection = useEditor((s) => s.removeSection);
  const toggleSectionVisible = useEditor((s) => s.toggleSectionVisible);
  const reorderSections = useEditor((s) => s.reorderSections);
  const coarse = useCoarsePointer();
  const visible = section.visible ?? true;
  const { summary, hidden } = sectionSummary(section);

  return (
    <section
      ref={setNodeRef}
      data-section-id={section.id}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "overflow-hidden rounded-xl border bg-card transition-colors",
        isDragging && "z-20 opacity-85 shadow-xl",
        expanded
          ? "border-primary/45 shadow-xs"
          : "border-border hover:border-primary/40",
        !visible && !expanded && "opacity-70"
      )}
    >
      <div
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        onClick={onToggle}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onToggle();
          }
        }}
        className="flex cursor-pointer items-center gap-1.5 px-2.5 py-2.5 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        {coarse ? (
          <div className="flex shrink-0 flex-col">
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="上移模块"
              title="上移"
              disabled={index === 0}
              onClick={(e) => {
                e.stopPropagation();
                reorderSections(index, index - 1);
              }}
            >
              <ArrowUp className="size-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="下移模块"
              title="下移"
              disabled={index === count - 1}
              onClick={(e) => {
                e.stopPropagation();
                reorderSections(index, index + 1);
              }}
            >
              <ArrowDown className="size-3.5" />
            </Button>
          </div>
        ) : (
          <button
            type="button"
            {...attributes}
            {...listeners}
            className="shrink-0 cursor-grab rounded p-1 text-muted-foreground/50 hover:bg-muted hover:text-muted-foreground active:cursor-grabbing"
            aria-label="拖动排序"
            onClick={(e) => e.stopPropagation()}
          >
            <GripVertical className="size-4" />
          </button>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            {expanded ? (
              <TitleField
                section={section}
                selectOnFocus={false}
                className="truncate text-sm"
                placeholder="模块标题"
              />
            ) : (
              <span className="truncate text-sm font-semibold">
                {section.title || "未命名模块"}
              </span>
            )}
            {!visible && (
              <span className="shrink-0 rounded-sm bg-muted px-1 text-[11px] text-muted-foreground">
                已隐藏
              </span>
            )}
            {!expanded && section.type === "custom" && (
              <span className="shrink-0 rounded-sm border border-dashed border-border px-1 text-[11px] text-muted-foreground">
                自定义
              </span>
            )}
          </div>
          {!expanded && (
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {summary}
              {hidden > 0 ? ` · ${hidden} 条已隐藏` : ""}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon-xs"
            title={visible ? "在简历中隐藏此模块" : "在简历中显示此模块"}
            aria-label={visible ? "在简历中隐藏此模块" : "在简历中显示此模块"}
            onClick={(e) => {
              e.stopPropagation();
              toggleSectionVisible(section.id);
            }}
          >
            {visible ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
          </Button>
          <ConfirmDialog
            title={`删除「${section.title}」？`}
            description="删除后可点击顶部「撤销」恢复。"
            trigger={
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="删除模块"
                onClick={(e) => e.stopPropagation()}
              >
                <Trash2 className="size-3.5 text-destructive" />
              </Button>
            }
            onConfirm={() => {
              removeSection(section.id);
              toast.success("已删除，可点击顶部「撤销」恢复");
            }}
          />
          <span className="flex size-6 items-center justify-center" aria-hidden>
            {expanded ? (
              <ChevronDown className="size-4 text-primary" />
            ) : (
              <ChevronRight className="size-4 text-muted-foreground" />
            )}
          </span>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-border/70 p-3.5">
          <SectionCardBody section={section} />
        </div>
      )}
    </section>
  );
}

export function AccordionModuleList({
  onExpandModule,
  showBottomAdd = true,
}: {
  onExpandModule?: (id: string) => void;
  showBottomAdd?: boolean;
}) {
  const resume = useEditor((s) => s.resume);
  const reorderSections = useEditor((s) => s.reorderSections);
  const selectedModule = useEditor((s) => s.selectedModule);
  const moduleCollapsed = useEditor((s) => s.moduleCollapsed);
  const setSelectedModule = useEditor((s) => s.setSelectedModule);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  if (!resume) return null;

  const sections = resume.sections;
  const expandedId = moduleCollapsed ? null : selectedModule;

  const handleToggle = (id: string) => {
    const willExpand = expandedId !== id;
    setSelectedModule(id);
    if (willExpand) {
      pinPreviewTarget({ sectionId: id });
      onExpandModule?.(id);
    } else {
      clearPreviewFocus();
    }
  };

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    const activeKey = String(active.id);
    const overKey = String(over.id);
    if (activeKey === overKey) return;

    const from = sections.findIndex((s) => s.id === activeKey);
    const to = sections.findIndex((s) => s.id === overKey);
    if (from >= 0 && to >= 0) {
      reorderSections(from, to);
    }
  };

  return (
    <div data-module-nav className="space-y-2.5">
      <BasicsAccordionCard
        expanded={expandedId === "basics"}
        onToggle={() => handleToggle("basics")}
      />

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={sections.map((s) => s.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2.5">
            {sections.map((section, idx) => (
              <SortableSectionAccordionCard
                key={section.id}
                section={section}
                expanded={expandedId === section.id}
                onToggle={() => handleToggle(section.id)}
                index={idx}
                count={sections.length}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {showBottomAdd && (
        <div className="pt-0.5">
          <AddModuleMenu
            label="添加模块"
            onAdded={onExpandModule}
            triggerClassName="w-full border-dashed"
          />
        </div>
      )}
    </div>
  );
}
