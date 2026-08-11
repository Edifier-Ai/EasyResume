import type { Resume } from "./types";
import { htmlToLines } from "./richtext";
import { migrateResume } from "./schema";
import { redactResumeSecrets } from "./backup";

/** 触发浏览器下载一个 Blob */
function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function resumeFileName(resume: Resume, ext: string): string {
  const name = resume.basics.name?.trim() || "未命名";
  return `${name}-简历.${ext}`;
}

/** E1.6 导出 JSON：符合本项目 Schema，可重新导入还原 */
export function exportResumeJSON(resume: Resume) {
  const payload = {
    $schema: "https://resume.esaylab.com/schema/resume-v1.json",
    exportedAt: new Date().toISOString(),
    resume: redactResumeSecrets(resume),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  downloadBlob(blob, resumeFileName(resume, "json"));
}

/** 导出 Markdown（列表项转为 "- "） */
export function exportResumeMarkdown(resume: Resume) {
  const b = resume.basics;
  const lines: string[] = [];
  lines.push(`# ${b.name || "未命名"}`);
  if (b.label) lines.push(``, `**${b.label}**`);
  const baseEntries = b.fieldOrder.filter(
    (f) => f.visible && f.key !== "name" && f.key !== "label" && f.key !== "summary" && (b[f.key] ?? "") !== ""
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
      if (section.type === "project" && item.link) lines.push(``, `链接：${item.linkLabel || item.link}`);
      for (const line of htmlToLines(item.text)) {
        lines.push(line.startsWith("• ") ? `- ${line.slice(2)}` : line);
      }
    }
  }

  const blob = new Blob([lines.join("\n")], { type: "text/markdown" });
  downloadBlob(blob, resumeFileName(resume, "md"));
}
export async function importResumeJSON(file: File): Promise<Resume> {
  const text = await file.text();
  const parsed = JSON.parse(text) as unknown;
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
