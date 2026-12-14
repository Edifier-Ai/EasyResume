/**
 * 证件照与证书图处理：
 * 1) 读取图片文件或外链 → 铺白底防透明变黑 → Canvas 等比压缩 → JPEG dataURL。
 * 2) 纯前端 Canvas 证件照裁剪（一寸 295×413、二寸 413×579、1:1 正方形）与背景换色
 *    （原图 / 白底 / 蓝底 / 红底 / 浅灰，基于边缘泛洪背景抠图 + 边界羽化平滑）。
 * 3) PDF 安全图片来源与 dataURL 零 fetch 二进制解码（彻底规避 react-pdf 对 data: 的 fetch）。
 */

export const PHOTO_MAX_DIM = 480;
/** 证书/作品图保留更高分辨率，避免导出 PDF 或放大查看发糊 */
export const CERT_MAX_DIM = 1200;

export type IdPhotoSizeId = "one-inch" | "two-inch" | "square";

export interface IdPhotoSizeSpec {
  id: IdPhotoSizeId;
  label: string;
  width: number;
  height: number;
}

export const ID_PHOTO_SIZES: Record<IdPhotoSizeId, IdPhotoSizeSpec> = {
  "one-inch": { id: "one-inch", label: "一寸（295×413）", width: 295, height: 413 },
  "two-inch": { id: "two-inch", label: "二寸（413×579）", width: 413, height: 579 },
  square: { id: "square", label: "1:1 正方形", width: 400, height: 400 },
};

export type IdPhotoBackgroundId = "original" | "white" | "blue" | "red" | "light-gray";

export interface IdPhotoBackgroundSpec {
  id: IdPhotoBackgroundId;
  label: string;
  hex: string | null;
}

export const ID_PHOTO_BACKGROUNDS: Record<IdPhotoBackgroundId, IdPhotoBackgroundSpec> = {
  original: { id: "original", label: "原图", hex: null },
  white: { id: "white", label: "白底", hex: "#FFFFFF" },
  blue: { id: "blue", label: "蓝底", hex: "#438EDB" },
  red: { id: "red", label: "红底", hex: "#D93025" },
  "light-gray": { id: "light-gray", label: "浅灰", hex: "#F1F5F9" },
};

export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export interface IdPhotoCropOptions {
  /** 放大倍率（>= 1，默认 1） */
  zoom?: number;
  /** 水平偏移比例（-1 到 1，默认 0 居中） */
  offsetX?: number;
  /** 垂直偏移比例（-1 到 1，默认 0 居中） */
  offsetY?: number;
}

export interface BackgroundRecolorOptions {
  /** 边缘泛洪背景色容差（0–255 感知欧氏距离，默认 44） */
  tolerance?: number;
  /** 邻域像素渐变容差（用于适应背景轻微光照渐变，默认 26） */
  neighborTolerance?: number;
  /** 边界羽化平滑半径（像素，默认 1） */
  featherRadius?: number;
}

