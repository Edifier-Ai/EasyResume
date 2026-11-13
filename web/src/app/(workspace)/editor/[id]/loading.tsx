import { Loader2 } from "lucide-react";

/**
 * F8-4：editor/[id] 的即时加载态（Suspense fallback）。
 * 与 page 内的加载 UI 保持一致：居中 Loader2。
 */
export default function Loading() {
  return (
    <div className="flex h-screen flex-col items-center justify-center gap-3">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
      <p className="text-xs text-muted-foreground">正在打开简历…</p>
    </div>
  );
}
