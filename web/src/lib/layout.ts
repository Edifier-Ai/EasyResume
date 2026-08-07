import type { FontFamilyId, LayoutSettings, SpacingId } from "./types";

/** Web 预览 / PDF 共用的排版映射，保证两套渲染一致 */

/** 分区间距 = fontSize × 倍数 */
export const SECTION_GAP: Record<SpacingId, number> = {
  compact: 2.0,
  normal: 2.8,
  loose: 3.6,
};

/** 条目间距 = fontSize × 倍数 */
export const ITEM_GAP: Record<SpacingId, number> = {
  compact: 1.0,
  normal: 1.5,
  loose: 2.0,
};

export function sectionGap(l: LayoutSettings): number {
  return Math.round(l.fontSize * SECTION_GAP[l.spacing]);
}
export function itemGap(l: LayoutSettings): number {
  return Math.round(l.fontSize * ITEM_GAP[l.spacing]);
}

/** 字体族 CSS 栈（Web）。PDF 侧用 @react-pdf 注册的 family 名。 */
export function webFontStack(family: FontFamilyId): string {
  if (family === "serif") {
    return `'Noto Serif SC','Source Han Serif SC','Songti SC',SimSun,serif`;
  }
  return `'Noto Sans SC','PingFang SC','Hiragino Sans GB','Microsoft YaHei',system-ui,sans-serif`;
}

/** PDF 注册的字体 family 名 */
export function pdfFontFamily(family: FontFamilyId): string {
  return family === "serif" ? "NotoSerifSC" : "NotoSansSC";
}

export const FONT_OPTIONS: { id: FontFamilyId; label: string }[] = [
  { id: "sans", label: "黑体（现代）" },
  { id: "serif", label: "宋体（典雅）" },
];

export const SPACING_OPTIONS: { id: SpacingId; label: string }[] = [
  { id: "compact", label: "紧凑" },
  { id: "normal", label: "标准" },
  { id: "loose", label: "宽松" },
];