export interface ProcessIdPhotoOptions extends IdPhotoCropOptions, BackgroundRecolorOptions {
  size: IdPhotoSizeId;
  background: IdPhotoBackgroundId;
  quality?: number;
  /** Optional custom pixel dimensions for international standards (e.g. US 2x2in 600x600, EU 35x45mm 413x531) */
  customDimensions?: { width: number; height: number };
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace(/^#/, "");
  const normalized =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => `${c}${c}`)
          .join("")
      : clean;
  if (!/^[0-9a-f]{6}$/i.test(normalized)) {
    throw new Error(`无效的背景颜色值：${hex}`);
  }
  const n = Number.parseInt(normalized, 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

/** 感知加权 RGB 颜色距离（0–255 量纲，更贴合人眼与肤色/发丝边界） */
export function perceptualRgbDistance(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(0.3 * dr * dr + 0.59 * dg * dg + 0.11 * db * db);
}

/**
 * 计算按目标比例 cover 裁切后的源图矩形（纯函数，可在无 DOM 环境单测）。
 */
export function computeIdPhotoCropRect(
  srcWidth: number,
  srcHeight: number,
  targetWidth: number,
  targetHeight: number,
  options?: IdPhotoCropOptions
): CropRect {
  const safeSrcW = Math.max(1, srcWidth);
  const safeSrcH = Math.max(1, srcHeight);
  const targetRatio = Math.max(0.01, targetWidth / Math.max(1, targetHeight));
  const srcRatio = safeSrcW / safeSrcH;

  let baseW = safeSrcW;
  let baseH = safeSrcH;
  if (srcRatio > targetRatio) {
    baseW = safeSrcH * targetRatio;
  } else {
    baseH = safeSrcW / targetRatio;
  }

  const zoom = Math.max(1, Math.min(4, options?.zoom ?? 1));
  const sw = Math.max(1, baseW / zoom);
  const sh = Math.max(1, baseH / zoom);

  const offsetX = Math.max(-1, Math.min(1, options?.offsetX ?? 0));
  const offsetY = Math.max(-1, Math.min(1, options?.offsetY ?? 0));
  const maxShiftX = (safeSrcW - sw) / 2;
  const maxShiftY = (safeSrcH - sh) / 2;

  const sx = Math.max(0, Math.min(safeSrcW - sw, maxShiftX + offsetX * maxShiftX));
  const sy = Math.max(0, Math.min(safeSrcH - sh, maxShiftY + offsetY * maxShiftY));

  return {
    sx: Math.round(sx),
    sy: Math.round(sy),
    sw: Math.max(1, Math.round(sw)),
    sh: Math.max(1, Math.round(sh)),
  };
}

/**
 * 估算证件照背景主色：采样顶边与左右上 60% 边缘（避开底部肩膀/衣领区域），
 * 取各通道中位数，抗孤立噪点与发梢干扰。
 */
export function estimateBorderBackgroundColor(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): [number, number, number] {
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];

  const samplePixel = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    if (rgba[idx + 3] < 200) return;
    rs.push(rgba[idx]);
    gs.push(rgba[idx + 1]);
    bs.push(rgba[idx + 2]);
  };

  for (let x = 0; x < width; x += 1) {
    samplePixel(x, 0);
    if (height > 2) samplePixel(x, 1);
  }
  const sideMaxY = Math.max(1, Math.floor(height * 0.6));
  for (let y = 1; y < sideMaxY; y += 1) {
    samplePixel(0, y);
    if (width > 1) samplePixel(width - 1, y);
  }

  if (rs.length === 0) return [255, 255, 255];
  const median = (arr: number[]) => {
    arr.sort((a, b) => a - b);
    return arr[Math.floor(arr.length / 2)];
  };
  return [median(rs), median(gs), median(bs)];
}

/**
 * 纯函数 RGBA 背景换色：
 * 1) 采样上边及左右上边缘估算背景基准色；
 * 2) 从边缘背景种子执行 4 邻域 BFS 泛洪抠图（结合基准色容差与局部邻域平滑容差，
 *    既适应轻微光照渐变，又避免渗入人脸与衣领内部）；
 * 3) 对前景/背景交界带执行软权重过渡与局部羽化平滑，消除硬锯齿白边；
 * 4) 按权重混合至目标底色并输出不透明 RGBA。
 */
export function recolorPhotoBackgroundRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  targetHex: string | null,
  options?: BackgroundRecolorOptions
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba);
  if (!targetHex || width <= 0 || height <= 0) return out;

  const [tr, tg, tb] = parseHexRgb(targetHex);
  const tolerance = Math.max(5, Math.min(180, options?.tolerance ?? 44));
  const neighborTolerance = Math.max(4, Math.min(120, options?.neighborTolerance ?? 26));
  const featherRadius = Math.max(0, Math.min(3, Math.round(options?.featherRadius ?? 1)));
  const featherBand = Math.max(10, Math.round(tolerance * 0.45));

  const [bgR, bgG, bgB] = estimateBorderBackgroundColor(rgba, width, height);
  const total = width * height;
  const visited = new Uint8Array(total);
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const trySeed = (x: number, y: number) => {
    const pos = y * width + x;
    if (visited[pos]) return;
    const idx = pos * 4;
    const alpha = rgba[idx + 3];
    const dist = perceptualRgbDistance(rgba[idx], rgba[idx + 1], rgba[idx + 2], bgR, bgG, bgB);
    if (alpha < 200 || dist <= tolerance) {
      visited[pos] = 1;
      isBg[pos] = 1;
      queue[tail++] = pos;
    }
  };

  // 从四边种子启动泛洪（底边收紧容差，减少与浅色衣服连通风险）
  for (let x = 0; x < width; x += 1) {
    trySeed(x, 0);
  }
  for (let y = 1; y < height; y += 1) {
    trySeed(0, y);
    if (width > 1) trySeed(width - 1, y);
  }
  for (let x = 1; x < width - 1; x += 1) {
    const pos = (height - 1) * width + x;
    if (visited[pos]) continue;
    const idx = pos * 4;
    if (
      rgba[idx + 3] < 200 ||
      perceptualRgbDistance(rgba[idx], rgba[idx + 1], rgba[idx + 2], bgR, bgG, bgB) <=
        tolerance * 0.75
    ) {
      visited[pos] = 1;
      isBg[pos] = 1;
      queue[tail++] = pos;
    }
  }

  // BFS 4 邻域泛洪
  const maxDriftTol = tolerance * 1.35;
  while (head < tail) {
    const pos = queue[head++];
    const x = pos % width;
    const y = (pos - x) / width;
    const baseIdx = pos * 4;
    const br = rgba[baseIdx];
    const bg = rgba[baseIdx + 1];
    const bb = rgba[baseIdx + 2];

    const neighbors: number[] = [];
    if (x > 0) neighbors.push(pos - 1);
    if (x + 1 < width) neighbors.push(pos + 1);
    if (y > 0) neighbors.push(pos - width);
    if (y + 1 < height) neighbors.push(pos + width);

    for (const nextPos of neighbors) {
      if (visited[nextPos]) continue;
      const nIdx = nextPos * 4;
      const nAlpha = rgba[nIdx + 3];
      const nr = rgba[nIdx];
      const ng = rgba[nIdx + 1];
      const nb = rgba[nIdx + 2];

      const distToSeed = perceptualRgbDistance(nr, ng, nb, bgR, bgG, bgB);
      const distToNeighbor = perceptualRgbDistance(nr, ng, nb, br, bg, bb);

      if (
        nAlpha < 200 ||
        distToSeed <= tolerance ||
        (distToSeed <= maxDriftTol && distToNeighbor <= neighborTolerance)
      ) {
        visited[nextPos] = 1;
        isBg[nextPos] = 1;
        queue[tail++] = nextPos;
      }
    }
  }

  // 生成初始背景权重图（支持透明边缘与色差过渡带）
  const weights = new Float32Array(total);
  const boundary = new Uint8Array(total);
  for (let pos = 0; pos < total; pos += 1) {
    const idx = pos * 4;
    const alphaWeight = 1 - rgba[idx + 3] / 255;
    if (isBg[pos]) {
      weights[pos] = 1;
      continue;
    }
    const x = pos % width;
    const y = (pos - x) / width;
    const touchesBg =
      (x > 0 && isBg[pos - 1] === 1) ||
      (x + 1 < width && isBg[pos + 1] === 1) ||
      (y > 0 && isBg[pos - width] === 1) ||
      (y + 1 < height && isBg[pos + width] === 1);
    if (touchesBg) {
      boundary[pos] = 1;
      const dist = perceptualRgbDistance(rgba[idx], rgba[idx + 1], rgba[idx + 2], bgR, bgG, bgB);
      const soft =
        dist < tolerance + featherBand
          ? Math.max(0, Math.min(1, 1 - (dist - tolerance) / featherBand)) * 0.75
          : 0;
      weights[pos] = Math.max(alphaWeight, soft);
    } else {
      weights[pos] = alphaWeight;
    }
  }

  // 仅对前景/背景交界像素做局部羽化平滑，避免柔化人物主体细节
  const finalWeights = new Float32Array(weights);
  if (featherRadius > 0) {
    for (let pos = 0; pos < total; pos += 1) {
      const x = pos % width;
      const y = (pos - x) / width;
      const isEdgeBg =
        isBg[pos] === 1 &&
        ((x > 0 && isBg[pos - 1] === 0) ||
          (x + 1 < width && isBg[pos + 1] === 0) ||
          (y > 0 && isBg[pos - width] === 0) ||
          (y + 1 < height && isBg[pos + width] === 0));
      if (!boundary[pos] && !isEdgeBg) continue;

      let sum = 0;
      let count = 0;
      for (let dy = -featherRadius; dy <= featherRadius; dy += 1) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -featherRadius; dx <= featherRadius; dx += 1) {
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          const k = dx === 0 && dy === 0 ? 2 : 1;
          sum += weights[ny * width + nx] * k;
          count += k;
        }
      }
      finalWeights[pos] = count > 0 ? sum / count : weights[pos];
    }
  }

  // 合成至目标底色并去透明通道
  for (let pos = 0; pos < total; pos += 1) {
    const idx = pos * 4;
    const w = Math.max(0, Math.min(1, finalWeights[pos]));
    const inv = 1 - w;
    out[idx] = Math.round(rgba[idx] * inv + tr * w);
    out[idx + 1] = Math.round(rgba[idx + 1] * inv + tg * w);
    out[idx + 2] = Math.round(rgba[idx + 2] * inv + tb * w);
    out[idx + 3] = 255;
  }

  return out;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src)) img.crossOrigin = "anonymous";
    img.onerror = () => reject(new Error("图片解析失败"));
    img.onload = () => resolve(img);
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("请选择图片文件"));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("读取文件失败"));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

