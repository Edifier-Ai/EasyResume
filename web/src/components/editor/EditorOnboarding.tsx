"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Sparkles, FileText, FileUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImportResumeDialog } from "@/components/editor/ImportResumeDialog";
import { useEditor } from "@/lib/store";
import { createSampleResume } from "@/lib/schema";
import { deleteResumeLocalBundle, isDbUnavailable } from "@/lib/db";
import type { Resume } from "@/lib/types";

/** 判定一份简历是否为「空白」（新建后未填任何内容），覆盖照片、自定义字段、GitHub、证书图等全部字段 */
export function isResumeBlank(resume: Resume | null): boolean {
  if (!resume) return false;
  const b = resume.basics;
  const basicsEmpty =
    !b.name?.trim() &&
    !b.label?.trim() &&
    !b.email?.trim() &&
    !b.phone?.trim() &&
    !b.location?.trim() &&
    !b.url?.trim() &&
    !b.status?.trim() &&
    !b.birthDate?.trim() &&
    !b.summary?.trim() &&
    !b.photo?.trim() &&
    !b.githubUsername?.trim() &&
    (b.customFields ?? []).every((f) => !f.label?.trim() && !f.value?.trim());
  const sectionsEmpty = resume.sections.every((s) =>
    s.items.every(
      (i) =>
        !i.text?.replace(/<[^>]+>/g, "").trim() &&
        !i.heading?.trim() &&
        !i.subheading?.trim() &&
        !i.major?.trim() &&
        !i.degree?.trim() &&
        !i.gpa?.trim() &&
        !i.link?.trim() &&
        !i.photoUrl?.trim() &&
        !i.dates?.start?.trim() &&
        !i.dates?.end?.trim()
    )
  );
  return basicsEmpty && sectionsEmpty;
}

/**
 * 空白简历的冷启动三选一：
 * - 若用户已在 Dashboard 新建弹窗选好了起步方式（er:skip-onboarding），不再二次弹窗打断；
 * - 从示例开始保留已选模板；
 * - 导入旧简历直接复用当前空白草稿 ID 与已选模板，不留孤儿空白简历；
 * - 点击「先回列表看看」自动清理未填写的孤儿空白草稿；
 * - 支持 role="dialog"、aria-modal 与 Escape 关闭。
 */
export function EditorOnboarding() {
  const router = useRouter();
  const resume = useEditor((s) => s.resume);
  const setActive = useEditor((s) => s.setActive);
  const [dismissed, setDismissed] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  // 如果是从合并后的 Dashboard 新建弹窗进入，直接跳过二次弹窗
  const [skippedByDashboard] = useState(() => {
    if (typeof window === "undefined" || !resume) return false;
    try {
      const skippedId = window.sessionStorage.getItem("er:skip-onboarding");
      if (skippedId === resume.id) {
        window.sessionStorage.removeItem("er:skip-onboarding");
        return true;
      }
    } catch {
      // ignore
    }
    return false;
  });

  const visible = Boolean(resume && !dismissed && !skippedByDashboard && isResumeBlank(resume));

  useEffect(() => {
    if (!visible || importOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setDismissed(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visible, importOpen]);

  if (!visible || !resume) return null;

  const handleSample = async () => {
    if (busy) return;
    setBusy(true);
    try {
      // 保留用户刚选好的模板，不强制覆盖成 classic
      const sample = createSampleResume(resume.meta.templateId);
      const merged: Resume = {
        ...sample,
        id: resume.id,
        meta: {
          ...sample.meta,
          templateId: resume.meta.templateId,
          title: resume.meta.title || sample.meta.title,
        },
      };
      setActive(merged);
      toast.success("已填入示例内容（保留当前模板）", {
        description: "可直接在示例上修改，或点顶部「清空示例」重置",
      });
      setDismissed(true);
    } catch (err) {
      console.warn("[onboarding] 填示例失败", err);
      toast.error("示例加载失败", {
        description: isDbUnavailable(err) ? "本地存储暂不可用，稍后再试" : "请重试",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleBackToList = async () => {
    if (busy) return;
    setBusy(true);
    try {
      // 离开未填写的空白草稿时自动清理，避免列表残留孤儿「未命名简历」
      if (isResumeBlank(resume)) {
        await deleteResumeLocalBundle(resume.id).catch(() => {});
      }
    } finally {
      setBusy(false);
      router.push("/dashboard");
    }
  };

  return (
    <>
      <div
        className="absolute inset-0 z-30 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="editor-onboarding-title"
      >
        <div className="relative w-full max-w-2xl rounded-2xl border border-border bg-card p-6 shadow-lg">
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="跳过，直接手动填写"
            className="absolute right-3 top-3 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
          <h2 id="editor-onboarding-title" className="text-center text-xl font-bold">
            这份简历，怎么开始？
          </h2>
          <p className="mt-1 text-center text-sm text-muted-foreground">
            已为你保留所选模板，按 Escape 或点右上角可直接从零填写
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={handleSample}
              disabled={busy}
              className="flex flex-col items-start gap-2 rounded-xl border border-border p-4 text-left transition-colors hover:border-primary hover:bg-primary/5"
            >
              <Sparkles className="size-6 text-primary" aria-hidden />
              <span className="font-medium">从示例开始</span>
              <span className="text-xs text-muted-foreground">
                保留当前模板并填入真实示例，支持一键清空
              </span>
            </button>

            <button
              type="button"
              onClick={() => setDismissed(true)}
              className="flex flex-col items-start gap-2 rounded-xl border border-border p-4 text-left transition-colors hover:border-primary hover:bg-primary/5"
            >
              <FileText className="size-6 text-primary" aria-hidden />
              <span className="font-medium">空白开始</span>
              <span className="text-xs text-muted-foreground">
                从零写起，模块都已备好
              </span>
            </button>

            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="flex flex-col items-start gap-2 rounded-xl border border-border p-4 text-left transition-colors hover:border-primary hover:bg-primary/5"
            >
              <FileUp className="size-6 text-primary" aria-hidden />
              <span className="font-medium">导入旧简历</span>
              <span className="text-xs text-muted-foreground">
                粘贴文本、上传 PDF 或 JSON，直接填入当前草稿
              </span>
            </button>
          </div>

          <div className="mt-5 text-center">
            <Button variant="ghost" size="sm" onClick={() => void handleBackToList()} disabled={busy}>
              先回列表看看
            </Button>
          </div>
        </div>
      </div>

      {/* 复用当前空白草稿 ID 与模板，不留孤儿空白简历 */}
      <ImportResumeDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        targetResume={resume}
        reuseDraft
      />
    </>
  );
}
