import Link from "next/link";
import { FileText } from "lucide-react";

/** 品牌区块：左上角「logo + 站名」，任意页面点击即回首页 */
export function Brand() {
  return (
    <Link
      href="/"
      aria-label="Easy Resume 首页"
      className="flex items-center gap-2 rounded-md outline-none transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <FileText className="size-4" />
      </span>
      <span className="font-semibold">Easy Resume · AI简历大师</span>
    </Link>
  );
}
