import type { Resume } from "./types";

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
    $schema: "https://easyresume.app/schema/resume-v1.json",
    exportedAt: new Date().toISOString(),
    resume,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  downloadBlob(blob, resumeFileName(resume, "json"));
}

/** 导入 JSON：兼容带 wrapper 与裸 resume 两种格式 */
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
  return candidate;
}
