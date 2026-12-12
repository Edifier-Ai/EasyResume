export const MAX_PDF_BYTES = 20 * 1024 * 1024;
export const MAX_PDF_PAGES = 20;
/**
 * 混合 PDF / 扫描件判定阈值（去空白字符数）：
 * 单页文字层少于 80 字时（如只有页眉/页码/水印的扫描件）触发 OCR，
 * ImportResumeDialog 与 pdfOcr 共享同一阈值，避免 40-79 字页眉导致跳过 OCR。
 */
export const PDF_OCR_PAGE_MIN_CHARS = 80;

export type PdfLimitKind = "file_size" | "page_count";

export class PdfLimitError extends Error {
  readonly kind: PdfLimitKind;

  constructor(kind: PdfLimitKind, message: string) {
    super(message);
    this.name = "PdfLimitError";
    this.kind = kind;
  }
}

export function assertPdfFileSize(file: Pick<File, "size">): void {
  if (file.size > MAX_PDF_BYTES) {
    throw new PdfLimitError("file_size", "PDF 超过 20 MB，请压缩或拆分后再导入");
  }
}

export function assertPdfPageCount(pageCount: number): void {
  if (!Number.isInteger(pageCount) || pageCount < 1) {
    throw new PdfLimitError("page_count", "PDF 没有可读取的页面");
  }
  if (pageCount > MAX_PDF_PAGES) {
    throw new PdfLimitError("page_count", `PDF 共 ${pageCount} 页，最多支持 ${MAX_PDF_PAGES} 页`);
  }
}

export function throwIfAborted(signal?: AbortSignal): void {
  if (!signal?.aborted) return;
  throw signal.reason ?? new DOMException("操作已取消", "AbortError");
}

type AsyncCleanup = () => unknown;

/** Wrap resource cleanup so abort and finally paths share one idempotent promise. */
export function onceAsyncCleanup(cleanup: AsyncCleanup): () => Promise<void> {
  let cleanupPromise: Promise<void> | null = null;
  return () => {
    if (!cleanupPromise) {
      cleanupPromise = Promise.resolve()
        .then(cleanup)
        .then(() => undefined);
    }
    return cleanupPromise;
  };
}

/**
 * Bind cleanup immediately, including when the signal was already aborted.
 * Listener-side failures are observed by the owner's awaited cleanup in finally.
 */
export function bindAbortCleanup(
  signal: AbortSignal | undefined,
  cleanup: () => Promise<void>
): () => void {
  if (!signal) return () => undefined;
  let bound = true;
  const onAbort = () => {
    if (!bound) return;
    bound = false;
    signal.removeEventListener("abort", onAbort);
    void cleanup().catch(() => undefined);
  };
  signal.addEventListener("abort", onAbort, { once: true });
  if (signal.aborted) onAbort();
  return () => {
    bound = false;
    signal.removeEventListener("abort", onAbort);
  };
}

/** Observe a long await and reject promptly when the caller cancels. */
export function waitForAbort<T>(
  source: PromiseLike<T>,
  signal?: AbortSignal
): Promise<T> {
  const promise = Promise.resolve(source);
  if (!signal) return promise;
  if (signal.aborted) {
    void promise.catch(() => undefined);
    return Promise.reject(signal.reason ?? new DOMException("操作已取消", "AbortError"));
  }

  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const onAbort = () => {
      if (settled) return;
      settled = true;
      reject(signal.reason ?? new DOMException("操作已取消", "AbortError"));
    };
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        if (settled) return;
        settled = true;
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error: unknown) => {
        if (settled) return;
        settled = true;
        signal.removeEventListener("abort", onAbort);
        reject(error);
      }
    );
  });
}

/**
 * Abort a resource acquisition without leaking a handle that resolves later.
 * The caller rejects immediately; a late resource is cleaned as soon as the
 * underlying factory finally exposes it (notably Tesseract createWorker()).
 */
export async function acquireResourceWithAbort<T>(
  source: PromiseLike<T>,
  signal: AbortSignal | undefined,
  cleanup: (resource: T) => unknown
): Promise<T> {
  const promise = Promise.resolve(source);
  let resource: T;
  try {
    resource = await waitForAbort(promise, signal);
  } catch (error) {
    if (!signal?.aborted) throw error;
    void promise.then(cleanup, () => undefined).catch(() => undefined);
    throwIfAborted(signal);
    throw error;
  }

  if (signal?.aborted) {
    await Promise.resolve(cleanup(resource)).catch(() => undefined);
    throwIfAborted(signal);
  }
  return resource;
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException
    ? error.name === "AbortError"
    : Boolean(error && typeof error === "object" && "name" in error && error.name === "AbortError");
}
