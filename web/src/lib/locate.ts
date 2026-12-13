import { pinPreviewTarget } from "./previewFocus";
import { useEditor } from "./store";

/**
 * 体检问题 / 招聘视角建议 / 预览点击 → 定位到编辑器对应分区或条目。
 *
 * - 只匹配编辑器内可见节点（过滤 display:none 与预览画布 .resume-page 内的同名属性），
 *   彻底避免桌面端命中隐藏节点导致定位静默失败。
 * - 提供统一入口 locateResumeTarget：同步切移动端 edit 页签 + 选中并展开目标模块 + 滚动高亮。
 */

const HIGHLIGHT_MS = 3500;
const ITEM_FLASH_MS = 1600;
const RING_CLASSES = ["ring-2", "ring-primary", "ring-offset-2"];
/** 条目背景闪烁用 primary 稀释色（编辑器卡片底色之上可见，暗黑模式同样成立） */
const ITEM_FLASH_BG = "color-mix(in srgb, var(--primary) 14%, transparent)";

function isVisibleEditorNode(el: HTMLElement): boolean {
  if (el.closest(".resume-page")) return false;
  return el.getClientRects().length > 0 && el.offsetParent !== null;
}

function findVisibleBySelector(selector: string): HTMLElement | null {
  const editPanel = document.querySelector<HTMLElement>("[data-edit-panel]");
  if (editPanel) {
    const inside = editPanel.querySelectorAll<HTMLElement>(selector);
    for (const el of inside) {
      if (isVisibleEditorNode(el)) return el;
    }
  }
  const all = document.querySelectorAll<HTMLElement>(selector);
  for (const el of all) {
    if (isVisibleEditorNode(el)) return el;
  }
  return null;
}

function findTarget(
  sectionId?: string,
  itemId?: string,
  basicField?: string
): HTMLElement | null {
  if (basicField) {
    const basicEl = findVisibleBySelector(`[data-basic-field="${CSS.escape(basicField)}"]`);
    if (basicEl) return basicEl;
  }
  if (itemId) {
    const item = findVisibleBySelector(`[data-item-id="${CSS.escape(itemId)}"]`);
    if (item) return item;
  }
  if (sectionId) {
    return findVisibleBySelector(`[data-section-id="${CSS.escape(sectionId)}"]`);
  }
  return null;
}

function focusEditableInside(el: HTMLElement): void {
  const textControl = el.querySelector<HTMLElement>(
    'input:not([type="file"]):not([type="hidden"]):not(:disabled), textarea:not(:disabled)'
  );
  if (textControl) {
    textControl.focus({ preventScroll: true });
    return;
  }
  const widgetControl = el.querySelector<HTMLElement>(
    '[role="combobox"]:not(:disabled), [role="switch"]:not(:disabled)'
  );
  if (widgetControl) {
    widgetControl.focus({ preventScroll: true });
    return;
  }
  const buttonControl = el.querySelector<HTMLElement>("button:not(:disabled)");
  buttonControl?.focus({ preventScroll: true });
}

function highlight(el: HTMLElement, isItem: boolean): void {
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.add(...RING_CLASSES);

  if (isItem) {
    const prevBg = el.style.backgroundColor;
    const prevTransition = el.style.transition;
    el.style.transition = "background-color 250ms ease";
    el.style.backgroundColor = ITEM_FLASH_BG;
    window.setTimeout(() => {
      el.style.backgroundColor = prevBg;
    }, ITEM_FLASH_MS);
    window.setTimeout(() => {
      el.style.transition = prevTransition;
    }, ITEM_FLASH_MS + 300);
  }

  window.setTimeout(() => {
    el.classList.remove(...RING_CLASSES);
  }, HIGHLIGHT_MS);
}

/**
 * 定位并高亮编辑器中的分区或条目。
 */
export function locateSection(
  sectionId?: string,
  itemId?: string,
  basicField?: string
): void {
  if ((!sectionId && !itemId && !basicField) || typeof document === "undefined") return;

  let tries = 0;
  const attempt = () => {
    const el = findTarget(sectionId, itemId, basicField);
    if (el) {
      highlight(el, Boolean(itemId || basicField));
      if (basicField) focusEditableInside(el);
      return;
    }
    if (++tries < 12) window.setTimeout(attempt, 50);
  };
  attempt();
}

/**
 * 统一定位入口（供体检面板、预览点击、首筛建议共用）：
 * 1) 切移动端到 edit 页签
 * 2) 选中并展开目标模块（不误折叠）
 * 3) 等待 DOM 渲染后滚动并高亮可见编辑节点
 */
export function locateResumeTarget(
  sectionId?: string,
  itemId?: string,
  basicField?: string
): void {
  const st = useEditor.getState();
  if (st.mobileView !== "edit") st.setMobileView("edit");

  let resolvedSectionId = sectionId ?? (basicField ? "basics" : undefined);
  if (!resolvedSectionId && itemId && st.resume) {
    const owner = st.resume.sections.find((s) => s.items.some((i) => i.id === itemId));
    if (owner) resolvedSectionId = owner.id;
  }
  if (resolvedSectionId) {
    st.selectModuleForEdit(resolvedSectionId);
  }
  pinPreviewTarget({
    sectionId: resolvedSectionId,
    itemId,
    basicField,
  });

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      locateSection(resolvedSectionId, itemId, basicField);
    });
  });
}
