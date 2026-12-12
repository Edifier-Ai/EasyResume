"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Cable,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSettings, type Provider } from "@/lib/settings";
import {
  callModelText,
  ModelError,
  PROVIDER_ORDER,
  PROVIDER_PRESETS,
} from "@/lib/llm/provider";

export function keyFormatHint(value: string, provider: Provider): string | null {
  const v = value.trim();
  if (!v) return null;
  if (provider === "anthropic" && !v.startsWith("sk-ant-")) {
    return "Anthropic 的密钥通常以 sk-ant- 开头，请核对是否粘贴完整。";
  }
  if (
    (provider === "deepseek" ||
      provider === "openai" ||
      provider === "siliconflow" ||
      provider === "dashscope" ||
      provider === "moonshot") &&
    !v.startsWith("sk-")
  ) {
    return `${PROVIDER_PRESETS[provider].label} 的密钥通常以 sk- 开头，请核对。`;
  }
  if (provider === "gemini" && !v.startsWith("AIza")) {
    return "Google Gemini 的密钥通常以 AIza 开头，请核对。";
  }
  return null;
}

export function lanHttpWarning(provider: Provider, baseUrl: string): string | null {
  if (provider !== "openai-compatible") return null;
  const trimmed = baseUrl.trim().toLowerCase();
  if (!trimmed.startsWith("http://")) return null;
  const isLoopback =
    /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(\/|$)/.test(trimmed);
  if (isLoopback) return null;
  if (typeof window !== "undefined" && window.location.protocol === "https:") {
    return "当前页面为 HTTPS，浏览器会拦截纯 HTTP 的局域网地址（如 192.168.x.x）。建议改用 HTTPS 地址，或在本机使用 http://localhost / http://127.0.0.1。";
  }
  return null;
}

type TestState =
  | { status: "idle" }
  | { status: "running" }
  | { status: "ok"; detail: string }
  | { status: "warn"; detail: string }
  | { status: "fail"; detail: string };

/**
 * 编辑器内快捷配置个人 API Key 弹窗：
 * 默认展开表单，不离开当前简历页面，配置完成后原地继续使用真实 AI 能力。
 */
