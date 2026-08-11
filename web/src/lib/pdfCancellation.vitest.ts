import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createWorker: vi.fn(),
  getDocument: vi.fn(),
  globalWorkerOptions: { workerSrc: "mock-worker" },
}));

vi.mock("pdfjs-dist", () => ({
  GlobalWorkerOptions: mocks.globalWorkerOptions,
  getDocument: mocks.getDocument,
}));

vi.mock("tesseract.js", () => ({
  createWorker: mocks.createWorker,
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

function fileStub(): File {
  return {
    size: 128,
    arrayBuffer: vi.fn(async () => new ArrayBuffer(8)),
  } as unknown as File;
}

describe("PDF cancellation resource cleanup", () => {
  beforeEach(() => {
    vi.resetModules();
    mocks.createWorker.mockReset();
    mocks.getDocument.mockReset();
    mocks.globalWorkerOptions.workerSrc = "mock-worker";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("destroys a PDF loading task when cancellation wins getDocument", async () => {
    const loading = deferred<never>();
    const destroy = vi.fn(async () => undefined);
    mocks.getDocument.mockReturnValue({ promise: loading.promise, destroy });
    const { extractPdfText } = await import("./pdfExtract");
    const controller = new AbortController();
    const pending = extractPdfText(fileStub(), undefined, controller.signal);

    await vi.waitFor(() => expect(mocks.getDocument).toHaveBeenCalledTimes(1));
    controller.abort(new DOMException("cancelled", "AbortError"));

    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  it("rejects during Tesseract initialization and terminates a late worker", async () => {
    const taskDestroy = vi.fn(async () => undefined);
    mocks.getDocument.mockReturnValue({
      promise: Promise.resolve({ numPages: 1 }),
      destroy: taskDestroy,
    });
    const worker = deferred<{ terminate: () => Promise<void> }>();
    const terminate = vi.fn(async () => undefined);
    mocks.createWorker.mockReturnValue(worker.promise);
    const { ocrPdf } = await import("./pdfOcr");
    const controller = new AbortController();
    const pending = ocrPdf(fileStub(), undefined, controller.signal);

    await vi.waitFor(() => expect(mocks.createWorker).toHaveBeenCalledTimes(1));
    controller.abort(new DOMException("cancelled", "AbortError"));

    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(taskDestroy).toHaveBeenCalledTimes(1);
    expect(terminate).not.toHaveBeenCalled();

    worker.resolve({ terminate });
    await vi.waitFor(() => expect(terminate).toHaveBeenCalledTimes(1));
  });

  it("cancels an active page render and releases canvas, page, worker and task", async () => {
    const render = deferred<never>();
    const cancel = vi.fn();
    const pageCleanup = vi.fn();
    const renderPage = vi.fn(() => ({ promise: render.promise, cancel }));
    const page = {
      cleanup: pageCleanup,
      getViewport: vi.fn(() => ({ width: 100, height: 200 })),
      render: renderPage,
    };
    const taskDestroy = vi.fn(async () => undefined);
    mocks.getDocument.mockReturnValue({
      promise: Promise.resolve({ numPages: 1, getPage: vi.fn(async () => page) }),
      destroy: taskDestroy,
    });
    const terminate = vi.fn(async () => undefined);
    const recognize = vi.fn();
    mocks.createWorker.mockResolvedValue({
      recognize,
      setParameters: vi.fn(async () => undefined),
      terminate,
    });
    const canvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ({ fillStyle: "", fillRect: vi.fn() })),
    };
    vi.stubGlobal("document", { createElement: vi.fn(() => canvas) });
    const { ocrPdf } = await import("./pdfOcr");
    const controller = new AbortController();
    const pending = ocrPdf(fileStub(), undefined, controller.signal);

    await vi.waitFor(() => expect(renderPage).toHaveBeenCalledTimes(1));
    controller.abort(new DOMException("cancelled", "AbortError"));

    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(pageCleanup).toHaveBeenCalledTimes(1);
    expect(canvas).toMatchObject({ width: 1, height: 1 });
    expect(recognize).not.toHaveBeenCalled();
    expect(terminate).toHaveBeenCalledTimes(1);
    expect(taskDestroy).toHaveBeenCalledTimes(1);
  });
});
