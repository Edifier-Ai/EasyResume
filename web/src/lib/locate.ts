/**
 * 体检问题 / Agent 建议 / 预览点击 → 定位到编辑器对应分区或条目
 * （E2.2 / E3.5 / I2 / I3 一键定位）。
 *
 * - 通过 data-section-id / data-item-id 查找并滚动；传入 itemId 时优先定位条目。
 * - 高亮计时从滚动发起时开始，持续约 3.5s（I2：原 1.4s 太短，且曾在遮罩背后消耗）。
 * - 条目级定位额外做 1.6s 背景闪烁（I2-4 高亮片段第一步：先标出条目容器，
 *   后续可升级为 Tiptap decoration 精确到词）。
 * - 目标节点暂不可见（如移动端页签刚切换、弹窗刚关闭，DOM 尚在重排）时
 *   短暂轮询重试，避免 scrollIntoView 落在 display:none 节点上零反馈。
 *
 * 旧签名 locateSection(sectionId) 完全兼容（itemId 为可选第二参）。
 */

const HIGHLIGHT_MS = 3500;
const ITEM_FLASH_MS = 1600;
const RING_CLASSES = ["ring-2", "ring-primary", "ring-offset-2"];
/** 条目背景闪烁用 primary 稀释色（编辑器卡片底色之上可见，暗黑模式同样成立） */
const ITEM_FLASH_BG = "color-mix(in srgb, var(--primary) 14%, transparent)";

function findTarget(sectionId?: string, itemId?: string): HTMLElement | null {
  if (itemId) {
    const item = document.querySelector<HTMLElement>(
      `[data-item-id="${CSS.escape(itemId)}"]`
    );
    if (item) return item;
  }
  if (sectionId) {
    return document.querySelector<HTMLElement>(
      `[data-section-id="${CSS.escape(sectionId)}"]`
    );
  }
  return null;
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

  // 计时从滚动发起此刻开始（不等待 smooth 滚动结束）
  window.setTimeout(() => {
    el.classList.remove(...RING_CLASSES);
  }, HIGHLIGHT_MS);
}

/**
 * 定位到编辑器中的分区（或条目）。
 * @param sectionId 目标分区 id（data-section-id）
 * @param itemId 可选目标条目 id（data-item-id，优先滚动到条目）
 */
export function locateSection(sectionId?: string, itemId?: string): void {
  if ((!sectionId && !itemId) || typeof document === "undefined") return;

  let tries = 0;
  const attempt = () => {
    const el = findTarget(sectionId, itemId);
    // getClientRects 为空的节点（display:none / 未渲染完成）滚动无反馈，重试
    if (el && el.getClientRects().length > 0) {
      highlight(el, Boolean(itemId));
      return;
    }
    if (++tries < 8) window.setTimeout(attempt, 50);
  };
  attempt();
}
