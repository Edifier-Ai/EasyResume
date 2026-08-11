export interface OcrProgress {
  page: number;
  totalPages: number;
  progress: number;
  status: string;
}

export interface OcrPdfResult {
  text: string;
  /** Tesseract 页级平均置信度，0-100；仅作核对提示，不代表结构解析正确率 */
  averageConfidence: number;
  lowConfidencePages: number[];
}

let pdfWorkerReady = false;

async function ensurePdfWorker(): Promise<void> {
  if (pdfWorkerReady) return;
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url
    ).toString();
  }
  pdfWorkerReady = true;
}

const STATUS_LABELS: Record<string, string> = {
  "loading tesseract core": "加载 OCR 引擎",
  "initializing tesseract": "初始化 OCR 引擎",
  "loading language traineddata": "下载中英文字库（仅首次）",
  "initializing api": "初始化识别器",
  "recognizing text": "识别文字",
};

export function normalizeOcrText(raw: string): string {
  return raw
    .normalize("NFKC")
    .replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, "$1")
    .replace(/\s+([,，。；;：:、!?！？])/g, "$1")
    .replace(/([（(【[])\s+/g, "$1")
    .replace(/\s+([）)】\]])/g, "$1")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * 扫描 PDF OCR：PDF.js 只负责把每页渲染成位图，Tesseract.js 在浏览器
 * Web Worker 中识别中英文。文件不上传；首次使用会下载语言模型。
 */
export async function ocrPdf(
  file: File,
  onProgress?: (progress: OcrProgress) => void
): Promise<OcrPdfResult> {
  const pdfjs = await import("pdfjs-dist");
  await ensurePdfWorker();
  const { createWorker } = await import("tesseract.js");

  const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
  const doc = await task.promise;
  let activePage = 1;
  const worker = await createWorker(["chi_sim", "eng"], undefined, {
    logger: (message) => {
      const local = Math.max(0, Math.min(1, Number(message.progress) || 0));
      onProgress?.({
        page: activePage,
        totalPages: doc.numPages,
        progress: ((activePage - 1) + local) / doc.numPages,
        status: STATUS_LABELS[message.status] ?? message.status ?? "处理中",
      });
    },
  });
  await worker.setParameters({ preserve_interword_spaces: "1" });

  try {
    const pages: string[] = [];
    const confidences: number[] = [];
    const lowConfidencePages: number[] = [];
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
      activePage = pageNumber;
      onProgress?.({
        page: pageNumber,
        totalPages: doc.numPages,
        progress: (pageNumber - 1) / doc.numPages,
        status: "渲染扫描页",
      });
      const page = await doc.getPage(pageNumber);
      try {
        const baseViewport = page.getViewport({ scale: 1 });
        const scale = Math.max(2, Math.min(3, 2200 / baseViewport.width));
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const context = canvas.getContext("2d", { alpha: false });
        if (!context) throw new Error("当前浏览器无法创建 OCR 画布");
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvas, canvasContext: context, viewport }).promise;
        const result = await worker.recognize(canvas);
        const confidence = Math.max(0, Math.min(100, Number(result.data.confidence) || 0));
        confidences.push(confidence);
        if (confidence < 60) lowConfidencePages.push(pageNumber);
        pages.push(normalizeOcrText(result.data.text));
        canvas.width = 1;
        canvas.height = 1;
      } finally {
        page.cleanup();
      }
    }
    onProgress?.({
      page: doc.numPages,
      totalPages: doc.numPages,
      progress: 1,
      status: "识别完成",
    });
    const averageConfidence = confidences.length
      ? Math.round(confidences.reduce((sum, value) => sum + value, 0) / confidences.length)
      : 0;
    return {
      text: pages.filter(Boolean).join("\n\n").trim(),
      averageConfidence,
      lowConfidencePages,
    };
  } finally {
    await worker.terminate();
    await task.destroy();
  }
}
