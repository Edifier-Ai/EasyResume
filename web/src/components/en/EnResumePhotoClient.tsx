"use client";

import { useEffect, useRef, useState } from "react";
import { Download, ImagePlus, Lock, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  processIdPhoto,
  type IdPhotoBackgroundId,
} from "@/lib/photo";
import { trackWorkspaceEvent } from "@/lib/workspaceEvents";
import { cn } from "@/lib/utils";

type GlobalPhotoPresetId = "us-2x2" | "eu-35x45" | "linkedin-square" | "asia-1inch";

const GLOBAL_PRESETS: ReadonlyArray<{
  id: GlobalPhotoPresetId;
  label: string;
  width: number;
  height: number;
}> = [
  { id: "us-2x2", label: "US 2×2 in (600×600)", width: 600, height: 600 },
  { id: "eu-35x45", label: "EU/UK 35×45 mm (413×531)", width: 413, height: 531 },
  { id: "linkedin-square", label: "LinkedIn 1:1 (400×400)", width: 400, height: 400 },
  { id: "asia-1inch", label: "1-Inch (295×413)", width: 295, height: 413 },
];

const BG_OPTIONS: ReadonlyArray<{ id: IdPhotoBackgroundId; label: string; dot?: string }> = [
  { id: "original", label: "Original" },
  { id: "white", label: "White", dot: "#FFFFFF" },
  { id: "blue", label: "Blue", dot: "#438EDB" },
  { id: "red", label: "Red", dot: "#D93025" },
  { id: "light-gray", label: "Light Gray", dot: "#F1F5F9" },
];

export function EnResumePhotoClient() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [presetId, setPresetId] = useState<GlobalPhotoPresetId>("us-2x2");
  const [background, setBackground] = useState<IdPhotoBackgroundId>("white");
  const [zoom, setZoom] = useState(1);
  const [offsetY, setOffsetY] = useState(0);
  const [tolerance, setTolerance] = useState(44);
  const [renderedKey, setRenderedKey] = useState("");
  const [error, setError] = useState<string | null>(null);

  const preset = GLOBAL_PRESETS.find((p) => p.id === presetId) ?? GLOBAL_PRESETS[0];
  const currentParamsKey = sourceUrl
    ? `${sourceUrl.slice(0, 32)}:${sourceUrl.length}:${presetId}:${background}:${zoom}:${offsetY}:${tolerance}`
    : "";
  const processing = Boolean(sourceUrl) && renderedKey !== currentParamsKey && !error;

  const handleSelectFile = (file: File) => {
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError("Please select a JPG, PNG, or WebP portrait photo.");
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => setError("Failed to read local image.");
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
      size: "square",
      customDimensions: { width: preset.width, height: preset.height },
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
          setError(err instanceof Error ? err.message : "Image processing failed.");
          setRenderedKey(targetKey);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [sourceUrl, preset.width, preset.height, background, zoom, offsetY, tolerance, currentParamsKey]);

  const handleDownload = () => {
    if (!previewUrl) return;
    const link = document.createElement("a");
    link.href = previewUrl;
    link.download = `id-photo-${presetId}-${background}.jpg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    void trackWorkspaceEvent("tool_photo_exported");
  };

  return (
    <div className="grid gap-6 rounded-2xl border border-border bg-card p-5 sm:p-6 lg:grid-cols-[1.05fr_1fr]">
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
            {/* eslint-disable-next-line @next/next/no-img-element -- local Canvas dataURL preview */}
            <img
              src={previewUrl}
              alt="Cropped headshot preview"
              className="mx-auto max-h-72 rounded-lg border border-border shadow-sm"
            />
            <p className="text-xs text-muted-foreground">
              Output: {preset.width} × {preset.height} px · Watermark-free JPEG
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button type="button" onClick={handleDownload} disabled={processing}>
                <Download className="size-4" /> Download JPG
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => inputRef.current?.click()}
              >
                <RefreshCw className="size-4" /> Change Photo
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3 py-8">
            <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ImagePlus className="size-6" />
            </div>
            <div className="text-sm font-semibold text-foreground">
              Select a front-facing portrait photo
            </div>
            <p className="mx-auto max-w-xs text-xs text-muted-foreground">
              Evenly lit plain backgrounds produce the cleanest edge transitions.
            </p>
            <Button type="button" onClick={() => inputRef.current?.click()}>
              Choose Local Photo
            </Button>
          </div>
        )}
        {error && <p className="mt-3 text-xs text-destructive">{error}</p>}
      </div>

      <div className="space-y-5">
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            1. Size Preset
          </div>
          <div className="grid grid-cols-2 gap-2">
            {GLOBAL_PRESETS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPresetId(item.id)}
                className={cn(
                  "rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors",
                  presetId === item.id
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-border bg-background text-muted-foreground hover:bg-muted/50"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            2. Background Color
          </div>
          <div className="flex flex-wrap gap-2">
            {BG_OPTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setBackground(item.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                  background === item.id
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-border bg-background text-muted-foreground hover:bg-muted/50"
                )}
              >
                {item.dot && (
                  <span
                    className="size-3 rounded-full border border-border"
                    style={{ backgroundColor: item.dot }}
                  />
                )}
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 border-t border-border pt-4">
          <label className="block space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="font-medium text-foreground">Zoom</span>
              <span className="tabular-nums text-muted-foreground">{zoom.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={1}
              max={2.4}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="w-full accent-primary"
            />
          </label>

          <label className="block space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="font-medium text-foreground">Vertical Position</span>
              <span className="tabular-nums text-muted-foreground">{Math.round(offsetY * 100)}%</span>
            </div>
            <input
              type="range"
              min={-0.6}
              max={0.6}
              step={0.05}
              value={offsetY}
              onChange={(e) => setOffsetY(Number(e.target.value))}
              className="w-full accent-primary"
            />
          </label>

          <label className="block space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="font-medium text-foreground">Background Edge Tolerance</span>
              <span className="tabular-nums text-muted-foreground">{tolerance}</span>
            </div>
            <input
              type="range"
              min={15}
              max={95}
              step={1}
              value={tolerance}
              onChange={(e) => setTolerance(Number(e.target.value))}
              className="w-full accent-primary"
            />
          </label>
        </div>

        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="size-3.5 text-primary" />
          100% browser Canvas processing. Your face photo never leaves your device.
        </p>
      </div>
    </div>
  );
}
