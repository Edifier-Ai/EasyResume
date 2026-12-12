import {
  acquireResourceWithAbort,
  assertPdfFileSize,
  assertPdfPageCount,
  bindAbortCleanup,
  onceAsyncCleanup,
  PDF_OCR_PAGE_MIN_CHARS,
  throwIfAborted,
  waitForAbort,
} from "./pdfPolicy";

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

type PdfJsModule = typeof import("pdfjs-dist");

let pdfJsPromise: Promise<PdfJsModule> | null = null;
let pdfWorkerReadyPromise: Promise<void> | null = null;

function loadPdfJs(): Promise<PdfJsModule> {
  if (!pdfJsPromise) {
    pdfJsPromise = import("pdfjs-dist").catch((error) => {
      pdfJsPromise = null;
      throw error;
    });
  }
  return pdfJsPromise;
}

async function ensurePdfWorker(pdfjs: PdfJsModule): Promise<void> {
  if (!pdfWorkerReadyPromise) {
    pdfWorkerReadyPromise = Promise.resolve().then(() => {
      if (!pdfjs.GlobalWorkerOptions.workerSrc) {
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url
        ).toString();
      }
    }).catch((error) => {
      pdfWorkerReadyPromise = null;
      throw error;
    });
  }
  await pdfWorkerReadyPromise;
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
    .replace(/([\u3400-\u9fff])[ \t]+(?=[\u3400-\u9fff])/g, "$1")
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
  onProgress?: (progress: OcrProgress) => void,
  signal?: AbortSignal,
  pageTexts: readonly string[] = []
): Promise<OcrPdfResult> {
  assertPdfFileSize(file);
  throwIfAborted(signal);
  const pdfjs = await loadPdfJs();
  throwIfAborted(signal);
  const [tesseract, data] = await waitForAbort(
    Promise.all([
      import("tesseract.js"),
      file.arrayBuffer(),
      ensurePdfWorker(pdfjs),
    ]),
    signal
  );
  throwIfAborted(signal);
  const { createWorker } = tesseract;

  const task = pdfjs.getDocument({ data });
  const destroyTask = onceAsyncCleanup(() => task.destroy());
  const unbindTaskAbort = bindAbortCleanup(signal, destroyTask);

  try {
    throwIfAborted(signal);
    const doc = await waitForAbort(task.promise, signal);
    throwIfAborted(signal);
    assertPdfPageCount(doc.numPages);
    let activePage = 1;
    const workerPromise = createWorker(["chi_sim", "eng"], undefined, {
      workerPath: "/ocr/worker.min.js",
      corePath: "/ocr/core",
      langPath: "/ocr/lang",
      workerBlobURL: false,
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
    const activeWorker = await acquireResourceWithAbort(
      workerPromise,
      signal,
      (lateWorker) => lateWorker.terminate()
    );
    const terminateWorker = onceAsyncCleanup(() => activeWorker.terminate());
    const unbindWorkerAbort = bindAbortCleanup(signal, terminateWorker);

    try {
      throwIfAborted(signal);
      await waitForAbort(
        activeWorker.setParameters({ preserve_interword_spaces: "1" }),
        signal
      );
      throwIfAborted(signal);
      const pages: string[] = [];
      const confidences: number[] = [];
      const lowConfidencePages: number[] = [];
      type RenderedPage = {
        canvas: HTMLCanvasElement;
        cleanup: () => void;
      };
      type RenderOutcome =
        | { ok: true; value: RenderedPage }
        | { ok: false; error: unknown };

      const renderPage = async (pageNumber: number): Promise<RenderedPage> => {
        throwIfAborted(signal);
        const page = await acquireResourceWithAbort(
          doc.getPage(pageNumber),
          signal,
          (latePage) => latePage.cleanup()
        );
        throwIfAborted(signal);
        const baseViewport = page.getViewport({ scale: 1 });
        const scale = Math.max(2, Math.min(3, 2200 / baseViewport.width));
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        let cleaned = false;
        const cleanup = () => {
          if (cleaned) return;
          cleaned = true;
          canvas.width = 1;
          canvas.height = 1;
          page.cleanup();
        };

        try {
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          const context = canvas.getContext("2d", { alpha: false });
          if (!context) throw new Error("当前浏览器无法创建 OCR 画布");
          context.fillStyle = "#ffffff";
          context.fillRect(0, 0, canvas.width, canvas.height);
          throwIfAborted(signal);
          const renderTask = page.render({ canvas, canvasContext: context, viewport });
          const cancelRender = onceAsyncCleanup(() => renderTask.cancel());
          const unbindRenderAbort = bindAbortCleanup(signal, cancelRender);
          try {
            throwIfAborted(signal);
            await waitForAbort(renderTask.promise, signal);
            throwIfAborted(signal);
          } finally {
            unbindRenderAbort();
          }
          return { canvas, cleanup };
        } catch (error) {
          cleanup();
          throw error;
        }
      };

      const settleRender = (promise: Promise<RenderedPage>): Promise<RenderOutcome> =>
        promise.then(
          (value) => ({ ok: true, value }),
          (error: unknown) => ({ ok: false, error })
        );

      // 单个 Tesseract worker 的 recognize 不能安全并发；这里仅把“下一页渲染”
      // 与“当前页识别”流水重叠，既缩短等待又只常驻两张画布。
      let pendingRender: Promise<RenderOutcome> | null = doc.numPages > 0
        ? settleRender(renderPage(1))
        : null;
      try {
        for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
          throwIfAborted(signal);
          activePage = pageNumber;
          onProgress?.({
            page: pageNumber,
            totalPages: doc.numPages,
            progress: (pageNumber - 1) / doc.numPages,
            status: "渲染扫描页",
          });
          if (!pendingRender) throw new Error("OCR 页面渲染任务缺失");
          const rendered = await waitForAbort(pendingRender, signal);
          throwIfAborted(signal);
          pendingRender = null;
          if (!rendered.ok) throw rendered.error;

          if (pageNumber < doc.numPages) {
            pendingRender = settleRender(renderPage(pageNumber + 1));
          }

          try {
            throwIfAborted(signal);
            // Keep exact digital text in mixed PDFs; only recognise sparse/image pages.
            const existingText = pageTexts[pageNumber - 1] ?? "";
            if (existingText.replace(/\s+/g, "").length >= PDF_OCR_PAGE_MIN_CHARS) {
              pages.push(existingText);
              continue;
            }
            const result = await waitForAbort(
              activeWorker.recognize(rendered.value.canvas),
              signal
            );
            throwIfAborted(signal);
            const confidence = Math.max(0, Math.min(100, Number(result.data.confidence) || 0));
            confidences.push(confidence);
            if (confidence < 60) lowConfidencePages.push(pageNumber);
            pages.push(normalizeOcrText(result.data.text) || existingText);
          } finally {
            rendered.value.cleanup();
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
        if (pendingRender) {
          const rendered = await pendingRender;
          if (rendered.ok) rendered.value.cleanup();
        }
      }
    } finally {
      unbindWorkerAbort();
      await terminateWorker().catch((error) => {
        if (!signal?.aborted) throw error;
      });
    }
  } finally {
    unbindTaskAbort();
    await destroyTask().catch((error) => {
      if (!signal?.aborted) throw error;
    });
  }
}
