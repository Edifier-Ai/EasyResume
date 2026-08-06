"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link2, Image as ImageIcon, Loader2, Check } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useScreening } from "@/lib/screening";
import {
  buildShareSnapshot,
  publishShare,
  shareUrl,
  copyToClipboard,
  generateShareImage,
} from "@/lib/share";
import type { Resume } from "@/lib/types";

export function ShareDialog({
  resume,
  open,
  onOpenChange,
}: {
  resume: Resume;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const report = useScreening((s) => s.report);
  const [url, setUrl] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [generatingImg, setGeneratingImg] = useState(false);

  // 打开时生成脱敏快照并发布
  useEffect(() => {
    if (!open || !report) return;
    let cancelled = false;
    setPublishing(true);
    setUrl(null);
    (async () => {
      try {
        const snapshot = buildShareSnapshot(report, resume);
        const code = await publishShare(snapshot);
        if (!cancelled) setUrl(shareUrl(code));
      } catch (err) {
        console.error(err);
        if (!cancelled) toast.error("生成分享链接失败");
      } finally {
        if (!cancelled) setPublishing(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, report, resume]);

  const handleCopy = async () => {
    if (!url) return;
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopied(true);
      toast.success("链接已复制");
      setTimeout(() => setCopied(false), 1600);
    } else {
      toast.error("复制失败，请手动复制");
    }
  };

  const handleDownloadImage = async () => {
    if (!report) return;
    try {
      setGeneratingImg(true);
      const snapshot = buildShareSnapshot(report, resume);
      const blob = await generateShareImage(snapshot);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "easy-resume-首筛报告.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      toast.success("分享图已生成");
    } catch (err) {
      console.error(err);
      toast.error("生成分享图失败");
    } finally {
      setGeneratingImg(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>分享首筛报告</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          分享页只含各 HR 的评语、关键词与分数，
          <span className="text-warning">不含你的简历正文与姓名</span>。
        </p>

        {publishing && (
          <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> 正在生成脱敏快照…
          </div>
        )}

        {url && (
          <div className="space-y-3">
            <div className="flex gap-2">
              <Input value={url} readOnly onFocus={(e) => e.target.select()} className="text-sm" />
              <Button onClick={handleCopy} variant="secondary" size="icon" aria-label="复制链接">
                {copied ? <Check className="size-4 text-emerald-500" /> : <Link2 className="size-4" />}
              </Button>
            </div>
            <Button onClick={handleDownloadImage} variant="outline" className="w-full" disabled={generatingImg}>
              {generatingImg ? <Loader2 className="size-4 animate-spin" /> : <ImageIcon className="size-4" />}
              生成分享图（发朋友圈 / 社群）
            </Button>
            <p className="text-xs text-muted-foreground">快照 30 天后自动删除。</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
