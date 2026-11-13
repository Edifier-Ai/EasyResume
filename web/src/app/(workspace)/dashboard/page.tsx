import { HomeClient } from "@/components/home/HomeClient";
import { noindexPage } from "@/lib/seo";

// 私密页（我的简历列表）：个人数据页，不进入搜索索引（P0 §索引边界）
export const metadata = noindexPage("我的简历");

export default function DashboardPage() {
  return <HomeClient />;
}
