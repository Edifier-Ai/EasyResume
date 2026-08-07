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
} from "@dnd-kit/sortable";
import { Plus, GraduationCap, Briefcase, FolderKanban, Wrench, Type, MessageSquare, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SectionCard } from "./SectionCard";
import { useEditor } from "@/lib/store";
import type { SectionType } from "@/lib/types";

const SECTION_OPTIONS: { type: SectionType; label: string; icon: React.ReactNode }[] = [
  { type: "work", label: "工作经历", icon: <Briefcase className="size-4" /> },
  { type: "project", label: "项目经历", icon: <FolderKanban className="size-4" /> },
  { type: "education", label: "教育经历", icon: <GraduationCap className="size-4" /> },
  { type: "skill", label: "专业技能", icon: <Wrench className="size-4" /> },
  { type: "selfEvaluation", label: "自我评价", icon: <MessageSquare className="size-4" /> },
  { type: "certificates", label: "证书作品", icon: <Trophy className="size-4" /> },
  { type: "custom", label: "自定义分区", icon: <Type className="size-4" /> },
];

function AddSectionMenu() {
  const addSection = useEditor((s) => s.addSection);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="w-full border-dashed">
          <Plus className="size-4" /> 添加分区
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-48">
        {SECTION_OPTIONS.map((opt) => (
          <DropdownMenuItem key={opt.type} onClick={() => addSection(opt.type)}>
            {opt.icon} {opt.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SectionList() {
  const resume = useEditor((s) => s.resume);
  const reorderSections = useEditor((s) => s.reorderSections);
  const reorderItems = useEditor((s) => s.reorderItems);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  if (!resume) return null;

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId === overId) return;

    const sections = resume.sections;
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

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext
        items={resume.sections.map((s) => s.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="space-y-4">
          {resume.sections.map((section) => (
            <SectionCard key={section.id} section={section} />
          ))}
        </div>
      </SortableContext>
      <div className="mt-4">
        <AddSectionMenu />
      </div>
    </DndContext>
  );
}
