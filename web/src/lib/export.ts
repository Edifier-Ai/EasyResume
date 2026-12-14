import type { Resume } from "./types";
import { htmlToLines } from "./richtext";
import { migrateResume } from "./schema";
import { parseExternalResume, redactResumeSecrets } from "./backup";
import {
  trackEditorExportedSessionOnce,
  trackWorkspaceEvent,
} from "./workspaceEvents";

const INVALID_FILENAME_CHARS = /[<>:"/\\|?*\u0000-\u001f]+/g;

/**
 * 规范化下载文件名：移除路径分隔符与非法控制字符，避免浏览器将文件名退化为 `download`。
 */
export function sanitizeDownloadBaseName(raw: string | undefined): string {
  const cleaned = (raw ?? "")
    .replace(INVALID_FILENAME_CHARS, "-")
    .replace(/\s+/g, " ")
    .replace(/\s*-\s*/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[.\s-]+|[.\s-]+$/g, "")
    .slice(0, 60)
    .trim();
  return cleaned || "我的简历";
}

export function resumeFileName(resume: Resume, ext: string): string {
  const safeExt = ext.replace(/^\.+/, "").replace(/[^a-z0-9]/gi, "").toLowerCase() || "txt";
  const candidate = resume.basics.name?.trim() || resume.meta?.title?.trim() || "";
  const base = sanitizeDownloadBaseName(candidate);
  const stem = base.endsWith("简历") ? base : `${base}-简历`;
  return `${stem}.${safeExt}`;
}

/**
 * 触发浏览器下载 Blob（统一用于 PDF / DOCX / JSON / Markdown）：
 * - 显式指定标准 MIME 类型，并使用 File 携带文件名元数据（兼容不支持 File 构造的环境）；
 * - 同时设置 `a.download` 与 `setAttribute("download", filename)`，延后节点移除与 ObjectURL 回收
 *   （60s），避免浏览器在异步生成后将文件名回落为 `download` 或提前失效。
 */
export function downloadBlob(blob: Blob, filename: string, mimeType?: string): void {
  const safeName = filename.replace(INVALID_FILENAME_CHARS, "-").trim() || "我的简历.bin";
  const resolvedType = mimeType || blob.type || "application/octet-stream";
  const payload =
    typeof File === "function"
      ? new File([blob], safeName, { type: resolvedType })
      : blob.type === resolvedType
        ? blob
        : new Blob([blob], { type: resolvedType });

  const url = URL.createObjectURL(payload);
  const a = document.createElement("a");
  a.href = url;
  a.download = safeName;
  a.setAttribute("download", safeName);
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    a.remove();
  }, 200);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
}

