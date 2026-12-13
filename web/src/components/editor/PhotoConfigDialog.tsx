"use client";

/* eslint-disable @next/next/no-img-element -- Local data-URL previews must mirror print cropping exactly. */

import { useEffect, useRef, useState } from "react";
import { Check, Loader2, RotateCcw, Upload } from "lucide-react";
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
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useEditor } from "@/lib/store";
import {
  fileToPhotoDataUrl,
  ID_PHOTO_BACKGROUNDS,
  ID_PHOTO_SIZES,
  processIdPhoto,
  urlToPhotoDataUrl,
  type IdPhotoBackgroundId,
  type IdPhotoSizeId,
} from "@/lib/photo";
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

const ID_SIZE_LIST = Object.values(ID_PHOTO_SIZES);
const ID_BG_LIST = Object.values(ID_PHOTO_BACKGROUNDS);

const clampDim = (v: number) => Math.min(200, Math.max(24, Math.round(v)));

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

/** 头像与证件照设置：支持一寸/二寸/1:1 裁剪换底，以及显示尺寸/宽高比/圆角/在线链接转存 */
export function PhotoConfigDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const photo = useEditor((s) => s.resume?.basics.photo);
  const config = useEditor((s) => s.resume?.basics.photoConfig);
  const setPhoto = useEditor((s) => s.setPhoto);
  const setPhotoConfig = useEditor((s) => s.setPhotoConfig);

  const [tab, setTab] = useState<"id-photo" | "style">("id-photo");
  const [url, setUrl] = useState("");
  const [loadingUrl, setLoadingUrl] = useState(false);

  // 证件照裁剪与换底状态
  const [localSource, setLocalSource] = useState<string | null>(null);
  const [sizeId, setSizeId] = useState<IdPhotoSizeId>("one-inch");
  const [backgroundId, setBackgroundId] = useState<IdPhotoBackgroundId>("original");
  const [zoom, setZoom] = useState(1);
  const [offsetY, setOffsetY] = useState(0);
  const [previewState, setPreviewState] = useState<{
    key: string;
    url: string | null;
    error: string | null;
  } | null>(null);
  const uploadRef = useRef<HTMLInputElement>(null);

  const activeSource = localSource ?? photo ?? null;
  const processKey = activeSource
    ? `${activeSource.slice(0, 64)}:${activeSource.length}:${sizeId}:${backgroundId}:${zoom}:${offsetY}`
    : "";
  const processing = Boolean(
    open && tab === "id-photo" && activeSource && previewState?.key !== processKey
  );
  const previewUrl = previewState?.key === processKey ? previewState.url : null;
  const processError = previewState?.key === processKey ? previewState.error : null;

  useEffect(() => {
    if (!open || tab !== "id-photo" || !activeSource) return;
    let cancelled = false;
    void processIdPhoto(activeSource, {
      size: sizeId,
      background: backgroundId,
      zoom,
      offsetY,
    })
      .then((resultUrl) => {
        if (!cancelled) {
          setPreviewState({ key: processKey, url: resultUrl, error: null });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setPreviewState({
            key: processKey,
            url: null,
            error: err instanceof Error ? err.message : "证件照处理失败，请重试",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeSource, backgroundId, offsetY, open, processKey, sizeId, tab, zoom]);

  if (!config) return null;

  const ratio = RATIOS.find((r) => r.id === config.aspectRatio) ?? RATIOS[0];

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
      setLocalSource(dataUrl);
      setUrl("");
      toast.success("已保存为本地头像");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "无法直接读取该链接图片，请保存到本地后上传"
      );
    } finally {
      setLoadingUrl(false);
    }
  };

  const handleUploadLocal = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const dataUrl = await fileToPhotoDataUrl(file, 960);
      setLocalSource(dataUrl);
      if (!photo) setPhoto(dataUrl);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "图片读取失败");
    }
  };

  const handleApplyIdPhoto = () => {
    if (!previewUrl) return;
    setPhoto(previewUrl);
    setLocalSource(null);
    const nextRatio: PhotoAspectRatio = sizeId === "square" ? "1:1" : "3:4";
    const mult = nextRatio === "1:1" ? 1 : 4 / 3;
    setPhotoConfig({
      visible: true,
      aspectRatio: nextRatio,
      ...fitWith(mult, config.width),
    });
    toast.success("证件照裁剪与换底已应用");
    onOpenChange(false);
  };

  const handleResetCrop = () => {
    setSizeId("one-inch");
    setBackgroundId("original");
    setZoom(1);
    setOffsetY(0);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setLocalSource(null);
        onOpenChange(next);
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg"
      >
        <DialogHeader>
          <DialogTitle>证件照与头像设置</DialogTitle>
        </DialogHeader>

        <Tabs value={tab} onValueChange={(v) => setTab(v as "id-photo" | "style")}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="id-photo">裁剪与换底</TabsTrigger>
            <TabsTrigger value="style">尺寸与样式</TabsTrigger>
          </TabsList>

          <TabsContent value="id-photo" className="mt-4 space-y-4">
            <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-muted/25 p-3 sm:flex-row sm:items-start">
              <div className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-background shadow-2xs"
                style={{
                  width: sizeId === "square" ? 104 : 88,
                  height: sizeId === "square" ? 104 : 123,
                }}
              >
                {previewUrl || activeSource ? (
                  <img
                    src={previewUrl ?? activeSource ?? undefined}
                    alt="证件照处理预览"
                    className="size-full object-cover"
                  />
                ) : (
                  <span className="px-2 text-center text-xs text-muted-foreground">
                    请上传照片
                  </span>
                )}
                {processing && (
                  <span className="absolute inset-0 flex items-center justify-center bg-background/60 backdrop-blur-[1px]">
                    <Loader2 className="size-5 animate-spin text-primary" />
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => uploadRef.current?.click()}
                  >
                    <Upload className="size-3.5" />
                    {activeSource ? "更换照片" : "上传本地照片"}
                  </Button>
                  {activeSource && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={handleResetCrop}
                    >
                      <RotateCcw className="size-3.5" /> 重置
                    </Button>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  裁剪与换底均在当前浏览器完成，照片不上传服务器。
                </p>
                {processError && (
                  <p role="alert" className="text-xs text-destructive">
                    {processError}
                  </p>
                )}
              </div>
              <input
                ref={uploadRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleUploadLocal}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">证件照尺寸</Label>
              <div className="flex flex-wrap gap-1.5">
                {ID_SIZE_LIST.map((spec) => (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => setSizeId(spec.id)}
                    aria-pressed={sizeId === spec.id}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-xs transition-colors",
                      sizeId === spec.id
                        ? "border-primary bg-primary/10 font-medium text-primary"
                        : "border-border hover:border-primary/50"
                    )}
                  >
                    {spec.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">背景底色</Label>
              <div className="flex flex-wrap gap-1.5">
                {ID_BG_LIST.map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => setBackgroundId(bg.id)}
                    aria-pressed={backgroundId === bg.id}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors",
                      backgroundId === bg.id
                        ? "border-primary bg-primary/10 font-medium text-primary"
                        : "border-border hover:border-primary/50"
                    )}
                  >
                    {bg.hex ? (
                      <span
                        className="size-3 shrink-0 rounded-full ring-1 ring-border"
                        style={{ backgroundColor: bg.hex }}
                        aria-hidden
                      />
                    ) : null}
                    <span>{bg.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {activeSource && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <Label className="text-xs text-muted-foreground">画面缩放</Label>
                    <span className="tabular-nums text-muted-foreground">
                      {zoom.toFixed(1)}×
                    </span>
                  </div>
                  <Slider
                    value={[zoom]}
                    min={1}
                    max={2.5}
                    step={0.1}
                    aria-label="画面缩放"
                    onValueChange={([v]) => setZoom(v)}
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <Label className="text-xs text-muted-foreground">上下位置</Label>
                    <span className="tabular-nums text-muted-foreground">
                      {offsetY === 0 ? "居中" : offsetY > 0 ? "偏下" : "偏上"}
                    </span>
                  </div>
                  <Slider
                    value={[offsetY]}
                    min={-1}
                    max={1}
                    step={0.1}
                    aria-label="上下位置"
                    onValueChange={([v]) => setOffsetY(v)}
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-border/60 pt-3">
              <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                取消
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleApplyIdPhoto}
                disabled={!previewUrl || processing}
              >
                <Check className="size-3.5" /> 应用到简历
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="style" className="mt-4 space-y-4">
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
                <div
                  className="flex items-center justify-center rounded border border-dashed border-border text-xs text-muted-foreground"
                  style={{ width: 60, height: 72 }}
                >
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
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void loadUrl()}
                    disabled={loadingUrl}
                  >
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
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
