/**
 * PDF 文本提取（客户端，pdfjs-dist）。
 *
 * Next 16 / Turbopack 下 worker 的处理：
 * - pdfjs-dist v6 为纯 ESM（build/pdf.mjs + build/pdf.worker.min.mjs）。
 * - 用 `new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url)` 让
 *   Turbopack 把 worker 当作静态资源打包并发给 GlobalWorkerOptions.workerSrc，
 *   避免 CDN / 内联 worker 的 CSP 与版本错配问题。
 * - 动态 import() 保证 pdfjs 只在用户真的上传/解析 PDF 时才加载（不进首屏 bundle）。
 * - 提取失败（加密/损坏/扫描件无文本层）抛错，由调用侧提示。
 */

type PdfJsModule = typeof import("pdfjs-dist");

import {
  acquireResourceWithAbort,
  assertPdfFileSize,
  assertPdfPageCount,
  bindAbortCleanup,
  onceAsyncCleanup,
  throwIfAborted,
  waitForAbort,
} from "./pdfPolicy";

export interface PdfTextProgress {
  completedPages: number;
  totalPages: number;
  progress: number;
  status: string;
  /** Final per-page text, for preserving digital pages when a PDF also contains scans. */
  pageTexts?: readonly string[];
}

export interface PdfExtractedTextResult {
  text: string;
  pageCount: number;
  pageTexts: string[];
}

let pdfJsPromise: Promise<PdfJsModule> | null = null;
let workerReadyPromise: Promise<void> | null = null;

function loadPdfJs(): Promise<PdfJsModule> {
  if (!pdfJsPromise) {
    pdfJsPromise = import("pdfjs-dist").catch((error) => {
      pdfJsPromise = null;
      throw error;
    });
  }
  return pdfJsPromise;
}

async function ensureWorker(pdfjs: PdfJsModule): Promise<void> {
  if (!workerReadyPromise) {
    workerReadyPromise = Promise.resolve()
      .then(() => {
        if (!pdfjs.GlobalWorkerOptions.workerSrc) {
          pdfjs.GlobalWorkerOptions.workerSrc = new URL(
            "pdfjs-dist/build/pdf.worker.min.mjs",
            import.meta.url
          ).toString();
        }
      })
      .catch((error) => {
        workerReadyPromise = null;
        throw error;
      });
  }
  await workerReadyPromise;
}

/**
 * 按用户意图预热 PDF.js 与 worker 配置。调用方可在 PDF tab hover/focus 时
 * fire-and-forget，真正选文件后会复用同一个动态 import Promise。
 */
export async function preloadPdfTextExtractor(): Promise<void> {
  const pdfjs = await loadPdfJs();
  await ensureWorker(pdfjs);
}

/**
 * 从二进制 PDF 缓冲区提取真实文字层阅读顺序（供上传 PDF 导入与 ATS 文字层预览共用）。
 */
