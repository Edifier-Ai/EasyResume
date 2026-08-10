/**
 * PDF 文本提取（客户端，pdfjs-dist）。
 *
 * Next 16 / Turbopack 下 worker 的处理：
 * - pdfjs-dist v6 为纯 ESM（build/pdf.mjs + build/pdf.worker.min.mjs）。
 * - 用 `new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url)` 让
 *   Turbopack 把 worker 当作静态资源打包并发给 GlobalWorkerOptions.workerSrc，
 *   避免 CDN / 内联 worker 的 CSP 与版本错配问题。
 * - 动态 import() 保证 pdfjs 只在用户真的上传 PDF 时才加载（不进首屏 bundle）。
 * - 提取失败（加密/损坏/扫描件无文本层）抛错，由调用侧提示。
 */

let workerReady = false;

async function ensureWorker(): Promise<void> {
  if (workerReady) return;
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url
    ).toString();
  }
  workerReady = true;
}

/**
 * 提取 PDF 全文（按页拼接，保留换行以维持段落结构）。
 * 扫描件（无文本层）会得到近空结果——返回空串交由调用侧提示。
 */
export async function extractPdfText(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  await ensureWorker();

  const data = await file.arrayBuffer();
  const task = pdfjs.getDocument({ data });
  const doc = await task.promise;

  try {
    const pages: string[] = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      // 按 y 坐标聚合为行：相邻 item 若 y 突变则换行，x 间隙补空格
      let lastY: number | null = null;
      let line = "";
      const lines: string[] = [];
      for (const item of content.items) {
        if (!("str" in item)) continue;
        const it = item as { str: string; transform: number[] };
        const y = Math.round(it.transform[5]);
        if (lastY !== null && Math.abs(y - lastY) > 2) {
          if (line.trim()) lines.push(line.trim());
          line = "";
        } else if (line && !line.endsWith(" ") && it.str && !/^\s/.test(it.str)) {
          line += " ";
        }
        line += it.str;
        lastY = y;
      }
      if (line.trim()) lines.push(line.trim());
      pages.push(lines.join("\n"));
    }
    return pages.join("\n\n").trim();
  } finally {
    void task.destroy();
  }
}
