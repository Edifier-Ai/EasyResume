import { noindexPage } from "@/lib/seo";

/**
 * /editor/[id] 为 client page（读取本地 IndexedDB），无法导出 metadata。
 * 用一个极薄的 server layout 承载 noindex——个人编辑页不进入搜索索引
 * （P0 §索引边界）。
 */
export const metadata = noindexPage("编辑简历");

export default function EditorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