export async function extractPdfTextFromData(
  data: ArrayBuffer | Uint8Array,
  onProgress?: (progress: PdfTextProgress) => void,
  signal?: AbortSignal
): Promise<PdfExtractedTextResult> {
  throwIfAborted(signal);
  const pdfjs = await loadPdfJs();
  throwIfAborted(signal);
  await ensureWorker(pdfjs);
  throwIfAborted(signal);

  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const task = pdfjs.getDocument({ data: bytes });
  const destroyTask = onceAsyncCleanup(() => task.destroy());
  const unbindTaskAbort = bindAbortCleanup(signal, destroyTask);

  try {
    throwIfAborted(signal);
    const doc = await waitForAbort(task.promise, signal);
    throwIfAborted(signal);
    assertPdfPageCount(doc.numPages);
    const pages = new Array<string>(doc.numPages);
    let nextPage = 1;
    let completedPages = 0;

    onProgress?.({
      completedPages,
      totalPages: doc.numPages,
      progress: 0,
      status: "提取 PDF 文字层",
    });

    const readPages = async () => {
      while (true) {
        throwIfAborted(signal);
        const pageNumber = nextPage;
        nextPage += 1;
        if (pageNumber > doc.numPages) return;

        const page = await acquireResourceWithAbort(
          doc.getPage(pageNumber),
          signal,
          (latePage) => latePage.cleanup()
        );
        try {
          throwIfAborted(signal);
          const content = await waitForAbort(page.getTextContent(), signal);
          throwIfAborted(signal);
          // 按 y 坐标聚合为行，按实际 x 间距决定是否补空格（避免逐字排版中文被拆成 "工 作 经 历"）
          let lastY: number | null = null;
          let lastRightX: number | null = null;
          let line = "";
          const lines: string[] = [];
          for (const item of content.items) {
            if (!("str" in item)) continue;
            const it = item as { str: string; transform: number[]; width?: number };
            if (!it.str) continue;
            const y = Math.round(it.transform[5]);
            const x = it.transform[4];
            const fontSize = Math.max(
              6,
              Math.abs(it.transform[0]) || Math.abs(it.transform[3]) || 10
            );
            const width =
              typeof it.width === "number" && it.width >= 0
                ? it.width
                : it.str.length * fontSize * 0.5;
            if (lastY !== null && Math.abs(y - lastY) > Math.max(2, fontSize * 0.35)) {
              if (line.trim()) lines.push(line.trim());
              line = "";
              lastRightX = null;
            } else if (line && !line.endsWith(" ") && !/^\s/.test(it.str)) {
              const gap = lastRightX !== null ? x - lastRightX : 0;
              const prevChar = line[line.length - 1] ?? "";
              const nextChar = it.str[0] ?? "";
              const bothCjk =
                /[\u3400-\u9fff]/.test(prevChar) && /[\u3400-\u9fff]/.test(nextChar);
              const bothWordAscii =
                /[A-Za-z0-9]/.test(prevChar) && /[A-Za-z0-9]/.test(nextChar);
              // 中文字符间只有出现明显列间距（> 0.65 字宽）才补空格；英文/数字词间 > 0.22 字宽补空格
              const spaceThreshold = bothCjk
                ? fontSize * 0.65
                : bothWordAscii
                  ? fontSize * 0.22
                  : fontSize * 0.35;
              if (gap > spaceThreshold) {
                line += " ";
              }
            }
            line += it.str;
            lastY = y;
            lastRightX = x + width;
          }
          if (line.trim()) lines.push(line.trim());
          pages[pageNumber - 1] = lines.join("\n");
        } finally {
          page.cleanup();
        }

        completedPages += 1;
        onProgress?.({
          completedPages,
          totalPages: doc.numPages,
          progress: completedPages / doc.numPages,
          status: "提取 PDF 文字层",
        });
      }
    };

    const concurrency = Math.min(4, Math.max(1, doc.numPages));
    const settled = await waitForAbort(
      Promise.allSettled(Array.from({ length: concurrency }, () => readPages())),
      signal
    );
    throwIfAborted(signal);
    const rejected = settled.find(
      (result): result is PromiseRejectedResult => result.status === "rejected"
    );
    if (rejected) throw rejected.reason;

    onProgress?.({
      completedPages,
      totalPages: doc.numPages,
      progress: 1,
      status: "提取 PDF 文字层",
      pageTexts: pages,
    });
    return {
      text: pages.join("\n\n").trim(),
      pageCount: doc.numPages,
      pageTexts: pages,
    };
  } finally {
    unbindTaskAbort();
    await destroyTask().catch((error) => {
      if (!signal?.aborted) throw error;
    });
  }
}

/**
 * 提取 PDF 全文（按页拼接，保留换行以维持段落结构）。
 * 扫描件（无文本层）会得到近空结果——返回空串交由调用侧提示。
 */
export async function extractPdfText(
  file: File,
  onProgress?: (progress: PdfTextProgress) => void,
  signal?: AbortSignal
): Promise<string> {
  assertPdfFileSize(file);
  throwIfAborted(signal);
  const data = await file.arrayBuffer();
  const result = await extractPdfTextFromData(data, onProgress, signal);
  return result.text;
}
