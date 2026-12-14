"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Download, ImagePlus, Lock, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ID_PHOTO_BACKGROUNDS,
  ID_PHOTO_SIZES,
  processIdPhoto,
  type IdPhotoBackgroundId,
  type IdPhotoSizeId,
} from "@/lib/photo";
import { trackWorkspaceEvent } from "@/lib/workspaceEvents";
import { cn } from "@/lib/utils";

const SIZE_LIST = Object.values(ID_PHOTO_SIZES);
const BG_LIST = Object.values(ID_PHOTO_BACKGROUNDS);

export function ResumePhotoToolClient() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [size, setSize] = useState<IdPhotoSizeId>("one-inch");
  const [background, setBackground] = useState<IdPhotoBackgroundId>("white");
  const [zoom, setZoom] = useState(1);
  const [offsetY, setOffsetY] = useState(0);
  const [tolerance, setTolerance] = useState(44);
  const [renderedKey, setRenderedKey] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const currentParamsKey = sourceUrl
    ? `${sourceUrl.slice(0, 32)}:${sourceUrl.length}:${size}:${background}:${zoom}:${offsetY}:${tolerance}`
    : "";
  const processing = Boolean(sourceUrl) && renderedKey !== currentParamsKey && !error;

  const handleSelectFile = (file: File) => {
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError("请选择 JPG、PNG 或 WebP 格式的照片文件。");
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => setError("读取本地图片失败，请重试。");
    reader.onload = () => {
      setSourceUrl(String(reader.result));
      setZoom(1);
      setOffsetY(0);
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (!sourceUrl) return;
    let cancelled = false;
    const targetKey = currentParamsKey;

    void processIdPhoto(sourceUrl, {
      size,
      background,
      zoom,
      offsetY,
      tolerance,
      quality: 0.92,
    })
      .then((result) => {
        if (!cancelled) {
          setError(null);
          setPreviewUrl(result);
          setRenderedKey(targetKey);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "图片处理失败，请更换照片重试。");
          setRenderedKey(targetKey);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [sourceUrl, size, background, zoom, offsetY, tolerance, currentParamsKey]);

  const handleDownload = () => {
    if (!previewUrl) return;
    const link = document.createElement("a");
    link.href = previewUrl;
    link.download = `resume-id-photo-${size}-${background}.jpg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    void trackWorkspaceEvent("tool_photo_exported");
  };

  const currentSpec = ID_PHOTO_SIZES[size];

  return (
    <div className="grid gap-6 rounded-2xl border border-border bg-card p-5 sm:p-6 lg:grid-cols-[1.05fr_1fr]">
      {/* 左侧预览与上传 */}
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/25 p-6 text-center">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleSelectFile(file);
            e.target.value = "";
          }}
        />
        {previewUrl ? (
          <div className="space-y-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- Canvas 生成的本地 dataURL 实时预览 */}
            <img
              src={previewUrl}
              alt="裁剪换底后的简历证件照预览"
              className="mx-auto max-h-72 rounded-lg border border-border shadow-sm"
            />
            <p className="text-xs text-muted-foreground">
              当前输出：{currentSpec.label} · {ID_PHOTO_BACKGROUNDS[background].label}
              {processing ? "（更新中…）" : ""}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
                <RefreshCw className="size-3.5" /> 换一张照片
              </Button>
              <Button type="button" size="sm" onClick={handleDownload}>
                <Download className="size-3.5" /> 免费无水印下载 JPG
              </Button>
            </div>
          </div>
        ) : (
          <div className="max-w-xs space-y-3 py-6">
            <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <ImagePlus className="size-6" />
            </span>
            <p className="text-base font-semibold">选择半身正面照片开始处理</p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              建议选择背景颜色较均匀的正面照片，换白底、蓝底或红底时边缘过渡更干净。
            </p>
            <Button type="button" onClick={() => inputRef.current?.click()} className="mt-2">
              <ImagePlus className="size-4" /> 上传本地照片
            </Button>
          </div>
        )}
        {error && <p className="mt-3 text-xs text-destructive">{error}</p>}
      </div>

      {/* 右侧参数调节 */}
      <div className="space-y-5">
        <div>
          <p className="text-sm font-semibold">1. 选择证件照尺寸</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {SIZE_LIST.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSize(item.id)}
                className={cn(
                  "rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors",
                  size === item.id
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-sm font-semibold">2. 一键切换背景底色</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {BG_LIST.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setBackground(item.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                  background === item.id
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
                )}
              >
                {item.hex ? (
                  <span
                    className="size-3 rounded-full border border-border"
                    style={{ backgroundColor: item.hex }}
                    aria-hidden
                  />
                ) : null}
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 border-t border-border pt-4">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">画面缩放</span>
              <span className="font-mono text-muted-foreground">{zoom.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={1}
              max={2.4}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="w-full accent-primary"
              aria-label="画面缩放倍率"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">上下位置微调</span>
              <span className="font-mono text-muted-foreground">{Math.round(offsetY * 100)}%</span>
            </div>
            <input
              type="range"
              min={-0.6}
              max={0.6}
              step={0.05}
              value={offsetY}
              onChange={(e) => setOffsetY(Number(e.target.value))}
              className="w-full accent-primary"
              aria-label="上下位置微调"
            />
          </div>

          {background !== "original" && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium">换底抠图容差（边缘发灰可略调大）</span>
                <span className="font-mono text-muted-foreground">{tolerance}</span>
              </div>
              <input
                type="range"
                min={20}
                max={90}
                step={2}
                value={tolerance}
                onChange={(e) => setTolerance(Number(e.target.value))}
                className="w-full accent-primary"
                aria-label="背景换色容差"
              />
            </div>
          )}
        </div>

        <div className="space-y-2 border-t border-border pt-4">
          <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Lock className="size-3.5 shrink-0" aria-hidden />
            纯浏览器本地画布处理，照片不上传服务器，下载无水印。
          </p>
          <Button variant="outline" asChild className="w-full">
            <Link href="/dashboard">
              进入编辑器直接制作并放进简历 <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
