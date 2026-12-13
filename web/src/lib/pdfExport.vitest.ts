import { afterEach, describe, expect, it, vi } from "vitest";
import { createSampleResume } from "./schema";
import {
  buildResumePlainTextLines,
  downloadBlob,
  resumeFileName,
  sanitizeDownloadBaseName,
} from "./export";
import { getShareToneCopy } from "./share";

const pdfjsMocks = vi.hoisted(() => ({
  getDocument: vi.fn(),
  globalWorkerOptions: { workerSrc: "mock-worker" },
}));

vi.mock("pdfjs-dist", () => ({
  GlobalWorkerOptions: pdfjsMocks.globalWorkerOptions,
  getDocument: pdfjsMocks.getDocument,
}));

import { extractResumeAtsTextPreview } from "./pdf";
import { extractPdfTextFromData } from "./pdfExtract";

describe("export filename sanitization, downloadBlob lifecycle, and share tone copy", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    pdfjsMocks.getDocument.mockReset();
  });

  it("produces clean, valid PDF/DOCX/JSON/MD filenames without falling back to 'download'", () => {
    const sample = createSampleResume();
    expect(resumeFileName(sample, "pdf")).toBe("王晓明-简历.pdf");
    expect(resumeFileName(sample, "docx")).toBe("王晓明-简历.docx");

    // Path separators / illegal filesystem chars are sanitized
    sample.basics.name = "张三 / 前端:2026*";
    expect(resumeFileName(sample, "pdf")).toBe("张三-前端-2026-简历.pdf");

    // Empty name falls back to meta.title, avoiding redundant "简历-简历"
    sample.basics.name = "";
    sample.meta.title = "秋招前端简历";
    expect(resumeFileName(sample, "pdf")).toBe("秋招前端简历.pdf");

    // Completely blank falls back to "我的简历"
    sample.meta.title = "";
    expect(resumeFileName(sample, "pdf")).toBe("我的简历.pdf");
    expect(sanitizeDownloadBaseName("///...///")).toBe("我的简历");
  });

  it("sets explicit download attribute & MIME type and preserves Blob URL lifecycle", () => {
    vi.useFakeTimers();
    const click = vi.fn();
    const remove = vi.fn();
    const setAttribute = vi.fn();
    const anchor = {
      href: "",
      download: "",
      rel: "",
      style: { display: "" },
      setAttribute,
      click,
      remove,
    };
    const appendChild = vi.fn();
    const createObjectURL = vi.fn(() => "blob:https://resume.esaylab.com/mock-pdf");
    const revokeObjectURL = vi.fn();

    vi.stubGlobal("window", {
      setTimeout: globalThis.setTimeout.bind(globalThis),
    });
    vi.stubGlobal("document", {
      createElement: vi.fn(() => anchor),
      body: { appendChild },
    });
    vi.stubGlobal("URL", {
      createObjectURL,
      revokeObjectURL,
    });

    const blob = new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46])], { type: "" });
    downloadBlob(blob, "王晓明-简历.pdf", "application/pdf");

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const createdArg = (createObjectURL.mock.calls as unknown as Array<[Blob]>)[0][0];
    expect(createdArg.type).toBe("application/pdf");
    expect(anchor.download).toBe("王晓明-简历.pdf");
    expect(setAttribute).toHaveBeenCalledWith("download", "王晓明-简历.pdf");
    expect(click).toHaveBeenCalledTimes(1);
    // Must not revoke prematurely at 1s
    vi.advanceTimersByTime(5_000);
    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(60_000);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:https://resume.esaylab.com/mock-pdf");
    vi.useRealTimers();
  });

  it("removes '毒舌' in mild/standard share tone copy and keeps preview badge consistent", () => {
    const mild = getShareToneCopy({ roastLevel: "mild", shareKind: "screening" });
    expect(mild.pageHeading).not.toContain("毒舌");
    expect(mild.imageTitle).not.toContain("毒舌");
    expect(mild.cardTitle).not.toContain("毒舌");
    expect(mild.quoteLabel).not.toContain("毒");

    const standard = getShareToneCopy({ roastLevel: "standard", shareKind: "screening" });
    expect(standard.imageTitle).not.toContain("毒舌");

    const checkup = getShareToneCopy({ shareKind: "checkup" });
    expect(checkup.pageHeading).toContain("本地七维体检");
    expect(checkup.previewBadge).toContain("效果预览（未调用模型）");
    expect(checkup.ctaLabel).toBe("免费体检我的简历");
  });

  it("extracts ATS text preview with structured fallback and two-column warnings", async () => {
    const resume = createSampleResume("sidebar-left");
    const plainLines = buildResumePlainTextLines(resume);
    expect(plainLines.join("\n")).toContain("王晓明");
    expect(plainLines.join("\n")).toContain("首屏加载时间");

    const preview = await extractResumeAtsTextPreview(resume, { forceFallback: true });
    expect(preview.source).toBe("structured-fallback");
    expect(preview.text).toContain("王晓明");
    expect(preview.text).toContain("工作经历");
    expect(preview.charCount).toBeGreaterThan(60);
    expect(preview.warnings.some((w) => w.includes("双栏"))).toBe(true);
  });

  it("aggregates PDF text-layer reading order with accurate CJK/ASCII spacing in extractPdfTextFromData", async () => {
    const cleanup = vi.fn();
    const destroy = vi.fn(async () => undefined);
    pdfjsMocks.getDocument.mockReturnValue({
      promise: Promise.resolve({
        numPages: 1,
        getPage: vi.fn(async () => ({
          cleanup,
          getTextContent: vi.fn(async () => ({
            items: [
              // Tight CJK glyphs should stay joined without artificial spaces
              { str: "工", transform: [12, 0, 0, 12, 40, 760], width: 12 },
              { str: "作", transform: [12, 0, 0, 12, 52, 760], width: 12 },
              { str: "经", transform: [12, 0, 0, 12, 64, 760], width: 12 },
              { str: "历", transform: [12, 0, 0, 12, 76, 760], width: 12 },
              // Next line with English words separated by normal space gap
              { str: "React", transform: [10, 0, 0, 10, 40, 735], width: 28 },
              { str: "Performance", transform: [10, 0, 0, 10, 73, 735], width: 60 },
              { str: "+18%", transform: [10, 0, 0, 10, 138, 735], width: 25 },
            ],
          })),
        })),
      }),
      destroy,
    });

    const extracted = await extractPdfTextFromData(new Uint8Array([0x25, 0x50, 0x44, 0x46]));
    expect(extracted.pageCount).toBe(1);
    expect(extracted.pageTexts[0]).toBe("工作经历\nReact Performance +18%");
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(destroy).toHaveBeenCalledTimes(1);
  });
});
