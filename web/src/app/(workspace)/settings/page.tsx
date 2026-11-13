import { SettingsClient } from "@/components/settings/SettingsClient";
import { noindexPage } from "@/lib/seo";

// 私密页（设置 / BYOK）：个人配置页，不进入搜索索引（P0 §索引边界）
export const metadata = noindexPage("设置");

export default function SettingsPage() {
  return <SettingsClient />;
}
