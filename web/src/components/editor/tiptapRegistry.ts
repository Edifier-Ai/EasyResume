import type { Editor } from "@tiptap/react";

/**
 * Tiptap 实例注册表（Q3 收尾修复）。
 *
 * 全局撤销/重做快捷键（EditorShell）需要区分「焦点在富文本内且 Tiptap
 * 自己有可撤销历史」与「Tiptap 实例历史为空（如本次会话尚未输入过）」：
 * 前者让行 Tiptap 内置 History，后者回落 store.undo/redo。
 * 快捷键监听拿不到组件作用域里的 editor 实例，故由各 RichTextEditor
 * 挂载时在此注册，卸载时移除。
 */

const editors = new Set<Editor>();

/** 注册一个 Tiptap 实例，返回注销函数（供 useEffect cleanup） */
export function registerTiptapEditor(editor: Editor): () => void {
  editors.add(editor);
  return () => {
    editors.delete(editor);
  };
}

/** 按 contenteditable DOM 找到对应的 Tiptap 实例（editor.view.dom 即该可编辑元素） */
export function findTiptapEditor(el: Element): Editor | undefined {
  for (const editor of editors) {
    if (editor.isDestroyed) continue;
    const dom = editor.view?.dom;
    if (dom && (dom === el || dom.contains(el) || el.contains(dom))) {
      return editor;
    }
  }
  return undefined;
}
