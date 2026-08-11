"use client";

import { useEffect, useMemo, useRef } from "react";
import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Link as LinkIcon,
  Palette,
  RemoveFormatting,
  Underline,
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { registerTiptapEditor } from "./tiptapRegistry";
import {
  createReviewDecorations,
  REVIEW_DECORATION_META,
} from "./reviewHighlight";
import {
  itemReviewSuggestions,
  type ReviewSuggestion,
  useReviewSuggestions,
} from "@/lib/reviewSuggestions";
import { cn } from "@/lib/utils";

interface RichTextEditorProps {
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
  className?: string;
  /** 三个定位字段齐全时，原文证据会以非持久化 Decoration 高亮。 */
  resumeId?: string;
  sectionId?: string;
  itemId?: string;
}

/** 文字/背景色板（对齐 Magic Resume 富文本 15 色） */
const TEXT_COLORS: { name: string; value: string }[] = [
  { name: "黑色", value: "#000000" },
  { name: "深灰", value: "#4b5563" },
  { name: "灰色", value: "#9ca3af" },
  { name: "红色", value: "#dc2626" },
  { name: "橙色", value: "#ea580c" },
  { name: "橙黄", value: "#f59e0b" },
  { name: "黄色", value: "#eab308" },
  { name: "黄绿", value: "#84cc16" },
  { name: "绿色", value: "#16a34a" },
  { name: "青色", value: "#06b6d4" },
  { name: "浅蓝", value: "#38bdf8" },
  { name: "蓝色", value: "#2563eb" },
  { name: "紫色", value: "#7c3aed" },
  { name: "紫红", value: "#c026d3" },
  { name: "粉色", value: "#ec4899" },
];

function ToolbarButton({
  onClick,
  isActive = false,
  title,
  children,
}: {
  onClick: () => void;
  isActive?: boolean;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        "inline-flex size-6 items-center justify-center rounded transition-colors",
        isActive
          ? "bg-primary/15 text-primary"
          : "text-muted-foreground hover:bg-muted hover:text-foreground"
      )}
    >
      {children}
    </button>
  );
}

