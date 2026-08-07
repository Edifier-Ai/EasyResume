"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { Camera, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useEditor } from "@/lib/store";
import { fileToPhotoDataUrl } from "@/lib/photo";

/** 基本信息（E1.1 的"基本信息"分区）：照片 / 姓名 / 意向 / 联系方式 / 简介 */
export function BasicsEditor() {
  const basics = useEditor((s) => s.resume?.basics);
  const updateBasics = useEditor((s) => s.updateBasics);
  const setPhoto = useEditor((s) => s.setPhoto);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  if (!basics) return null;

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      setUploading(true);
      const dataUrl = await fileToPhotoDataUrl(file);
      setPhoto(dataUrl);
      toast.success("证件照已添加");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "图片处理失败");
    } finally {
      setUploading(false);
    }
  };

  return (
    <section className="rounded-xl border border-border bg-card/50 p-3">
      <h2 className="mb-3 text-sm font-semibold">基本信息</h2>

      {/* 证件照 */}
      <div className="mb-3 flex items-center gap-3">
        {basics.photo ? (
          <img
            src={basics.photo}
            alt="证件照"
            className="size-16 rounded-md object-cover ring-1 ring-border"
          />
        ) : (
          <div className="flex size-16 items-center justify-center rounded-md border border-dashed border-border text-muted-foreground">
            <Camera className="size-5" />
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <div className="flex gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
            >
              {uploading ? "处理中…" : basics.photo ? "更换照片" : "上传证件照"}
            </Button>
            {basics.photo && (
              <Button variant="ghost" size="icon" onClick={() => setPhoto(undefined)} aria-label="移除照片">
                <Trash2 className="size-4 text-destructive" />
              </Button>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground">照片只存在本地，可选择不放</p>
        </div>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhoto} />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">姓名</Label>
          <Input
            value={basics.name}
            onChange={(e) => updateBasics({ name: e.target.value })}
            placeholder="你的姓名"
            className="h-8 text-sm"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">求职意向</Label>
          <Input
            value={basics.label}
            onChange={(e) => updateBasics({ label: e.target.value })}
            placeholder="例：前端工程师"
            className="h-8 text-sm"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">邮箱</Label>
          <Input
            value={basics.email}
            onChange={(e) => updateBasics({ email: e.target.value })}
            placeholder="you@example.com"
            className="h-8 text-sm"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">电话</Label>
          <Input
            value={basics.phone}
            onChange={(e) => updateBasics({ phone: e.target.value })}
            placeholder="138-0000-0000"
            className="h-8 text-sm"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">所在城市</Label>
          <Input
            value={basics.location}
            onChange={(e) => updateBasics({ location: e.target.value })}
            placeholder="上海"
            className="h-8 text-sm"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">个人主页</Label>
          <Input
            value={basics.url}
            onChange={(e) => updateBasics({ url: e.target.value })}
            placeholder="https://…"
            className="h-8 text-sm"
          />
        </div>
      </div>
      <div className="mt-2 space-y-1">
        <Label className="text-xs text-muted-foreground">个人简介</Label>
        <Textarea
          value={basics.summary}
          onChange={(e) => updateBasics({ summary: e.target.value })}
          placeholder="一句话概括你的核心竞争力…"
          rows={2}
          className="resize-none text-sm"
        />
      </div>
    </section>
  );
}
