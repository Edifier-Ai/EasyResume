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
  { type: "certificates", label: "证书作品", icon: <Trophy className="size-4" /> },
  { type: "custom", label: "自定义模块", icon: <Type className="size-4" /> },
];

function AddModuleMenu({ triggerClassName }: { triggerClassName?: string }) {
  const addSection = useEditor((s) => s.addSection);
  const setSelectedModule = useEditor((s) => s.setSelectedModule);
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
              setSelectedModule(id);
            }}
          >
            {opt.icon} {opt.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** 去掉拖拽/显隐/删除等交互控件的宽度，便于标题/摘要独占一行截断显示 */
const stripTags = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

function sectionSummary(section: Section): { summary: string; hidden: number } {
  const vis = section.items.filter((i) => i.visible ?? true);
  const hidden = section.items.length - vis.length;
  if (vis.length === 0) return { summary: section.items.length === 0 ? "无条目" : "条目已隐藏", hidden };
  const first = vis[0];
  let text = first.heading || itemSubheading(first, section.type) || stripTags(first.text);
  if (!text) text = "未命名条目";
  if (vis.length > 1) text += ` 等 ${vis.length} 条`;
  return { summary: text, hidden };
}

// ---------------------------------------------------------------------------
// 顶部选中模块卡（始终置顶）
// ---------------------------------------------------------------------------

function SelectedBasicsCard() {
  return (
    <section className="rounded-xl border border-border bg-card p-3">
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

// ---------------------------------------------------------------------------
// 模块块（基本信息块 + 分区块）
// ---------------------------------------------------------------------------

const BLOCK_SHELL =
  "group relative flex items-stretch gap-1 rounded-lg border border-border bg-card px-1 py-1.5 transition-colors hover:border-primary/50";

function BasicsModuleBlock({ selected, onSelect }: { selected: boolean; onSelect: () => void }) {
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
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      title="选中编辑（再次点击取消选中）"
      className={cn(BLOCK_SHELL, "cursor-pointer", selected && "border-primary bg-primary/5 ring-1 ring-primary/30")}
    >
      <div className="min-w-0 flex-1 px-1.5 py-0.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <UserRound className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="truncate text-sm font-semibold">基本信息</span>
        </div>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{summary}</p>
        <p className="mt-0.5 text-[10px] text-muted-foreground/70">布局三选 · 头像 · 基础/自定义字段 · GitHub</p>
      </div>
      <div className="flex shrink-0 flex-col items-center justify-between gap-0.5">
        <span
          role="button"
          tabIndex={0}
          aria-label="选择手柄"
          title="选择手柄（触屏点按选中）"
          className="cursor-pointer rounded p-1 text-muted-foreground/50 hover:bg-muted hover:text-muted-foreground"
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              e.stopPropagation();
              onSelect();
            }
          }}
        >
          <GripVertical className="size-3.5" />
        </span>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={selected ? "取消选中" : "选中编辑"}
          title={selected ? "取消选中" : "选中编辑"}
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
        >
          {selected ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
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
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      title="选中编辑（再次点击取消选中）"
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
            <span className="shrink-0 rounded-sm bg-muted px-1 text-[10px] text-muted-foreground">已隐藏</span>
          )}
        </div>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {section.type === "certificates" ? `${section.items.length} 张证书/作品图` : summary}
          {hidden > 0 && section.type !== "certificates" ? ` · ${hidden} 隐藏` : ""}
        </p>
        {section.type === "custom" && (
          <span className="mt-0.5 inline-block rounded-sm border border-dashed border-border px-1 text-[10px] text-muted-foreground">
            自定义模块
          </span>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-center justify-between gap-0.5">
        {coarse ? (
          /* 移动/触屏：拖拽降级为上移/下移按钮 */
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
          title={visible ? "隐藏模块" : "显示模块"}
          aria-label={visible ? "隐藏模块" : "显示模块"}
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

// ---------------------------------------------------------------------------
// 模块分块导航（E①）：顶部选中卡 + 模块列表
// showSelectedCard=false 时只渲染模块列表（三栏式左栏用），选中卡由中栏单独渲染。
// ---------------------------------------------------------------------------

export function SectionList({ showSelectedCard = true }: { showSelectedCard?: boolean }) {
  const resume = useEditor((s) => s.resume);
  const reorderSections = useEditor((s) => s.reorderSections);
  const reorderItems = useEditor((s) => s.reorderItems);
  const selectedModule = useEditor((s) => s.selectedModule);
  const setSelectedModule = useEditor((s) => s.setSelectedModule);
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
    if (activeSectionIdx >= 0) {
      const overSectionIdx = sections.findIndex((s) => s.id === overId);
      if (overSectionIdx >= 0) reorderSections(activeSectionIdx, overSectionIdx);
      return;
    }

    for (const section of sections) {
      const activeItemIdx = section.items.findIndex((i) => i.id === activeId);
      if (activeItemIdx >= 0) {
        const overItemIdx = section.items.findIndex((i) => i.id === overId);
        if (overItemIdx >= 0) reorderItems(section.id, activeItemIdx, overItemIdx);
        return;
      }
    }
  };

  // 选中/折叠/展开统一下发 store：同模块再点在「折叠↔展开」间切换（保留选中态）
  const pick = (id: string) => setSelectedModule(id);

  return (
    <div className="space-y-3">
      {/* 顶部选中模块卡（折叠时收起，仅保留模块列表中的选中态）；三栏式左栏隐藏，由中栏渲染 */}
      {showSelectedCard && expanded && selectedId === "basics" && <SelectedBasicsCard />}
      {showSelectedCard && expanded && selectedSection && <SelectedSectionCard section={selectedSection} />}

      {/* 移动端：模块导航折叠（桌面始终展开） */}
      <button
        type="button"
        className="flex w-full items-center justify-between rounded-md px-1 py-1 text-xs font-medium text-muted-foreground md:hidden"
        aria-expanded={navOpen}
        onClick={() => setNavOpen((v) => !v)}
      >
        模块导航（{1 + sections.length} 个模块）
        <span aria-hidden>{navOpen ? "▴" : "▾"}</span>
      </button>

      <div ref={navRef} data-module-nav className={cn("space-y-1.5", !navOpen && "hidden md:block")}>
        {/* 基本信息块（固定首位） */}
        <BasicsModuleBlock selected={selectedId === "basics"} onSelect={() => pick("basics")} />

        {/* 分区块（可拖拽排序） */}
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

      {/* 隐藏分区：保留 data-section-id 供体检/预览定位（display:none，重渲染成本可忽略） */}
      {expanded &&
        selectedSection &&
        sections
          .filter((s) => s.id !== selectedSection.id)
          .map((s) => (
            <div key={s.id} data-section-id={s.id} className="hidden" aria-hidden>
              {s.items.map((it) => (
                <div key={it.id} data-item-id={it.id} />
              ))}
            </div>
          ))}
    </div>
  );
}
