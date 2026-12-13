import { inflateRawSync } from "node:zlib";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createSampleResume } from "./schema";
import * as exportDocxModule from "./exportDocx";
import {
  DOCX_MIME_TYPE,
  generateResumeDocxBlob,
  generateResumeDocxBytes,
} from "./exportDocx";
import { exportResumeDocx } from "./export";

/**
 * 轻量 ZIP 解析器（仅用于测试校验 OOXML 目录与 word/document.xml 正文，无额外依赖）。
 */
function unzipEntries(bytes: Uint8Array): Map<string, string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // Locate End of Central Directory (0x06054b50)
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) throw new Error("ZIP EOCD signature not found");

  const cdEntries = view.getUint16(eocdOffset + 10, true);
  let cdOffset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder("utf-8");
  const out = new Map<string, string>();

  for (let i = 0; i < cdEntries; i += 1) {
    if (view.getUint32(cdOffset, true) !== 0x02014b50) {
      throw new Error("Invalid ZIP central directory header");
    }
    const method = view.getUint16(cdOffset + 10, true);
    const compressedSize = view.getUint32(cdOffset + 20, true);
    const nameLen = view.getUint16(cdOffset + 28, true);
    const extraLen = view.getUint16(cdOffset + 30, true);
    const commentLen = view.getUint16(cdOffset + 32, true);
    const localHeaderOffset = view.getUint32(cdOffset + 42, true);
    const name = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));

    const localNameLen = view.getUint16(localHeaderOffset + 26, true);
    const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const raw = bytes.subarray(dataStart, dataStart + compressedSize);
    const content =
      method === 0
        ? raw
        : method === 8
          ? inflateRawSync(raw)
          : new Uint8Array();
    out.set(name, decoder.decode(content));

    cdOffset += 46 + nameLen + extraLen + commentLen;
  }

  return out;
}

describe("DOCX export (OOXML generation)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("generates a valid PK/OOXML zip archive containing Chinese fonts and resume body without watermarks", async () => {
    const resume = createSampleResume();
    const bytes = await generateResumeDocxBytes(resume);

    // Valid ZIP magic header "PK\x03\x04"
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    expect(bytes[2]).toBe(0x03);
    expect(bytes[3]).toBe(0x04);

    const entries = unzipEntries(bytes);
    expect(entries.has("[Content_Types].xml")).toBe(true);
    expect(entries.has("word/document.xml")).toBe(true);
    expect(entries.has("word/styles.xml")).toBe(true);

    const docXml = entries.get("word/document.xml") ?? "";
    expect(docXml).toContain("王晓明");
    expect(docXml).toContain("前端工程师");
    expect(docXml).toContain("某互联网公司");
    expect(docXml).toContain("首屏加载时间");
    expect(docXml).toContain("计算机科学与技术");
    expect(docXml).toContain("Microsoft YaHei");
    expect(docXml).not.toContain("水印");
    expect(docXml).not.toContain("Easy Resume 试用版");

    // Serif template uses SimSun (宋体)
    resume.meta.layout.fontFamily = "serif";
    const serifXml = unzipEntries(await generateResumeDocxBytes(resume)).get("word/document.xml") ?? "";
    expect(serifXml).toContain("SimSun");
  });

  it("produces a DOCX Blob with standard OOXML MIME type and triggers normalized .docx download", async () => {
    const resume = createSampleResume();
    const blob = await generateResumeDocxBlob(resume);
    expect(blob.type).toBe(DOCX_MIME_TYPE);
    expect(blob.size).toBeGreaterThan(2000);

    vi.spyOn(exportDocxModule, "generateResumeDocxBlob").mockResolvedValueOnce(blob);

    const setAttribute = vi.fn();
    const anchor = {
      href: "",
      download: "",
      rel: "",
      style: { display: "" },
      setAttribute,
      click: vi.fn(),
      remove: vi.fn(),
    };
    vi.stubGlobal("window", {
      setTimeout: globalThis.setTimeout.bind(globalThis),
      localStorage: { getItem: () => null, setItem: () => undefined },
      navigator: { webdriver: true, doNotTrack: null },
      location: { search: "" },
    });
    vi.stubGlobal("document", {
      createElement: vi.fn(() => anchor),
      body: { appendChild: vi.fn() },
    });
    vi.stubGlobal("URL", {
      createObjectURL: vi.fn(() => "blob:mock-docx"),
      revokeObjectURL: vi.fn(),
    });

    const result = await exportResumeDocx(resume);
    expect(result.filename).toBe("王晓明-简历.docx");
    expect(result.bytes).toBe(blob.size);
    expect(anchor.download).toBe("王晓明-简历.docx");
    expect(setAttribute).toHaveBeenCalledWith("download", "王晓明-简历.docx");
  });
});
