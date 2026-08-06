"use client";

import { Input } from "@/components/ui/input";
import { RichTextEditor } from "./RichTextEditor";
import { useEditor } from "@/lib/store";
import type { ContentItem } from "@/lib/types";

interface ItemEditorProps {
  sectionId: string;
  item: ContentItem;
  showDates: boolean;
}

/**
 * 单条内容编辑器：子标题 / 角色 / 起止时间 + Tiptap 富文本正文。
 * 数据流：受控于 zustand store（实时预览 + 自动保存 + 撤销重做）。
 */
export function ItemEditor({ sectionId, item, showDates }: ItemEditorProps) {
  const updateItem = useEditor((s) => s.updateItem);
  const updateItemText = useEditor((s) => s.updateItemText);

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <Input
          value={item.heading ?? ""}
          onChange={(e) => updateItem(sectionId, item.id, { heading: e.target.value })}
          placeholder="名称（公司 / 学校 / 项目）"
          className="h-8 text-sm"
        />
        <Input
          value={item.subheading ?? ""}
          onChange={(e) => updateItem(sectionId, item.id, { subheading: e.target.value })}
          placeholder="角色（职位 / 学位）"
          className="h-8 text-sm"
        />
      </div>

      {showDates && (
        <div className="flex items-center gap-2">
          <Input
            type="month"
            value={item.dates?.start ?? ""}
            onChange={(e) =>
              updateItem(sectionId, item.id, {
                dates: { ...item.dates, start: e.target.value },
              })
            }
            className="h-8 w-40 text-xs"
            aria-label="开始时间"
          />
          <span className="text-xs text-muted-foreground">至</span>
          <Input
            type="month"
            value={item.dates?.end ?? ""}
            onChange={(e) =>
              updateItem(sectionId, item.id, {
                dates: { ...item.dates, end: e.target.value },
              })
            }
            className="h-8 w-40 text-xs"
            placeholder="留空 = 至今"
            aria-label="结束时间"
          />
        </div>
      )}

      <RichTextEditor
        content={item.text}
        onChange={(html) => updateItemText(sectionId, item.id, html)}
        placeholder="用「动词 + 做了什么 + 量化结果」描述，例如：主导首屏性能优化，加载时间从 3.2s 降至 1.1s"
      />
    </div>
  );
}