/**
 * 纯前端 Canvas 证件照裁剪 + 背景换色：
 * 接收本地 File 或图片 dataURL / 同源 URL，输出指定证件照尺寸与底色的 JPEG dataURL。
 */
export async function processIdPhoto(
  source: File | string,
  options: ProcessIdPhotoOptions
): Promise<string> {
  const baseSpec = ID_PHOTO_SIZES[options.size];
  const spec = options.customDimensions
    ? { ...baseSpec, width: options.customDimensions.width, height: options.customDimensions.height }
    : baseSpec;
  const bg = ID_PHOTO_BACKGROUNDS[options.background];
  const srcUrl = typeof source === "string" ? source : await readFileAsDataUrl(source);
  const img = await loadImageElement(srcUrl);

  const crop = computeIdPhotoCropRect(
    img.naturalWidth || img.width || spec.width,
    img.naturalHeight || img.height || spec.height,
    spec.width,
    spec.height,
    options
  );

  const canvas = document.createElement("canvas");
  canvas.width = spec.width;
  canvas.height = spec.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("无法创建画布");

  if (bg.hex === null) {
    // 原图模式铺纯白底防透明 PNG 转 JPEG 变黑
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, spec.width, spec.height);
    ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, spec.width, spec.height);
  } else {
    // 换底模式保留源图透明通道参与边缘泛洪抠图
    ctx.clearRect(0, 0, spec.width, spec.height);
    ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, spec.width, spec.height);
    const imageData = ctx.getImageData(0, 0, spec.width, spec.height);
    const recolored = recolorPhotoBackgroundRgba(
      imageData.data,
      spec.width,
      spec.height,
      bg.hex,
      options
    );
    imageData.data.set(recolored);
    ctx.putImageData(imageData, 0, 0);
  }

  return canvas.toDataURL("image/jpeg", options.quality ?? 0.9);
}

// ---------------------------------------------------------------------------
// 既有上传、外链转存与 PDF 图片安全解码
// ---------------------------------------------------------------------------

