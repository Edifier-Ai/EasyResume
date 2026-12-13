export const BRAND_ICON_SRC = "/brand/easy-resume-icon.png";
export const BRAND_ICON_WEBP_SRC = "/brand/easy-resume-icon-96.webp";

export const HR_AVATAR_IDS = [
  "universe-factory",
  "penguin-factory",
  "orange-factory",
  "foreign-capital",
  "system-factory",
] as const;

export type HrAvatarId = (typeof HR_AVATAR_IDS)[number];

/** 仅供旧版 Canvas 徽章回退路径使用；产品界面默认加载 ImageGen 头像。 */
export const HR_BADGE_SPECS: Record<
  string,
  { accent: string; bg: string; hi: string; glyph: string }
> = {
  "universe-factory": { accent: "#6d7cff", bg: "#171a3a", hi: "#a5b4ff", glyph: "宇" },
  "penguin-factory": { accent: "#38bdf8", bg: "#0b2a3d", hi: "#a5e3ff", glyph: "企" },
  "orange-factory": { accent: "#fbbf24", bg: "#3d250b", hi: "#ffe1a1", glyph: "福" },
  "foreign-capital": { accent: "#4ade9d", bg: "#0f2c22", hi: "#f0b8c4", glyph: "外" },
  "system-factory": { accent: "#e2b04a", bg: "#16213d", hi: "#f3d9a4", glyph: "体" },
};

const HR_AVATAR_WEBP: Record<HrAvatarId, string> = {
  "universe-factory": "/brand/hr/universe-factory.webp",
  "penguin-factory": "/brand/hr/penguin-factory.webp",
  "orange-factory": "/brand/hr/orange-factory.webp",
  "foreign-capital": "/brand/hr/foreign-capital.webp",
  "system-factory": "/brand/hr/system-factory.webp",
};

const HR_AVATAR_PNG: Record<HrAvatarId, string> = {
  "universe-factory": "/brand/hr/universe-factory.png",
  "penguin-factory": "/brand/hr/penguin-factory.png",
  "orange-factory": "/brand/hr/orange-factory.png",
  "foreign-capital": "/brand/hr/foreign-capital.png",
  "system-factory": "/brand/hr/system-factory.png",
};

function isHrAvatarId(agentId: string): agentId is HrAvatarId {
  return HR_AVATAR_IDS.includes(agentId as HrAvatarId);
}

export function hrAvatarSrc(agentId: string): string {
  return isHrAvatarId(agentId) ? HR_AVATAR_WEBP[agentId] : BRAND_ICON_SRC;
}

/** PNG 版本用于 Canvas / ImageResponse，避免不同渲染器的 WebP 支持差异。 */
export function hrAvatarPngSrc(agentId: string): string {
  return isHrAvatarId(agentId) ? HR_AVATAR_PNG[agentId] : BRAND_ICON_SRC;
}

/** 浏览器端 Canvas 生成器共用的同源静态图片加载器。 */
export function loadBrowserImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new window.Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`加载品牌图片失败：${src}`));
    image.src = src;
  });
}
