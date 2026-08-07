"use client";

import Link from "next/link";
import { ArrowLeft, KeyRound, Gauge, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSettings, QUOTA_PER_DAY, type Provider } from "@/lib/settings";

export function SettingsClient() {
  const byokEnabled = useSettings((s) => s.byokEnabled);
  const provider = useSettings((s) => s.provider);
  const apiKey = useSettings((s) => s.apiKey);
  const roastLevel = useSettings((s) => s.roastLevel);
  const setByok = useSettings((s) => s.setByok);
  const setRoastLevel = useSettings((s) => s.setRoastLevel);
  const remainingQuota = useSettings((s) => s.remainingQuota);

  return (
    <div className="min-h-screen">
      <header className="border-b border-border">
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-2 px-4">
          <Button variant="ghost" size="icon" asChild aria-label="返回我的简历">
            <Link href="/dashboard">
              <ArrowLeft className="size-4" />
            </Link>
          </Button>
          <span className="font-semibold">设置</span>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-6 px-4 py-8">
        {/* BYOK（E5.3） */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="size-4 text-primary" /> 极客模式（BYOK）
            </CardTitle>
            <CardDescription>
              用你自己的 API Key，AI 请求从浏览器直达模型商，Easy Resume 服务器全程不经手，且不受配额限制。
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>启用 BYOK</Label>
              <Switch
                checked={byokEnabled}
                onCheckedChange={(v) => setByok({ byokEnabled: v })}
              />
            </div>

            {byokEnabled && (
              <>
                <div className="space-y-1.5">
                  <Label>模型商</Label>
                  <Select
                    value={provider}
                    onValueChange={(v) => setByok({ provider: v as Provider })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="anthropic">Anthropic（Claude）</SelectItem>
                      <SelectItem value="deepseek">DeepSeek</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>API Key</Label>
                  <Input
                    type="password"
                    value={apiKey}
                    onChange={(e) => setByok({ apiKey: e.target.value })}
                    placeholder={provider === "anthropic" ? "sk-ant-…" : "sk-…"}
                    autoComplete="off"
                  />
                  <p className="text-xs text-muted-foreground">
                    Key 只存在你的浏览器 localStorage，请求直连模型商。
                  </p>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* 犀利度 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Gauge className="size-4 text-warning" /> 点评犀利度
            </CardTitle>
            <CardDescription>毒舌有边界：攻击简历，不攻击你。</CardDescription>
          </CardHeader>
          <CardContent>
            <Select
              value={roastLevel}
              onValueChange={(v) => setRoastLevel(v as "mild" | "sharp")}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="mild">温和 · 点到为止</SelectItem>
                <SelectItem value="sharp">犀利 · 一针见血（默认）</SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {/* 配额 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">免费配额</CardTitle>
            <CardDescription>
              上线初期福利：每天 {QUOTA_PER_DAY} 次免费首筛（BYOK 不限次）。
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm">
              今日剩余：
              <span className="ml-1 font-semibold text-primary">
                {byokEnabled ? "不限（已开启 BYOK）" : `${remainingQuota()} 次`}
              </span>
            </p>
          </CardContent>
        </Card>

        <div className="flex items-start gap-2 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          <span>
            所有简历数据只存在你的浏览器本地。查看我们的数据流向承诺，请见{" "}
            <Link href="/privacy" className="text-primary underline">
              隐私说明
            </Link>
            。
          </span>
        </div>
      </main>
    </div>
  );
}