function imageToJpegDataUrl(img: HTMLImageElement, maxDim: number, quality = 0.88): string {
  const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
  const w = Math.max(1, Math.round((img.width || maxDim) * scale));
  const h = Math.max(1, Math.round((img.height || maxDim) * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法创建画布");
  // 透明 PNG/WebP 转 JPEG 前先铺纯白底，避免透明区域变黑底
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", quality);
}

export function fileToPhotoDataUrl(
  file: File,
  maxDim: number = PHOTO_MAX_DIM
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("请选择图片文件"));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("读取文件失败"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("图片解析失败"));
      img.onload = () => {
        try {
          resolve(imageToJpegDataUrl(img, maxDim));
        } catch (err) {
          reject(err instanceof Error ? err : new Error("图片转换失败"));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * 尝试将外链图片（含 WebP / SVG / 透明 PNG）转为本地 JPEG dataURL。
 * 若目标站点禁止 CORS，则抛出明确错误，避免无 CORS 外链在 PDF 导出时拖垮整份文档。
 */
export function urlToPhotoDataUrl(
  url: string,
  maxDim: number = PHOTO_MAX_DIM
): Promise<string> {
  return new Promise((resolve, reject) => {
    const trimmed = url.trim();
    if (!/^https?:\/\//i.test(trimmed)) {
      reject(new Error("请输入 http(s) 图片链接"));
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => {
      reject(new Error("图片加载超时，请改用本地上传"));
    }, 10_000);
    img.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error("无法跨域读取该图片链接（可能受防盗链或 CORS 限制），请下载后本地上传"));
    };
    img.onload = () => {
      window.clearTimeout(timer);
      try {
        resolve(imageToJpegDataUrl(img, maxDim));
      } catch {
        reject(new Error("图片无法转换为本地格式（受浏览器跨域安全策略限制），请改用本地上传"));
      }
    };
    img.src = trimmed;
  });
}

export interface DecodedPdfImageData {
  data: Buffer;
  format: "jpg" | "png";
}

/**
 * 将 base64 JPEG/PNG dataURL 直接解码为内存字节对象，供 @react-pdf/renderer
 * `<Image src={{ data, format }} />` 消费，彻底消除浏览器内 `fetch("data:...")` 的 CSP 报错。
 */
export function dataUrlToPdfImageBuffer(
  dataUrl: string | undefined
): { data: Uint8Array; format: "jpg" | "png" } | null {
  if (!dataUrl) return null;
  const match = dataUrl.trim().match(/^data:image\/(jpeg|jpg|png);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return null;
  const format: "jpg" | "png" = match[1].toLowerCase() === "png" ? "png" : "jpg";
  const b64 = match[2].replace(/\s+/g, "");
  try {
    if (typeof atob === "function") {
      const binary = atob(b64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      return { data: bytes, format };
    }
    const buf = Buffer.from(b64, "base64");
    return { data: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength), format };
  } catch {
    return null;
  }
}

/**
 * 将 base64 JPEG/PNG dataURL 转为原生 Blob，直接交给 @react-pdf/renderer 的 `<Image src={blob} />`，
 * 彻底避免浏览器中对 `data:` URL 发起 `fetch()` 导致的 CSP 控制台报错。
 */
export function dataUrlToPdfImageBlob(dataUrl: string | undefined): Blob | null {
  const decoded = dataUrlToPdfImageBuffer(dataUrl);
  if (!decoded || typeof Blob === "undefined") return null;
  const copy = new Uint8Array(decoded.data.byteLength);
  copy.set(decoded.data);
  return new Blob([copy.buffer], {
    type: decoded.format === "png" ? "image/png" : "image/jpeg",
  });
}

/** 检查图片源是否可安全交给 PDFKit（PNG/JPEG dataURL 直接通过；外链尝试本地化，失败则返回 undefined 做单图兜底） */
export async function resolvePdfSafeImageSrc(
  src: string | undefined,
  maxDim: number = PHOTO_MAX_DIM
): Promise<{ src?: string; dropped: boolean }> {
  if (!src) return { src: undefined, dropped: false };
  const trimmed = src.trim();
  if (/^data:image\/(jpeg|jpg|png);base64,/i.test(trimmed)) {
    return { src: trimmed, dropped: false };
  }
  if (typeof window === "undefined") {
    return { src: undefined, dropped: true };
  }
  if (/^data:image\//i.test(trimmed)) {
    // WebP / SVG / GIF dataURL：用 canvas 转为 JPEG
    try {
      const converted = await new Promise<string>((resolve, reject) => {
        const img = new Image();
        img.onerror = () => reject(new Error("decode failed"));
        img.onload = () => {
          try {
            resolve(imageToJpegDataUrl(img, maxDim));
          } catch (e) {
            reject(e);
          }
        };
        img.src = trimmed;
      });
      return { src: converted, dropped: false };
    } catch {
      return { src: undefined, dropped: true };
    }
  }
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const converted = await urlToPhotoDataUrl(trimmed, maxDim);
      return { src: converted, dropped: false };
    } catch {
      return { src: undefined, dropped: true };
    }
  }
  return { src: undefined, dropped: true };
}