export function QuickAiConfigDialog({
  open,
  onOpenChange,
  onConfigured,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onConfigured?: () => void;
}) {
  const provider = useSettings((s) => s.provider);
  const apiKey = useSettings((s) => s.apiKey);
  const baseUrl = useSettings((s) => s.baseUrl);
  const model = useSettings((s) => s.model);
  const setByok = useSettings((s) => s.setByok);

  const [showKey, setShowKey] = useState(false);
  const [test, setTest] = useState<TestState>({ status: "idle" });

  const preset = PROVIDER_PRESETS[provider];
  const formatWarning = keyFormatHint(apiKey, provider);
  const lanWarning = lanHttpWarning(provider, baseUrl);
  const hasModels = preset.models.length > 0;
  const isPresetModel = hasModels && preset.models.includes(model);

  const handleProviderChange = (next: Provider) => {
    const nextPreset = PROVIDER_PRESETS[next];
    const savedKey = useSettings.getState().providerKeys[next] ?? "";
    const savedModel = useSettings.getState().providerModels[next];
    const savedCustomUrl = useSettings.getState().customBaseUrl;
    setByok({
      byokEnabled: true,
      provider: next,
      baseUrl: next === "openai-compatible" ? savedCustomUrl : nextPreset.baseUrl,
      model: savedModel || nextPreset.model,
      apiKey: savedKey,
    });
    setTest({ status: "idle" });
  };

  const handleTest = async () => {
    const trimmedKey = apiKey.trim();
    if (!trimmedKey) {
      setTest({ status: "fail", detail: "请先填入 API 密钥再测试连接。" });
      return;
    }
    setTest({ status: "running" });
    try {
      await callModelText({
        config: { provider, apiKey: trimmedKey, baseUrl, model },
        prompt: "只回复 OK",
        maxTokens: 16,
        temperature: 0,
        allowTruncated: true,
        timeoutMs: 20_000,
        purpose: "连接测试",
      });
      setByok({ byokEnabled: true });
      setTest({ status: "ok", detail: `连接成功：${preset.label} · ${model}` });
      toast.success("模型连接测试通过，已启用真实 AI");
    } catch (err) {
      if (err instanceof ModelError && err.status === 429) {
        setTest({
          status: "warn",
          detail: "接口已连通，但当前触发了服务商限流或额度不足（HTTP 429），请检查余额或稍后再试。",
        });
      } else if (err instanceof ModelError && (err.status === 401 || err.status === 403)) {
        setTest({ status: "fail", detail: "密钥无效或已过期，请核对后重试。" });
      } else if (err instanceof ModelError && (err.status === 400 || err.status === 404)) {
        setTest({
          status: "fail",
          detail: `模型服务拒绝了请求（HTTP ${err.status}），多半是模型名称不正确或当前密钥无权访问该模型。`,
        });
      } else if (err instanceof ModelError && err.kind === "network") {
        setTest({
          status: "fail",
          detail: lanWarning ?? err.message,
        });
      } else {
        setTest({
          status: "fail",
          detail: err instanceof Error ? err.message : "连接失败，请检查网络与配置。",
        });
      }
    }
  };

  const handleSaveAndContinue = () => {
    if (!apiKey.trim()) {
      toast.error("请先填入 API 密钥");
      return;
    }
    if (!model.trim()) {
      toast.error("请填写或选择模型名称");
      return;
    }
    if (provider === "openai-compatible" && !baseUrl.trim()) {
      toast.error("请填写兼容接口地址");
      return;
    }
    setByok({ byokEnabled: true });
    toast.success("已保存个人模型配置，留在当前简历继续");
    onOpenChange(false);
    onConfigured?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="size-4 text-primary" />
            快捷配置个人 AI 模型
          </DialogTitle>
          <DialogDescription>
            简历编辑、12 套模板、本地七维体检、JD 关键词匹配和导入导出均开箱免费；
            填写你自己的模型 API 密钥后即可就地解锁真实首筛、深度体检与对话改写。
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs leading-relaxed text-muted-foreground">
            <p className="font-medium text-foreground">参考费用与隐私说明</p>
            <p className="mt-1">
              • 新手推荐 DeepSeek、硅基流动或智谱 GLM（常见免费体验额度，单次 5 视角首筛约 ¥0.01–0.05）。
            </p>
            <p className="mt-0.5">
              • 密钥只保存在你的浏览器本地；发送给模型前会自动隐藏邮箱、电话、微信号等联系方式。
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="quick-provider">选择模型服务商</Label>
              {preset.docsUrl && (
                <a
                  href={preset.docsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                >
                  去官网获取密钥 <ExternalLink className="size-3" />
                </a>
              )}
            </div>
            <Select
              value={provider}
              onValueChange={(v) => handleProviderChange(v as Provider)}
            >
              <SelectTrigger id="quick-provider" aria-label="选择模型服务商">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PROVIDER_ORDER.map((id) => (
                  <SelectItem key={id} value={id}>
                    {PROVIDER_PRESETS[id].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-[11px] text-muted-foreground">{preset.hint}</p>
          </div>

          {provider === "openai-compatible" && (
            <div className="space-y-1.5">
              <Label htmlFor="quick-base-url">接口地址</Label>
              <Input
                id="quick-base-url"
                value={baseUrl}
                onChange={(e) => {
                  setByok({ baseUrl: e.target.value });
                  setTest({ status: "idle" });
                }}
                placeholder="例如 http://localhost:11434/v1 或 https://your-gateway/v1"
                spellCheck={false}
              />
              {lanWarning && (
                <p className="flex items-start gap-1 text-[11px] text-warning">
                  <AlertTriangle className="mt-0.5 size-3 shrink-0" />
                  {lanWarning}
                </p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="quick-model">模型名称</Label>
            {hasModels && (
              <Select
                value={isPresetModel ? model : "__custom__"}
                onValueChange={(v) => {
                  if (v !== "__custom__") {
                    setByok({ model: v });
                    setTest({ status: "idle" });
                  }
                }}
              >
                <SelectTrigger aria-label="推荐模型">
                  <SelectValue placeholder="选择推荐模型" />
                </SelectTrigger>
                <SelectContent>
                  {preset.models.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                  <SelectItem value="__custom__">自定义模型名…</SelectItem>
                </SelectContent>
              </Select>
            )}
            <Input
              id="quick-model"
              value={model}
              onChange={(e) => {
                setByok({ model: e.target.value });
                setTest({ status: "idle" });
              }}
              placeholder="输入模型名称，如 deepseek-chat"
              spellCheck={false}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="quick-api-key">API 密钥</Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Input
                  id="quick-api-key"
                  type={showKey ? "text" : "password"}
                  value={apiKey}
                  onChange={(e) => {
                    setByok({ apiKey: e.target.value, byokEnabled: true });
                    setTest({ status: "idle" });
                  }}
                  placeholder={preset.keyPlaceholder}
                  autoComplete="off"
                  className="pr-9"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  aria-label={showKey ? "隐藏密钥" : "显示密钥"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showKey ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => void handleTest()}
                disabled={test.status === "running"}
              >
                {test.status === "running" ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Cable className="size-4" />
                )}
                测试
              </Button>
            </div>
            {formatWarning && (
              <p className="text-xs text-warning">{formatWarning}</p>
            )}
            {test.status === "ok" && (
              <p className="flex items-center gap-1 text-xs text-success">
                <CheckCircle2 className="size-3.5 shrink-0" />
                {test.detail}
              </p>
            )}
            {test.status === "warn" && (
              <p className="flex items-start gap-1 text-xs text-warning">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                {test.detail}
              </p>
            )}
            {test.status === "fail" && (
              <p className="text-xs text-destructive">{test.detail}</p>
            )}
          </div>
        </div>

        <DialogFooter className="flex-wrap items-center justify-between gap-2 sm:justify-between">
          <Link
            href="/settings#ai-config"
            className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            打开完整设置页
          </Link>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              暂不配置
            </Button>
            <Button onClick={handleSaveAndContinue}>保存并继续</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