function ColorPicker({
  active,
  onPick,
  onClear,
}: {
  active: boolean;
  onPick: (color: string) => void;
  onClear: () => void;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          title="文字颜色"
          onMouseDown={(e) => e.preventDefault()}
          className={cn(
            "inline-flex size-6 items-center justify-center rounded transition-colors",
            active
              ? "bg-primary/15 text-primary"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <Palette className="size-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-44 p-2">
        <div className="grid grid-cols-5 gap-1">
          {TEXT_COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              title={c.name}
              onClick={() => onPick(c.value)}
              className="size-6 rounded ring-1 ring-border transition-transform hover:scale-110"
              style={{ backgroundColor: c.value }}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={onClear}
          className="mt-2 w-full rounded border border-border px-2 py-1 text-xs text-muted-foreground hover:bg-muted"
        >
          清除颜色
        </button>
      </PopoverContent>
    </Popover>
  );
}

function HighlightPicker({
  active,
  onPick,
  onClear,
}: {
  active: boolean;
  onPick: (color: string) => void;
  onClear: () => void;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          title="背景颜色"
          onMouseDown={(e) => e.preventDefault()}
          className={cn(
            "inline-flex size-6 items-center justify-center rounded transition-colors",
            active
              ? "bg-primary/15 text-primary"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <Highlighter className="size-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-44 p-2">
        <div className="grid grid-cols-5 gap-1">
          {TEXT_COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              title={c.name}
              onClick={() => onPick(`${c.value}44`)}
              className="size-6 rounded ring-1 ring-border transition-transform hover:scale-110"
              style={{ backgroundColor: `${c.value}44` }}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={onClear}
          className="mt-2 w-full rounded border border-border px-2 py-1 text-xs text-muted-foreground hover:bg-muted"
        >
          清除背景
        </button>
      </PopoverContent>
    </Popover>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const setLink = () => {
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("链接地址（留空则移除链接）", prev ?? "https://");
    if (url === null) return;
    if (url === "" || url === "https://") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b border-border/60 px-1 py-1">
      <ToolbarButton
        title="加粗"
        isActive={editor.isActive("bold")}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        <Bold className="size-3.5" />
      </ToolbarButton>
      <ToolbarButton
        title="斜体"
        isActive={editor.isActive("italic")}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        <Italic className="size-3.5" />
      </ToolbarButton>
      <ToolbarButton
        title="下划线"
        isActive={editor.isActive("underline")}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      >
        <Underline className="size-3.5" />
      </ToolbarButton>
      <ColorPicker
        active={editor.isActive("textStyle")}
        onPick={(c) => editor.chain().focus().setColor(c).run()}
        onClear={() => editor.chain().focus().unsetColor().run()}
      />
      <HighlightPicker
        active={editor.isActive("highlight")}
        onPick={(c) => editor.chain().focus().toggleHighlight({ color: c }).run()}
        onClear={() => editor.chain().focus().unsetHighlight().run()}
      />
      <span className="mx-1 h-4 w-px bg-border/60" />
      <ToolbarButton
        title="左对齐"
        isActive={editor.isActive({ textAlign: "left" })}
        onClick={() => editor.chain().focus().setTextAlign("left").run()}
      >
        <AlignLeft className="size-3.5" />
      </ToolbarButton>
      <ToolbarButton
        title="居中对齐"
        isActive={editor.isActive({ textAlign: "center" })}
        onClick={() => editor.chain().focus().setTextAlign("center").run()}
      >
        <AlignCenter className="size-3.5" />
      </ToolbarButton>
      <ToolbarButton
        title="右对齐"
        isActive={editor.isActive({ textAlign: "right" })}
        onClick={() => editor.chain().focus().setTextAlign("right").run()}
      >
        <AlignRight className="size-3.5" />
      </ToolbarButton>
      <ToolbarButton
        title="两端对齐"
        isActive={editor.isActive({ textAlign: "justify" })}
        onClick={() => editor.chain().focus().setTextAlign("justify").run()}
      >
        <AlignJustify className="size-3.5" />
      </ToolbarButton>
      <span className="mx-1 h-4 w-px bg-border/60" />
      <ToolbarButton
        title="无序列表"
        isActive={editor.isActive("bulletList")}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      >
        <List className="size-3.5" />
      </ToolbarButton>
      <ToolbarButton
        title="有序列表"
        isActive={editor.isActive("orderedList")}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      >
        <ListOrdered className="size-3.5" />
      </ToolbarButton>
      <span className="mx-1 h-4 w-px bg-border/60" />
      <ToolbarButton
        title="链接"
        isActive={editor.isActive("link")}
        onClick={setLink}
      >
        <LinkIcon className="size-3.5" />
      </ToolbarButton>
      <ToolbarButton
        title="清除格式"
        onClick={() => editor.chain().focus().clearNodes().unsetAllMarks().run()}
      >
        <RemoveFormatting className="size-3.5" />
      </ToolbarButton>
    </div>
  );
}

export function RichTextEditor({
  content,
  onChange,
  placeholder = "写点什么…",
  className,
  resumeId,
  sectionId,
  itemId,
}: RichTextEditorProps) {
  // Keep the latest onChange without re-creating the editor.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange; // refs 只在渲染外写入（react-hooks/refs）
  });

  const allReviewSuggestions = useReviewSuggestions((state) => state.suggestions);
  const reviewSuggestions = useMemo<ReviewSuggestion[]>(() => {
    if (!resumeId || !sectionId || !itemId) return [];
    return itemReviewSuggestions(
      allReviewSuggestions,
      resumeId,
      sectionId,
      itemId
    );
  }, [allReviewSuggestions, itemId, resumeId, sectionId]);
  const reviewSuggestionsRef = useRef<readonly ReviewSuggestion[]>([]);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      // v3 的 StarterKit 已内置 link/underline，这里关掉内置 link，用自定义配置
      StarterKit.configure({ heading: false, blockquote: false, codeBlock: false, horizontalRule: false, link: false }),
      Link.configure({ openOnClick: false, autolink: true }),
      Placeholder.configure({ placeholder }),
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ["paragraph"] }),
    ],
    content,
    editorProps: {
      attributes: {
        class: "tiptap min-h-[3.5rem] px-3 py-2 text-sm focus:outline-none",
      },
      decorations: (state) =>
        createReviewDecorations(state.doc, reviewSuggestionsRef.current),
      // 粘贴富文本自动清洗格式：Tiptap StarterKit 默认只保留语义结构
      transformPastedHTML: (fragment) => fragment,
    },
    onUpdate: ({ editor }) => {
      onChangeRef.current(editor.isEmpty ? "" : editor.getHTML());
    },
  });

  // 外部变化（撤销/重做/切换简历）时同步内容，且仅在真正不同时重置，避免光标跳动
  useEffect(() => {
    if (!editor) return;
    if (editor.getHTML() !== content) {
      editor.commands.setContent(content || "", { emitUpdate: false });
    }
  }, [content, editor]);

  // Decoration 不属于文档。建议列表变化时派发空 transaction 只刷新视图，
  // doc/getHTML/历史均不变，因此不会触发 onChange 或污染导出。
  useEffect(() => {
    reviewSuggestionsRef.current = reviewSuggestions;
    if (!editor || editor.isDestroyed) return;
    editor.view.dispatch(
      editor.state.tr
        .setMeta(REVIEW_DECORATION_META, true)
        .setMeta("addToHistory", false)
    );
  }, [editor, reviewSuggestions]);

  // Q3：注册实例，供全局撤销快捷键判断「焦点在此富文本且实例有历史时让行，
  // 实例无历史时回落 store.undo/redo」（见 EditorShell + tiptapRegistry）
  useEffect(() => {
    if (!editor) return;
    return registerTiptapEditor(editor);
  }, [editor]);

  if (!editor) return null;

  return (
    <div
      className={cn(
        "rounded-md border border-border/70 bg-background transition-colors focus-within:border-primary/50 focus-within:ring-1 focus-within:ring-primary/30",
        className
      )}
    >
      <Toolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  );
}
