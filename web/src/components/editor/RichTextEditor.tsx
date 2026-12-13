"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useEditor, useEditorState, EditorContent, type Editor } from "@tiptap/react";
import { isHistoryTransaction } from "@tiptap/pm/history";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { sanitizeRichTextHtml } from "@/lib/sanitizeRichText";
import { cn } from "@/lib/utils";

interface RichTextEditorProps {
  content: string;
  onChange: (html: string) => void;
  /** Tiptap 内置 Undo/Redo 触发时调用，同步内容到 store 而不写入重复历史或清空重做栈 */
  onHistorySync?: (html: string) => void;
  placeholder?: string;
  className?: string;
  /** 三个定位字段齐全时，原文证据会以非持久化 Decoration 高亮。 */
  resumeId?: string;
  sectionId?: string;
  itemId?: string;
}

/** 文字/背景色板（15 色） */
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
      aria-label={title}
      aria-pressed={isActive}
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
          aria-label="文字颜色"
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
          aria-label="背景颜色"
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

function LinkPicker({ editor, active }: { editor: Editor; active: boolean }) {
  const [open, setOpen] = useState(false);
  const [href, setHref] = useState("https://");

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      const prev = editor.getAttributes("link").href as string | undefined;
      setHref(prev ?? "https://");
    }
  };

  const apply = () => {
    const trimmed = href.trim();
    if (!trimmed || trimmed === "https://") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    } else {
      const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
      editor.chain().focus().extendMarkRange("link").setLink({ href: normalized }).run();
    }
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          title="插入或编辑链接"
          aria-label="插入或编辑链接"
          aria-pressed={active}
          onMouseDown={(e) => e.preventDefault()}
          className={cn(
            "inline-flex size-6 items-center justify-center rounded transition-colors",
            active
              ? "bg-primary/15 text-primary"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <LinkIcon className="size-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 space-y-2 p-2.5">
        <p className="text-xs font-medium">链接地址</p>
        <Input
          value={href}
          onChange={(e) => setHref(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              apply();
            }
          }}
          placeholder="https://example.com"
          className="h-8 text-xs"
          spellCheck={false}
        />
        <div className="flex items-center justify-end gap-1.5">
          {active && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs text-muted-foreground"
              onClick={() => {
                editor.chain().focus().extendMarkRange("link").unsetLink().run();
                setOpen(false);
              }}
            >
              移除
            </Button>
          )}
          <Button type="button" size="sm" className="h-7 px-2.5 text-xs" onClick={apply}>
            应用
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  // 通过 useEditorState 订阅选区与 mark 状态，光标移动即时同步高亮
  const active = useEditorState({
    editor,
    selector: (ctx) => ({
      bold: ctx.editor.isActive("bold"),
      italic: ctx.editor.isActive("italic"),
      underline: ctx.editor.isActive("underline"),
      textStyle: ctx.editor.isActive("textStyle"),
      highlight: ctx.editor.isActive("highlight"),
      alignLeft: ctx.editor.isActive({ textAlign: "left" }),
      alignCenter: ctx.editor.isActive({ textAlign: "center" }),
      alignRight: ctx.editor.isActive({ textAlign: "right" }),
      alignJustify: ctx.editor.isActive({ textAlign: "justify" }),
      bulletList: ctx.editor.isActive("bulletList"),
      orderedList: ctx.editor.isActive("orderedList"),
      link: ctx.editor.isActive("link"),
    }),
  });

  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b border-border/60 px-1 py-1">
      <ToolbarButton
        title="加粗"
        isActive={active.bold}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        <Bold className="size-3.5" />
      </ToolbarButton>
      <ToolbarButton
        title="斜体"
        isActive={active.italic}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        <Italic className="size-3.5" />
      </ToolbarButton>
      <ToolbarButton
        title="下划线"
        isActive={active.underline}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      >
        <Underline className="size-3.5" />
      </ToolbarButton>
      <ColorPicker
        active={active.textStyle}
        onPick={(c) => editor.chain().focus().setColor(c).run()}
        onClear={() => editor.chain().focus().unsetColor().run()}
      />
      <HighlightPicker
        active={active.highlight}
        onPick={(c) => editor.chain().focus().toggleHighlight({ color: c }).run()}
        onClear={() => editor.chain().focus().unsetHighlight().run()}
      />
      <span className="mx-1 h-4 w-px bg-border/60" />
      <ToolbarButton
        title="左对齐"
        isActive={active.alignLeft}
        onClick={() => editor.chain().focus().setTextAlign("left").run()}
      >
        <AlignLeft className="size-3.5" />
      </ToolbarButton>
      <ToolbarButton
        title="居中对齐"
        isActive={active.alignCenter}
        onClick={() => editor.chain().focus().setTextAlign("center").run()}
      >
        <AlignCenter className="size-3.5" />
      </ToolbarButton>
      <ToolbarButton
        title="右对齐"
        isActive={active.alignRight}
        onClick={() => editor.chain().focus().setTextAlign("right").run()}
      >
        <AlignRight className="size-3.5" />
      </ToolbarButton>
      <ToolbarButton
        title="两端对齐"
        isActive={active.alignJustify}
        onClick={() => editor.chain().focus().setTextAlign("justify").run()}
      >
        <AlignJustify className="size-3.5" />
      </ToolbarButton>
      <span className="mx-1 h-4 w-px bg-border/60" />
      <ToolbarButton
        title="无序列表"
        isActive={active.bulletList}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      >
        <List className="size-3.5" />
      </ToolbarButton>
      <ToolbarButton
        title="有序列表"
        isActive={active.orderedList}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      >
        <ListOrdered className="size-3.5" />
      </ToolbarButton>
      <span className="mx-1 h-4 w-px bg-border/60" />
      <LinkPicker editor={editor} active={active.link} />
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
  onHistorySync,
  placeholder = "请输入内容…",
  className,
  resumeId,
  sectionId,
  itemId,
}: RichTextEditorProps) {
  const onChangeRef = useRef(onChange);
  const onHistorySyncRef = useRef(onHistorySync);
  useEffect(() => {
    onChangeRef.current = onChange;
    onHistorySyncRef.current = onHistorySync;
  });

  const allReviewSuggestions = useReviewSuggestions((state) => state.suggestions);
  const focusSuggestion = useReviewSuggestions((state) => state.focusSuggestion);
  const reviewSuggestions = useMemo<ReviewSuggestion[]>(() => {
    if (!resumeId || !sectionId || !itemId) return [];
    return itemReviewSuggestions(allReviewSuggestions, resumeId, sectionId, itemId);
  }, [allReviewSuggestions, itemId, resumeId, sectionId]);
  const reviewSuggestionsRef = useRef<readonly ReviewSuggestion[]>([]);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: false,
        blockquote: false,
        codeBlock: false,
        horizontalRule: false,
        link: false,
      }),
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
      // 粘贴外部富文本时先过白名单清洗，剥离外部字号/背景/脚本等脏样式
      transformPastedHTML: (fragment) => sanitizeRichTextHtml(fragment),
    },
    onUpdate: ({ editor, transaction }) => {
      const html = editor.isEmpty ? "" : editor.getHTML();
      // Tiptap 自身的 Undo/Redo 不反向写回 Zustand 历史，防止清空全局重做栈
      if (isHistoryTransaction(transaction) && onHistorySyncRef.current) {
        onHistorySyncRef.current(html);
        return;
      }
      onChangeRef.current(html);
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (editor.getHTML() !== content) {
      editor.commands.setContent(content || "", { emitUpdate: false });
    }
  }, [content, editor]);

  useEffect(() => {
    reviewSuggestionsRef.current = reviewSuggestions;
    if (!editor || editor.isDestroyed) return;
    editor.view.dispatch(
      editor.state.tr
        .setMeta(REVIEW_DECORATION_META, true)
        .setMeta("addToHistory", false)
    );
  }, [editor, reviewSuggestions]);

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
      onClick={(e) => {
        const target = e.target instanceof Element ? e.target : null;
        const badge = target?.closest("[data-review-suggestion-id]");
        const id = badge?.getAttribute("data-review-suggestion-id");
        if (id) focusSuggestion(id);
      }}
    >
      <Toolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  );
}
