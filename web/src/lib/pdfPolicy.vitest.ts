import { describe, expect, it, vi } from "vitest";
import {
  MAX_PDF_BYTES,
  MAX_PDF_PAGES,
  PdfLimitError,
  acquireResourceWithAbort,
  assertPdfFileSize,
  assertPdfPageCount,
  bindAbortCleanup,
  onceAsyncCleanup,
  waitForAbort,
} from "./pdfPolicy";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

describe("PDF resource policy", () => {
  it("accepts values at the limits", () => {
    expect(() => assertPdfFileSize({ size: MAX_PDF_BYTES })).not.toThrow();
    expect(() => assertPdfPageCount(MAX_PDF_PAGES)).not.toThrow();
  });

  it("rejects oversized files before parsing", () => {
    expect(() => assertPdfFileSize({ size: MAX_PDF_BYTES + 1 })).toThrow(PdfLimitError);
  });

  it("rejects empty and overlong documents", () => {
    expect(() => assertPdfPageCount(0)).toThrow("没有可读取的页面");
    expect(() => assertPdfPageCount(MAX_PDF_PAGES + 1)).toThrow("最多支持");
  });

  it("rejects a pending await promptly on abort", async () => {
    const source = deferred<string>();
    const controller = new AbortController();
    const pending = waitForAbort(source.promise, controller.signal);

    controller.abort(new DOMException("cancelled", "AbortError"));
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    source.resolve("late result");
  });

  it("cleans a resource that resolves after the abort race", async () => {
    const source = deferred<{ terminate: () => Promise<void> }>();
    const terminate = vi.fn(async () => undefined);
    const controller = new AbortController();
    const pending = acquireResourceWithAbort(
      source.promise,
      controller.signal,
      (resource) => resource.terminate()
    );

    controller.abort(new DOMException("cancelled", "AbortError"));
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(terminate).not.toHaveBeenCalled();

    source.resolve({ terminate });
    await vi.waitFor(() => expect(terminate).toHaveBeenCalledTimes(1));
  });

  it("runs already-aborted cleanup exactly once across listener and finally", async () => {
    const cleanupEffect = vi.fn(async () => undefined);
    const cleanup = onceAsyncCleanup(cleanupEffect);
    const controller = new AbortController();
    controller.abort();

    const unbind = bindAbortCleanup(controller.signal, cleanup);
    await cleanup();
    unbind();

    expect(cleanupEffect).toHaveBeenCalledTimes(1);
  });
});
