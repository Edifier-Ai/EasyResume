import Link from "next/link";
import Image from "next/image";
import { BRAND_ICON_WEBP_SRC } from "@/lib/brand-assets";
import { SITE_NAME, SITE_NAME_ZH } from "@/lib/site";

/** 品牌区块：左上角「logo + 站名」，任意页面点击即回首页 */
export function Brand() {
  return (
    <Link
      href="/"
      prefetch={false}
      aria-label={`${SITE_NAME} 首页`}
      className="flex items-center gap-2 rounded-md outline-none transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Image
        src={BRAND_ICON_WEBP_SRC}
        alt=""
        aria-hidden="true"
        width={32}
        height={32}
        className="size-8 rounded-lg shadow-sm"
      />
      <span className="whitespace-nowrap font-semibold">
        {SITE_NAME}
        <span className="hidden sm:inline"> · {SITE_NAME_ZH}</span>
      </span>
    </Link>
  );
}
