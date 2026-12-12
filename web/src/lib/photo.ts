/**
 * 证件照与证书图处理：读取图片文件或外链 → 铺白底防透明变黑 → canvas 等比压缩 → JPEG dataURL。
 * 压缩到合理尺寸以控制 IndexedDB 体积（Local First），并保证 PDFKit 稳定嵌入。
 */

export const PHOTO_MAX_DIM = 480;
/** 证书/作品图保留更高分辨率，避免导出 PDF 或放大查看发糊 */
export const CERT_MAX_DIM = 1200;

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
