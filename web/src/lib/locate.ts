/**
 * 体检问题 / Agent 建议 → 定位到编辑器对应分区（E2.2 / E3.5 一键定位）。
 * 通过 data-section-id 查找并滚动，短暂高亮提示。
 */
export function locateSection(sectionId?: string): void {
  if (!sectionId || typeof document === "undefined") return;
  const el = document.querySelector<HTMLElement>(
    `[data-section-id="${sectionId}"]`
  );
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.add("ring-2", "ring-primary", "ring-offset-2");
  setTimeout(() => {
    el.classList.remove("ring-2", "ring-primary", "ring-offset-2");
  }, 1400);
}
