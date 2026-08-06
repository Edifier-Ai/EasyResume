"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useEditor } from "@/lib/store";

/** 基本信息（E1.1 的"基本信息"分区）：姓名 / 意向 / 联系方式 / 简介 */
export function BasicsEditor() {
  const basics = useEditor((s) => s.resume?.basics);
  const updateBasics = useEditor((s) => s.updateBasics);
  if (!basics) return null;

  return (
    <section className="rounded-xl border border-border bg-card/50 p-3">
      <h2 className="mb-3 text-sm font-semibold">基本信息</h2>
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