/** E1.6 导出 JSON：符合本项目 Schema，可重新导入还原 */
export function exportResumeJSON(resume: Resume) {
  const payload = {
    $schema: "https://resume.esaylab.com/schema/resume-v1.json",
    exportedAt: new Date().toISOString(),
    resume: redactResumeSecrets(resume),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  downloadBlob(blob, resumeFileName(resume, "json"), "application/json;charset=utf-8");
  void trackWorkspaceEvent("export_json");
  void trackEditorExportedSessionOnce();
}

/** 构造 ATS / 纯文本结构化阅读视图（用于 Markdown 导出与 ATS 文本层回退） */
export function buildResumePlainTextLines(resume: Resume): string[] {
  const b = resume.basics;
  const lines: string[] = [];
  if (b.name?.trim()) lines.push(b.name.trim());
  if (b.label?.trim()) lines.push(b.label.trim());

  const baseEntries = b.fieldOrder.filter(
    (f) =>
      f.visible &&
      f.key !== "name" &&
      f.key !== "label" &&
      f.key !== "summary" &&
      (b[f.key] ?? "") !== ""
  );
  const contact = [
    ...baseEntries.map((f) => b[f.key]),
    ...b.customFields.filter((c) => (c.visible ?? true) && c.value).map((c) => c.value),
  ]
    .map((v) => v.trim())
    .filter(Boolean)
    .join(" | ");
  if (contact) lines.push(contact);
  if (b.summary?.trim()) lines.push(b.summary.trim());

  for (const section of resume.sections.filter((s) => s.visible ?? true)) {
    lines.push("", section.title);
    for (const item of section.items.filter((i) => i.visible ?? true)) {
      const edu =
        section.type === "education"
          ? [item.major, item.degree, item.gpa ? `GPA ${item.gpa}` : ""].filter(Boolean).join(" · ")
          : "";
      const head = [item.heading, section.type === "education" ? edu : item.subheading]
        .filter(Boolean)
        .join(" · ");
      const dates = item.dates?.start
        ? `${item.dates.start} – ${item.dates.end || "至今"}`
        : "";
      const titleRow = [head, dates].filter(Boolean).join("  ");
      if (titleRow) lines.push(titleRow);
      if (section.type === "project" && item.link) {
        lines.push(`链接：${item.linkLabel || item.link}`);
      }
      for (const line of htmlToLines(item.text)) {
        if (line.trim()) lines.push(line);
      }
    }
  }
  return lines;
}

/** 导出 Markdown（列表项转为 "- "） */
export function exportResumeMarkdown(resume: Resume) {
  const b = resume.basics;
  const lines: string[] = [];
  lines.push(`# ${b.name || "我的简历"}`);
  if (b.label) lines.push(``, `**${b.label}**`);
  const baseEntries = b.fieldOrder.filter(
    (f) =>
      f.visible &&
      f.key !== "name" &&
      f.key !== "label" &&
      f.key !== "summary" &&
      (b[f.key] ?? "") !== ""
  );
  const contact = [
    ...baseEntries.map((f) => b[f.key]),
    ...b.customFields.filter((c) => (c.visible ?? true) && c.value).map((c) => c.value),
  ].join(" | ");
  if (contact) lines.push(``, contact);
  if (b.summary) lines.push(``, `> ${b.summary}`);

  for (const section of resume.sections.filter((s) => s.visible ?? true)) {
    lines.push(``, `## ${section.title}`);
    for (const item of section.items.filter((i) => i.visible ?? true)) {
      const edu =
        section.type === "education"
          ? [item.major, item.degree, item.gpa ? `GPA ${item.gpa}` : ""].filter(Boolean).join(" · ")
          : "";
      const head = [item.heading, section.type === "education" ? edu : item.subheading]
        .filter(Boolean)
        .join(" · ");
      const dates = item.dates?.start
        ? `（${item.dates.start} ~ ${item.dates.end || "至今"}）`
        : "";
      if (head) lines.push(``, `### ${head}${dates}`);
      if (section.type === "project" && item.link) {
        lines.push(``, `链接：${item.linkLabel || item.link}`);
      }
      for (const line of htmlToLines(item.text)) {
        lines.push(line.startsWith("• ") ? `- ${line.slice(2)}` : line);
      }
    }
  }

  const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
  downloadBlob(blob, resumeFileName(resume, "md"), "text/markdown;charset=utf-8");
  void trackWorkspaceEvent("export_md");
  void trackEditorExportedSessionOnce();
}

/** 导出标准无水印 Word（.docx）文档 */
export async function exportResumeDocx(resume: Resume): Promise<{ filename: string; bytes: number }> {
  const { generateResumeDocxBlob } = await import("./exportDocx");
  const blob = await generateResumeDocxBlob(resume);
  const filename = resumeFileName(resume, "docx");
  downloadBlob(
    blob,
    filename,
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  );
  void trackWorkspaceEvent("export_docx");
  void trackEditorExportedSessionOnce();
  return { filename, bytes: blob.size };
}

export async function importResumeJSON(file: File): Promise<Resume> {
  const text = await file.text();
  const parsed = JSON.parse(text) as unknown;
  const external = parseExternalResume(parsed);
  if (external) {
    return external.resume;
  }

  const candidate =
    parsed && typeof parsed === "object" && "resume" in parsed
      ? (parsed as { resume: Resume }).resume
      : (parsed as Resume);

  if (
    !candidate ||
    typeof candidate !== "object" ||
    !("basics" in candidate) ||
    !("sections" in candidate) ||
    !Array.isArray(candidate.sections)
  ) {
    throw new Error("文件格式不正确：无法识别的简历数据");
  }
  return redactResumeSecrets(migrateResume(candidate));
}
