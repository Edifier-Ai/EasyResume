"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Sparkles, FileText, FileUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImportResumeDialog } from "@/components/editor/ImportResumeDialog";
import { useEditor } from "@/lib/store";
import { createSampleResume } from "@/lib/schema";
import { isDbUnavailable } from "@/lib/db";
import type { Resume } from "@/lib/types";

/** 判定一份简历是否为「空白」（新建后未填任何内容），用于决定是否弹 onboarding */
export function isResumeBlank(resume: Resume | null): boolean {
  if (!resume) return false;
  const b = resume.basics;
  const basicsEmpty =
    !b.name?.trim() &&
    !b.label?.trim() &&
    !b.email?.trim() &&
    !b.phone?.trim() &&
    !b.summary?.trim();
  const sectionsEmpty = resume.sections.every(
    (s) =>
      s.items.every(
        (i) =>
          !i.text?.trim() &&
          !i.heading?.trim() &&
          !i.subheading?.trim() &&
          !(i as { major?: string }).major?.trim()
      )
  );
  return basicsEmpty && sectionsEmpty;
}

/**
 * 新建空白简历的冷启动三选一（覆盖在编辑器上方，可随时关掉手动写）：
 * 从示例开始 / 空白开始 / 导入旧简历。
 */
export function EditorOnboarding() {
  const router = useRouter();
  const resume = useEditor((s) => s.resume);
  const setActive = useEditor((s) => s.setActive);
  const [dismissed, setDismissed] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!resume || dismissed || !isResumeBlank(resume)) return null;

  const handleSample = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const sample = createSampleResume();
      // 保留当前 id 覆盖这份空白简历，示例内容直接落进当前编辑器
      const merged: Resume = { ...sample, id: resume.id };
      setActive(merged);
      toast.success("已填入示例内容", { description: "随便改，改完就是你自己的" });
      setDismissed(true);
    } catch (err) {
      console.warn("[onboarding] 填示例失败", err);
      toast.error("示例没填上", {
        description: isDbUnavailable(err) ? "本地存储暂不可用，稍后再试" : "请重试",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="absolute inset-0 z-30 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm">
        <div className="relative w-full max-w-2xl rounded-2xl border border-border bg-card p-6 shadow-lg">
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="跳过，直接手动填写"
            className="absolute right-3 top-3 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
          <h2 className="text-center text-xl font-bold">这份简历，怎么开始？</h2>
          <p className="mt-1 text-center text-sm text-muted-foreground">
            三种方式任选，内容随时能改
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
                填一份真实示例，照着改成自己的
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
                粘贴文本或上传 PDF，自动识别结构
              </span>
            </button>
          </div>

          <div className="mt-5 text-center">
            <Button variant="ghost" size="sm" onClick={() => router.push("/dashboard")}>
              先回列表看看
            </Button>
          </div>
        </div>
      </div>

      {/* 导入走「新建一份简历」并跳转，不覆盖当前这份空白简历 */}
      <ImportResumeDialog open={importOpen} onOpenChange={setImportOpen} />
    </>
  );
}
