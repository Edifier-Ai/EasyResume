import type { FontFamilyId, LayoutSettings } from "./types";

/** A4 @ 96dpi 像素尺寸（Web 预览与自动一页纸共用） */
export const A4_WIDTH_PX = 794;
export const A4_HEIGHT_PX = 1123;

/** Web 预览 / PDF 共用的排版映射，保证两套渲染一致 */

/** 分区间距（px，用户直控，对齐 Magic Resume 模块间距） */
export function sectionGap(l: LayoutSettings): number {
  return l.sectionSpacing;
}

/** 条目/段落间距（px，用户直控，对齐 Magic Resume 段落间距） */
export function itemGap(l: LayoutSettings): number {
  return l.paragraphSpacing;
}

/** 字体族 CSS 栈（Web）。PDF 侧用 @react-pdf 注册的 family 名。 */
export function webFontStack(family: FontFamilyId): string {
  if (family === "serif") {
    return `'Noto Serif SC','Source Han Serif SC','Songti SC',SimSun,serif`;
  }
  return `'Noto Sans SC','PingFang SC','Hiragino Sans GB','Microsoft YaHei',system-ui,sans-serif`;
}

// 缩略图与落地页示意图使用系统字体栈，避免首屏触发数 MB 中文字体下载。
export function systemFontStack(family: FontFamilyId): string {
  if (family === "serif") {
    return `'Songti SC','STSong','SimSun','Noto Serif CJK SC',serif`;
  }
  return `'PingFang SC','Hiragino Sans GB','Microsoft YaHei',system-ui,sans-serif`;
}

/** PDF 注册的字体 family 名 */
export function pdfFontFamily(family: FontFamilyId): string {
  return family === "serif" ? "NotoSerifSC" : "NotoSansSC";
}

export const FONT_OPTIONS: { id: FontFamilyId; label: string }[] = [
  { id: "sans", label: "黑体（现代）" },
  { id: "serif", label: "宋体（典雅）" },
];
