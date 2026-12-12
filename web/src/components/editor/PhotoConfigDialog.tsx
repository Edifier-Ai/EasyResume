"use client";

/* eslint-disable @next/next/no-img-element -- Local data-URL previews must mirror print cropping exactly. */

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useEditor } from "@/lib/store";
import { urlToPhotoDataUrl } from "@/lib/photo";
import type { PhotoAspectRatio, PhotoBorderRadius } from "@/lib/types";
import { cn } from "@/lib/utils";

const RATIOS: { id: PhotoAspectRatio; label: string; mult: number }[] = [
  { id: "1:1", label: "1:1 正方形", mult: 1 },
  { id: "4:3", label: "4:3 横版", mult: 3 / 4 },
  { id: "3:4", label: "3:4 竖版", mult: 4 / 3 },
  { id: "16:9", label: "16:9 宽屏", mult: 9 / 16 },
  { id: "custom", label: "自定义", mult: 1 },
];

const RADII: { id: PhotoBorderRadius; label: string }[] = [
  { id: "none", label: "无" },
  { id: "medium", label: "中等" },
  { id: "full", label: "圆形" },
  { id: "custom", label: "自定义" },
];

const clampDim = (v: number) => Math.min(200, Math.max(24, Math.round(v)));

/** 数字输入：使用原生草稿态，失焦/回车提交，避免输入过程中被钳制。 */
function DimInput({
  label,
  value,
  onCommit,
}: {
  label: string;
  value: number;
  onCommit: (v: number) => void;
}) {
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input
        type="number"
        min={24}
        max={200}
        key={`${label}-${value}`}
        defaultValue={value}
        onBlur={(event) => {
          const raw = event.currentTarget.value;
          const n = Number(raw);
          if (raw.trim() !== "" && !Number.isNaN(n)) onCommit(n);
          else event.currentTarget.value = String(value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        className="h-8 text-sm"
      />
    </div>
  );
}

/** 头像设置：尺寸 / 宽高比 / 圆角 / 在线链接（对齐 Magic Resume 头像设置抽屉） */
export function PhotoConfigDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const photo = useEditor((s) => s.resume?.basics.photo);
  const config = useEditor((s) => s.resume?.basics.photoConfig);
  const setPhoto = useEditor((s) => s.setPhoto);
  const setPhotoConfig = useEditor((s) => s.setPhotoConfig);
  const [url, setUrl] = useState("");
  const [loadingUrl, setLoadingUrl] = useState(false);
  if (!config) return null;

  const ratio = RATIOS.find((r) => r.id === config.aspectRatio) ?? RATIOS[0];

  /** 比例锁定下由宽推高，双向钳制 24–200 且保证比例成立 */
  const fitWith = (mult: number, w: number) => {
    let width = clampDim(w);
    let height = Math.round(width * mult);
    if (height > 200) {
      height = 200;
      width = Math.round(200 / mult);
    }
    if (height < 24) {
      height = 24;
      width = Math.round(24 / mult);
    }
    return { width, height };
  };
  const changeWidth = (w: number) =>
    setPhotoConfig(
      config.aspectRatio === "custom" ? { width: clampDim(w) } : fitWith(ratio.mult, w)
    );
  const changeHeight = (h: number) =>
    setPhotoConfig(
      config.aspectRatio === "custom"
        ? { height: clampDim(h) }
        : fitWith(ratio.mult, Math.round(clampDim(h) / ratio.mult))
    );
  const changeRatio = (id: PhotoAspectRatio) => {
    const next = RATIOS.find((r) => r.id === id)!;
    setPhotoConfig(
      id === "custom"
        ? { aspectRatio: id }
        : { aspectRatio: id, ...fitWith(next.mult, config.width) }
    );
  };
  const borderRadiusValue =
    config.borderRadius === "medium"
      ? 8
      : config.borderRadius === "full"
        ? 9999
        : config.borderRadius === "custom"
          ? config.customBorderRadius
          : 0;

  const loadUrl = async () => {
    const v = url.trim();
    if (!/^https?:\/\//.test(v)) {
      toast.error("请输入 http(s) 图片链接");
      return;
    }
    setLoadingUrl(true);
    try {
      const dataUrl = await urlToPhotoDataUrl(v);
      setPhoto(dataUrl);
      setUrl("");
      toast.success("已转换为本地头像，离线预览与 PDF 导出均可用");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "该图片不支持跨域读取或格式受限，请保存后直接本地上传"
      );
    } finally {
      setLoadingUrl(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>头像设置</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center gap-3">
            {photo ? (
              <img
                src={photo}
                alt="头像预览"
                className="object-cover ring-1 ring-border"
                style={{
                  width: config.width / 2,
                  height: config.height / 2,
                  borderRadius: borderRadiusValue / 2,
                }}
              />
            ) : (
              <div className="flex items-center justify-center rounded border border-dashed border-border text-xs text-muted-foreground" style={{ width: 60, height: 72 }}>
                无头像
              </div>
            )}
            <div className="flex-1 space-y-1">
              <Label className="text-xs text-muted-foreground">在线图片链接（自动转存本地）</Label>
              <div className="flex gap-1.5">
                <Input
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://… 图片链接"
                  className="h-8 text-xs"
                  disabled={loadingUrl}
                />
                <Button variant="outline" size="sm" onClick={() => void loadUrl()} disabled={loadingUrl}>
                  {loadingUrl ? "转换中…" : "使用"}
                </Button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <DimInput label="尺寸（宽）" value={config.width} onCommit={changeWidth} />
            <DimInput label="尺寸（高）" value={config.height} onCommit={changeHeight} />
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">宽高比</Label>
            <div className="flex flex-wrap gap-1.5">
              {RATIOS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => changeRatio(r.id)}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-xs transition-colors",
                    config.aspectRatio === r.id
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border hover:border-primary/50"
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">圆角</Label>
            <div className="flex flex-wrap items-center gap-1.5">
              {RADII.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setPhotoConfig({ borderRadius: r.id })}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-xs transition-colors",
                    config.borderRadius === r.id
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border hover:border-primary/50"
                  )}
                >
                  {r.label}
                </button>
              ))}
              {config.borderRadius === "custom" && (
                <Input
                  type="number"
                  min={0}
                  max={Math.min(config.width, config.height) / 2}
                  value={config.customBorderRadius}
                  onChange={(e) =>
                    setPhotoConfig({ customBorderRadius: Number(e.target.value) })
                  }
                  className="h-7 w-20 text-xs"
                />
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
