"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowRight,
  FileText,
  FileUp,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImportResumeDialog } from "@/components/editor/ImportResumeDialog";
import { SCREENING_FEATURE_NAME } from "@/lib/copy";
import { useSettings } from "@/lib/settings";
import { useEditor } from "@/lib/store";
import { createSampleResume } from "@/lib/schema";
import { deleteResumeLocalBundle, isDbUnavailable } from "@/lib/db";
import type { Resume } from "@/lib/types";

const ONBOARDING_DISMISS_ID = "editor-onboarding-3step";

/** 判定一份简历是否为空白草稿（未填写任何有效信息） */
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

interface EditorOnboardingProps {
  onOpenCheckup?: () => void;
}

/**
 * 3 步新手引导：1. 导入/填写简历 → 2. 本地体检 → 3. 5 种招聘视角首筛。
 * 支持一键跳转、从示例起步与跳过记忆。
 */
export function EditorOnboarding({ onOpenCheckup }: EditorOnboardingProps) {
  const router = useRouter();
  const resume = useEditor((s) => s.resume);
  const setActive = useEditor((s) => s.setActive);
  const dismissedBanners = useSettings((s) => s.dismissedBanners);
  const dismissBanner = useSettings((s) => s.dismissBanner);

  const [dismissed, setDismissed] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [busy, setBusy] = useState(false);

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

  const permanentlySkipped = dismissedBanners.includes(ONBOARDING_DISMISS_ID);
  const visible = Boolean(
    resume &&
      !dismissed &&
      !skippedByDashboard &&
      !permanentlySkipped &&
      isResumeBlank(resume)
  );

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

  const handleJumpToCheckup = () => {
    setDismissed(true);
    onOpenCheckup?.();
  };

  const handleSkipForever = () => {
    dismissBanner(ONBOARDING_DISMISS_ID);
    setDismissed(true);
  };

  const handleBackToList = async () => {
    if (busy) return;
    setBusy(true);
    try {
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
        <div className="relative max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-card p-5 shadow-lg sm:p-6">
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="跳过引导，直接手动填写"
            className="absolute right-3 top-3 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>

          <h2 id="editor-onboarding-title" className="text-center text-lg font-bold sm:text-xl">
            3 步完成一份好简历
          </h2>

          {/* 3 步流程概览 */}
          <ol className="mt-5 grid gap-3 sm:grid-cols-3">
            <li className="flex flex-col rounded-xl border border-primary/40 bg-primary/[0.04] p-3.5">
              <div className="flex items-center gap-2">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                  1
                </span>
                <span className="text-sm font-semibold">导入或填写简历</span>
              </div>
              <div className="mt-3 flex flex-col gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  className="h-8 justify-start text-xs"
                  onClick={() => setImportOpen(true)}
                  disabled={busy}
                >
                  <FileUp className="size-3.5" /> 导入旧简历
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 justify-start text-xs"
                  onClick={() => void handleSample()}
                  disabled={busy}
                >
                  <Sparkles className="size-3.5 text-primary" /> 从示例开始
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-8 justify-start text-xs"
                  onClick={() => setDismissed(true)}
                >
                  <FileText className="size-3.5" /> 空白直接填写
                </Button>
              </div>
            </li>

            <li className="flex flex-col justify-between rounded-xl border border-border bg-background/70 p-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">
                    2
                  </span>
                  <span className="text-sm font-semibold">本地体检</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  实时核查七维分数、ATS 兼容与岗位关键词覆盖。
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="mt-3 h-8 w-full justify-between text-xs"
                onClick={handleJumpToCheckup}
              >
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="size-3.5 text-primary" /> 打开体检面板
                </span>
                <ArrowRight className="size-3.5" />
              </Button>
            </li>

            <li className="flex flex-col justify-between rounded-xl border border-border bg-background/70 p-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">
                    3
                  </span>
                  <span className="text-sm font-semibold">{SCREENING_FEATURE_NAME}</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  按不同招聘视角模拟首筛并演练追问，支持无密钥预览。
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="mt-3 h-8 w-full justify-between text-xs"
                onClick={handleJumpToCheckup}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Users className="size-3.5 text-primary" /> 前往首筛入口
                </span>
                <ArrowRight className="size-3.5" />
              </Button>
            </li>
          </ol>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-xs text-muted-foreground"
              onClick={handleSkipForever}
            >
              跳过且不再提示
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-xs"
              onClick={() => void handleBackToList()}
              disabled={busy}
            >
              先回列表看看
            </Button>
          </div>
        </div>
      </div>

      <ImportResumeDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        targetResume={resume}
        reuseDraft
      />
    </>
  );
}
