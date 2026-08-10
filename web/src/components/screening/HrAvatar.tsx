import Image from "next/image";
import type { CSSProperties } from "react";
import { hrAvatarSrc } from "@/lib/brand-assets";
import { cn } from "@/lib/utils";

/**
 * 5 位 HR 人格统一使用 ImageGen 生成的原创头像。
 * 图片只承担人格识别，真实名称仍由相邻文本提供，因此使用空 alt 避免重复朗读。
 */
export function HrAvatar({
  agentId,
  size = 40,
  className,
  style,
}: {
  agentId: string;
  size?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <Image
      src={hrAvatarSrc(agentId)}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      className={cn(
        "rounded-full object-cover ring-1 ring-white/15 shadow-sm",
        className
      )}
      style={{ width: size, height: size, ...style }}
    />
  );
}
