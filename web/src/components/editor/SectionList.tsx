"use client";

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
import { SectionCard, TitleField, itemSubheading } from "./SectionCard";
import { BasicsEditor } from "./BasicsEditor";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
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
  { type: "certificates", label: "证书荣誉", icon: <Trophy className="size-4" /> },
  { type: "custom", label: "自定义模块", icon: <Type className="size-4" /> },
];

function AddModuleMenu({ triggerClassName }: { triggerClassName?: string }) {
  const addSection = useEditor((s) => s.addSection);
  const selectModuleForEdit = useEditor((s) => s.selectModuleForEdit);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className={triggerClassName}>
          <Plus className="size-4" /> 添加模块
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-44">
        {SECTION_OPTIONS.map((opt) => (
          <DropdownMenuItem
            key={opt.type}
            onClick={() => {
              const id = addSection(opt.type);
              selectModuleForEdit(id);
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
  if (vis.length === 0) return { summary: section.items.length === 0 ? "无条目" : "条目已隐藏", hidden };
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
  if (!text) text = "未命名条目";
  if (vis.length > 1) text += ` 等 ${vis.length} 条`;
  return { summary: text, hidden };
}

function SelectedBasicsCard() {
  return (
    <section data-section-id="basics" className="rounded-xl border border-border bg-card p-3">
      <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
        <UserRound className="size-4 text-muted-foreground" aria-hidden />
        基本信息
      </h2>
      <BasicsEditor bare />
    </section>
  );
}

function SelectedSectionCard({ section }: { section: Section }) {
  return <SectionCard section={section} />;
}

const BLOCK_SHELL =
  "group relative flex items-stretch gap-1 rounded-lg border border-border bg-card px-1 py-1.5 transition-colors hover:border-primary/50";

function BasicsModuleBlock({
  selected,
  expanded,
  onSelect,
}: {
  selected: boolean;
  expanded: boolean;
  onSelect: () => void;
}) {
  const basics = useEditor((s) => s.resume?.basics);
  if (!basics) return null;
  const summary =
    [basics.name, basics.label].filter(Boolean).join(" · ") || "姓名 / 求职意向 · 联系方式";

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      title="点击展开或收起基本信息表单"
      className={cn(
        BLOCK_SHELL,
        "cursor-pointer",
        selected && "border-primary bg-primary/5 ring-1 ring-primary/30"
      )}
    >
      <div className="min-w-0 flex-1 px-1.5 py-0.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <UserRound className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="truncate text-sm font-semibold">基本信息</span>
        </div>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{summary}</p>
        <p className="mt-0.5 text-[10px] text-muted-foreground/70">
          头像 · 基础字段 · 自定义字段 · GitHub
        </p>
      </div>
      <div className="flex shrink-0 items-center pr-0.5">
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={selected && expanded ? "收起编辑表单" : "展开编辑表单"}
          title={selected && expanded ? "收起编辑表单" : "展开编辑表单"}
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
        >
          {selected && expanded ? (
            <ChevronDown className="size-3.5 text-primary" />
          ) : (
            <ChevronRight className="size-3.5 text-muted-foreground" />
          )}
        </Button>
      </div>
    </div>
  );
}

function SortableSectionModuleBlock({
  section,
  selected,
  onSelect,
  index,
  count,
}: {
  section: Section;
  selected: boolean;
  onSelect: () => void;
  index: number;
  count: number;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: section.id,
  });
  const removeSection = useEditor((s) => s.removeSection);
  const toggleSectionVisible = useEditor((s) => s.toggleSectionVisible);
  const reorderSections = useEditor((s) => s.reorderSections);
  const setSelectedModule = useEditor((s) => s.setSelectedModule);
  const coarse = useCoarsePointer();
  const visible = section.visible ?? true;
  const { summary, hidden } = sectionSummary(section);

  return (
    <div
      ref={setNodeRef}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      onClick={onSelect}
      onKeyDown={(e) => {
        // 输入框/按钮等子控件内部按键不触发外层折叠或选择
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      title="选中编辑（再次点击收起表单）"
      className={cn(
        BLOCK_SHELL,
        "cursor-pointer",
        isDragging && "z-20 opacity-80 shadow-xl",
        selected && "border-primary bg-primary/5 ring-1 ring-primary/30"
      )}
    >
      <div className="min-w-0 flex-1 px-1.5 py-0.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <TitleField section={section} className="truncate text-sm" placeholder="模块标题" />
          {!visible && (
            <span className="shrink-0 rounded-sm bg-muted px-1 text-[10px] text-muted-foreground">
              已隐藏
            </span>
          )}
        </div>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {summary}
          {hidden > 0 ? ` · ${hidden} 隐藏` : ""}
        </p>
        {section.type === "custom" && (
          <span className="mt-0.5 inline-block rounded-sm border border-dashed border-border px-1 text-[10px] text-muted-foreground">
            自定义模块
          </span>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-center justify-between gap-0.5">
        {coarse ? (
          <div className="flex flex-col">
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
            className="cursor-grab rounded p-1 text-muted-foreground/50 hover:bg-muted hover:text-muted-foreground active:cursor-grabbing"
            aria-label="拖动排序"
            onClick={(e) => e.stopPropagation()}
          >
            <GripVertical className="size-3.5" />
          </button>
        )}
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
          description="确定要删除此模块吗？删除后可点顶部「撤销」找回（撤销栈最多 60 步，刷新页面会清空）。"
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
            if (selected) setSelectedModule(null);
            removeSection(section.id);
            toast.success("已删除，可点顶部「撤销」找回");
          }}
        />
      </div>
    </div>
  );
}

/**
 * 模块分块导航：
 * - 桌面左栏（showSelectedCard=false）：仅渲染模块列表；
 * - 移动端编辑页（showSelectedCard=true）：把模块切换条置顶，方便在长表单上方随时切换模块。
 */
export function SectionList({ showSelectedCard = true }: { showSelectedCard?: boolean }) {
  const resume = useEditor((s) => s.resume);
  const reorderSections = useEditor((s) => s.reorderSections);
  const selectedModule = useEditor((s) => s.selectedModule);
  const setSelectedModule = useEditor((s) => s.setSelectedModule);
  const selectModuleForEdit = useEditor((s) => s.selectModuleForEdit);
  const moduleCollapsed = useEditor((s) => s.moduleCollapsed);
  const [navOpen, setNavOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  if (!resume) return null;

  const sections = resume.sections;
  const selectedSection =
    selectedModule && selectedModule !== "basics"
      ? sections.find((s) => s.id === selectedModule) ?? null
      : null;
  const selectedId: string | null =
    selectedModule === "basics" ? "basics" : selectedSection ? selectedSection.id : null;
  const expanded = selectedId !== null && !moduleCollapsed;

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId === overId) return;

    const activeSectionIdx = sections.findIndex((s) => s.id === activeId);
    const overSectionIdx = sections.findIndex((s) => s.id === overId);
    if (activeSectionIdx >= 0 && overSectionIdx >= 0) {
      reorderSections(activeSectionIdx, overSectionIdx);
    }
  };

  const currentModuleTitle =
    selectedId === "basics"
      ? "基本信息"
      : selectedSection?.title || "选择模块";

  const pick = (id: string) => {
    if (showSelectedCard) {
      selectModuleForEdit(id);
      setNavOpen(false);
    } else {
      setSelectedModule(id);
    }
  };

  return (
    <div className="space-y-3">
      {/* 移动端：模块切换置顶（横向快选 + 可展开管理列表），避免埋在长表单底部 */}
      {showSelectedCard && (
        <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-2">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              className="flex flex-1 items-center justify-between rounded-md px-1.5 py-1 text-xs font-medium text-foreground"
              aria-expanded={navOpen}
              onClick={() => setNavOpen((v) => !v)}
            >
              <span>
                当前模块：{currentModuleTitle}（共 {1 + sections.length} 个）
              </span>
              <span className="text-muted-foreground" aria-hidden>
                {navOpen ? "收起管理 ▴" : "管理模块 ▾"}
              </span>
            </button>
          </div>
          {!navOpen && (
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => selectModuleForEdit("basics")}
                className={cn(
                  "shrink-0 rounded-full border px-2.5 py-1 text-xs transition-colors",
                  selectedId === "basics"
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground"
                )}
              >
                基本信息
              </button>
              {sections.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => selectModuleForEdit(s.id)}
                  className={cn(
                    "shrink-0 rounded-full border px-2.5 py-1 text-xs transition-colors",
                    selectedId === s.id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground",
                    (s.visible ?? true) === false && "opacity-55"
                  )}
                >
                  {s.title}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 模块列表（桌面左栏常显；移动端展开管理时显示） */}
      <div
        ref={navRef}
        data-module-nav
        className={cn("space-y-1.5", showSelectedCard && !navOpen && "hidden")}
      >
        <BasicsModuleBlock
          selected={selectedId === "basics"}
          expanded={expanded}
          onSelect={() => pick("basics")}
        />

        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={sections.map((s) => s.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-1.5">
              {sections.map((section, idx) => (
                <SortableSectionModuleBlock
                  key={section.id}
                  section={section}
                  selected={selectedId === section.id}
                  onSelect={() => pick(section.id)}
                  index={idx}
                  count={sections.length}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>

        <div className="pt-1">
          <AddModuleMenu triggerClassName="w-full border-dashed" />
        </div>
      </div>

      {/* 移动端：选中模块表单紧跟顶部导航条 */}
      {showSelectedCard && expanded && selectedId === "basics" && <SelectedBasicsCard />}
      {showSelectedCard && expanded && selectedSection && (
        <SelectedSectionCard section={selectedSection} />
      )}
    </div>
  );
}
