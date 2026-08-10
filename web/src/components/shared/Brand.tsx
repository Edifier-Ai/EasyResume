import Link from "next/link";
import Image from "next/image";
import { BRAND_ICON_SRC } from "@/lib/brand-assets";

/** 品牌区块：左上角「logo + 站名」，任意页面点击即回首页 */
export function Brand() {
  return (
    <Link
      href="/"
      aria-label="Easy Resume 首页"
      className="flex items-center gap-2 rounded-md outline-none transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Image
        src={BRAND_ICON_SRC}
        alt=""
        aria-hidden="true"
        width={32}
        height={32}
        className="size-8 rounded-lg shadow-sm"
      />
      <span className="whitespace-nowrap font-semibold">
        Easy Resume<span className="hidden sm:inline"> · AI简历大师</span>
      </span>
    </Link>
  );
}
