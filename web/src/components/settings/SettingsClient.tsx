"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  Cable,
  DatabaseBackup,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Eraser,
  Gauge,
  Info,
  KeyRound,
  Loader2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { useSettings, type Provider } from "@/lib/settings";
import {
  callModelText,
  ModelError,
  PROVIDER_ORDER,
  PROVIDER_PRESETS,
} from "@/lib/llm/provider";
import {
  getReport,
  getResume,
  isDbUnavailable,
  listReportIds,
  listResumeIds,
  restoreLocalBackup,
} from "@/lib/db";
import {
  buildBackupPayload,
  parseBackup,
  type ParsedBackup,
} from "@/lib/backup";
import type { Resume, ScreeningReport } from "@/lib/types";
import { keyFormatHint, lanHttpWarning } from "./QuickAiConfigDialog";

type TestState =
  | { status: "idle" }
  | { status: "running" }
  | { status: "ok"; detail: string }
  | { status: "warn"; detail: string }
  | { status: "fail"; detail: string };

function safeReturnHref(): string {
  if (typeof window === "undefined") return "/dashboard";
  const params = new URLSearchParams(window.location.search);
  const raw = params.get("returnTo");
  if (raw && raw.startsWith("/") && !raw.startsWith("//")) return raw;
  return "/dashboard";
}

export function SettingsClient() {
  const byokEnabled = useSettings((s) => s.byokEnabled);
  const provider = useSettings((s) => s.provider);
  const apiKey = useSettings((s) => s.apiKey);
  const baseUrl = useSettings((s) => s.baseUrl);
  const model = useSettings((s) => s.model);
  const roastLevel = useSettings((s) => s.roastLevel);
  const setByok = useSettings((s) => s.setByok);
  const setRoastLevel = useSettings((s) => s.setRoastLevel);

  const keyInputRef = useRef<HTMLInputElement>(null);
  const keyAtFocusRef = useRef("");
  const [returnHref, setReturnHref] = useState("/dashboard");
  const [showKey, setShowKey] = useState(false);
  const [formatHint, setFormatHint] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);
  const [editingSavedKey, setEditingSavedKey] = useState(false);
  const [test, setTest] = useState<TestState>({ status: "idle" });
  const [offConfirmOpen, setOffConfirmOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [pendingImport, setPendingImport] = useState<ParsedBackup | null>(null);

  const hasKey = apiKey.trim().length > 0;
  const byokValid = byokEnabled && hasKey;
  const preset = PROVIDER_PRESETS[provider];
  const hasModels = preset.models.length > 0;
  const isPresetModel = hasModels && preset.models.includes(model);
  const lanWarning = lanHttpWarning(provider, baseUrl);

  // 通过 #ai-config 跳转进来时自动展开表单并读取安全返回路径
  useEffect(() => {
    const syncTimer = window.setTimeout(() => {
      setReturnHref(safeReturnHref());
    }, 0);
    let scrollTimer: number | undefined;
    if (typeof window !== "undefined" && window.location.hash === "#ai-config") {
      if (!useSettings.getState().byokEnabled) {
        setByok({ byokEnabled: true });
      }
      scrollTimer = window.setTimeout(() => {
        document
          .getElementById("ai-config")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    }
    return () => {
      window.clearTimeout(syncTimer);
      if (scrollTimer !== undefined) window.clearTimeout(scrollTimer);
    };
  }, [setByok]);

  function scrollAndFocusKey() {
    const el = keyInputRef.current;
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => keyInputRef.current?.focus({ preventScroll: true }), 350);
  }

  function resetKeyUi() {
    setShowKey(false);
    setFormatHint(null);
    setSavedFlash(false);
    setEditingSavedKey(false);
    setTest({ status: "idle" });
  }

  function handleByokToggle(v: boolean) {
    if (v) {
      setByok({ byokEnabled: true });
      if (!hasKey) setTimeout(scrollAndFocusKey, 80);
    } else {
      setOffConfirmOpen(true);
    }
  }

  function handleProviderChange(next: Provider) {
    const nextPreset = PROVIDER_PRESETS[next];
    const state = useSettings.getState();
    const nextKey = state.providerKeys[next] ?? "";
    const nextModel = state.providerModels[next] || nextPreset.model;
    const nextBaseUrl =
      next === "openai-compatible" ? state.customBaseUrl : nextPreset.baseUrl;
    setByok({
      provider: next,
      baseUrl: nextBaseUrl,
      model: nextModel,
      apiKey: nextKey,
    });
    setTest({ status: "idle" });
    setFormatHint(nextKey ? keyFormatHint(nextKey, next) : null);
    setSavedFlash(false);
    setEditingSavedKey(false);
  }

  async function testConnection() {
    const key = apiKey.trim();
    if (!key) {
      setTest({ status: "fail", detail: "请先填入 API 密钥，再测试连接。" });
      return;
    }
    setTest({ status: "running" });
    try {
      await callModelText({
        config: { provider, apiKey: key, baseUrl, model },
        prompt: "只回复 OK",
        maxTokens: 16,
        temperature: 0,
        allowTruncated: true,
        timeoutMs: 20_000,
        purpose: "连接测试",
      });
      setTest({ status: "ok", detail: `连接成功：${preset.label} · ${model}` });
      toast.success("模型连接测试通过");
    } catch (err) {
      if (err instanceof ModelError && err.kind === "network" && err.message.includes("超时")) {
        setTest({ status: "fail", detail: "连接超时（20 秒），请检查网络后重试。" });
      } else if (err instanceof ModelError && (err.status === 400 || err.status === 404)) {
        setTest({
          status: "fail",
          detail: `模型服务拒绝了请求：${err.message}。多半是模型名称写错或当前密钥无权访问该模型。`,
        });
      } else if (err instanceof ModelError && (err.status === 401 || err.status === 403)) {
        setTest({ status: "fail", detail: "API 密钥无效或已过期，请核对后重试。" });
      } else if (err instanceof ModelError && err.status === 429) {
        setTest({
          status: "warn",
          detail: "接口已连通，但触发了服务商限流或余额不足（HTTP 429），暂时无法发起 AI 请求，请稍后再试或检查额度。",
        });
      } else if (err instanceof ModelError && err.kind === "config") {
        setTest({ status: "fail", detail: err.message });
      } else if (typeof navigator !== "undefined" && !navigator.onLine) {
        setTest({ status: "fail", detail: "当前好像断网了，连上网络再试。" });
      } else {
        setTest({
          status: "fail",
          detail:
            lanWarning ??
            (err instanceof Error
              ? err.message
              : "连不上模型服务商，请检查网络或接口地址后重试。"),
        });
      }
    }
  }

  async function handleExportAll() {
    setExporting(true);
    try {
      const [resumeIds, reportIds] = await Promise.all([
        listResumeIds(),
        listReportIds(),
      ]);
      const [resumesRaw, reportsRaw] = await Promise.all([
        Promise.all(resumeIds.map((id) => getResume(id))),
        Promise.all(reportIds.map((id) => getReport(id))),
      ]);
      const resumes = resumesRaw.filter((r): r is Resume => Boolean(r));
      const reports = reportsRaw.filter((r): r is ScreeningReport => Boolean(r));
      const payload = buildBackupPayload({ resumes, reports, shares: [] });
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `easy-resume-备份-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(`备份已导出：${resumes.length} 份简历、${reports.length} 份首筛报告`, {
        description: "出于安全考虑，备份不包含个人 API 密钥、设置偏好与分享撤回凭证。",
      });
    } catch (err) {
      toast.error(
        isDbUnavailable(err) ? "浏览器本地存储暂不可用，无法导出备份" : "导出备份失败，请重试"
      );
    } finally {
      setExporting(false);
    }
  }

  async function onImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const backup = parseBackup(parsed);
      if (!backup || backup.resumes.length + backup.reports.length === 0) {
        toast.error("无法识别该文件：请选择 Easy Resume 导出的 JSON 备份");
        return;
      }
      setPendingImport(backup);
    } catch {
      toast.error("读取失败：文件不是有效的 JSON 格式");
    }
  }

  async function applyImport(b: ParsedBackup) {
    setImporting(true);
    try {
      const restored = await restoreLocalBackup(b);
      const parts = [`${restored.resumes} 份简历`, `${restored.reports} 份首筛报告`];
      toast.success(
        `还原完成：${parts.join("、")}${restored.skipped > 0 ? `（${restored.skipped} 条损坏数据已跳过）` : ""}`
      );
    } catch (err) {
      toast.error(isDbUnavailable(err) ? "浏览器本地存储暂不可用，无法还原" : "还原失败，请重试");
    } finally {
      setImporting(false);
      setPendingImport(null);
    }
  }

  const returnLabel = returnHref.startsWith("/editor/") ? "返回当前简历" : "返回我的简历";

  return (
    <div className="min-h-screen">
      <header className="border-b border-border">
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-2 px-4">
          <Button variant="ghost" size="sm" asChild className="gap-1.5">
            <Link href={returnHref} aria-label={returnLabel}>
              <ArrowLeft className="size-4" />
              <span className="text-xs">{returnLabel}</span>
            </Link>
          </Button>
          <span className="text-border">|</span>
          <h1 className="font-semibold">设置</h1>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-6 px-4 py-8">
        {/* 个人 AI 模型配置 */}
        <Card id="ai-config" className="scroll-mt-20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="size-4 text-primary" /> 个人 AI 模型配置（自备 API 密钥）
            </CardTitle>
            <CardDescription>
              支持 DeepSeek、硅基流动、智谱、通义千问、Kimi、OpenAI、Gemini、Claude 及自定义兼容接口。
              密钥仅保存在当前浏览器，不会存入我们的服务器。
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="byok-enabled">启用个人 AI 模型</Label>
              <Switch
                id="byok-enabled"
                checked={byokEnabled}
                onCheckedChange={handleByokToggle}
              />
            </div>

            {byokEnabled && (
              <>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="byok-provider">模型服务商</Label>
                    {preset.docsUrl && (
                      <a
                        href={preset.docsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                      >
                        前往官网获取密钥 <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                  <Select
                    value={provider}
                    onValueChange={(v) => handleProviderChange(v as Provider)}
                  >
                    <SelectTrigger id="byok-provider" aria-label="模型服务商">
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

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="byok-base-url">模型接口地址</Label>
                    <Input
                      id="byok-base-url"
                      value={baseUrl}
                      onChange={(e) => {
                        setByok({ baseUrl: e.target.value });
                        setTest({ status: "idle" });
                      }}
                      placeholder="例如 https://api.example.com/v1 或 http://localhost:11434/v1"
                      spellCheck={false}
                      readOnly={provider !== "openai-compatible"}
                      className={provider !== "openai-compatible" ? "bg-muted/50" : undefined}
                    />
                    <p className="text-[11px] text-muted-foreground">
                      {provider === "openai-compatible"
                        ? "支持标准兼容接口的根地址或完整对话路径；由浏览器直接发起请求，服务端需允许跨域访问。"
                        : "预设服务商使用官方固定接口；如需自定义中转站或本机模型，请切换为「自定义兼容接口」。"}
                    </p>
                    {lanWarning && (
                      <p className="flex items-start gap-1 text-xs text-warning">
                        <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                        {lanWarning}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="byok-model">模型名称</Label>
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
                        <SelectTrigger aria-label="推荐模型列表">
                          <SelectValue placeholder="从推荐模型中选择" />
                        </SelectTrigger>
                        <SelectContent>
                          {preset.models.map((m) => (
                            <SelectItem key={m} value={m}>
                              {m}
                            </SelectItem>
                          ))}
                          <SelectItem value="__custom__">手动输入其他模型名…</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                    <Input
                      id="byok-model"
                      value={model}
                      onChange={(e) => {
                        setByok({ model: e.target.value });
                        setTest({ status: "idle" });
                      }}
                      placeholder="例如 deepseek-chat"
                      spellCheck={false}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="byok-key">API 密钥（按服务商独立保存）</Label>
                    {hasKey && (
                      <ConfirmDialog
                        trigger={
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs text-muted-foreground"
                          >
                            <Eraser className="size-3.5" /> 清除当前密钥
                          </Button>
                        }
                        title="清除当前服务商的密钥？"
                        description="会立即从本机浏览器中删除该密钥，不影响其他已保存的服务商配置。"
                        confirmLabel="清除"
                        onConfirm={() => {
                          setByok({ apiKey: "" });
                          resetKeyUi();
                          toast.success("已从本机清除该密钥");
                        }}
                      />
                    )}
                  </div>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Input
                        id="byok-key"
                        ref={keyInputRef}
                        type={showKey ? "text" : "password"}
                        value={apiKey}
                        onChange={(e) => {
                          const v = e.target.value;
                          setByok({ apiKey: v });
                          setSavedFlash(false);
                          setTest({ status: "idle" });
                          setEditingSavedKey(
                            keyAtFocusRef.current !== "" && v !== keyAtFocusRef.current
                          );
                          if (formatHint) setFormatHint(keyFormatHint(v, provider));
                        }}
                        onFocus={() => {
                          keyAtFocusRef.current = apiKey;
                          setSavedFlash(false);
                        }}
                        onBlur={() => {
                          setEditingSavedKey(false);
                          setFormatHint(keyFormatHint(apiKey, provider));
                          if (apiKey.trim() && apiKey !== keyAtFocusRef.current) {
                            setSavedFlash(true);
                          }
                          keyAtFocusRef.current = apiKey;
                        }}
                        onPaste={(e) => {
                          const text = e.clipboardData.getData("text");
                          if (text) setFormatHint(keyFormatHint(text, provider));
                        }}
                        placeholder={preset.keyPlaceholder}
                        autoComplete="off"
                        className="pr-9"
                      />
                      <button
                        type="button"
                        onClick={() => setShowKey((s) => !s)}
                        aria-label={showKey ? "隐藏密钥" : "显示密钥"}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showKey ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    </div>
                    <Button
                      variant="outline"
                      onClick={() => void testConnection()}
                      disabled={test.status === "running"}
                    >
                      {test.status === "running" ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Cable className="size-4" />
                      )}
                      测试连接
                    </Button>
                  </div>

                  {/* 格式提醒与连接测试结果分开展示，互不遮盖 */}
                  {formatHint && (
                    <p className="text-xs text-warning">{formatHint}</p>
                  )}
                  {test.status === "ok" && (
                    <p className="text-xs text-success">{test.detail}</p>
                  )}
                  {test.status === "warn" && (
                    <p className="text-xs text-warning">{test.detail}</p>
                  )}
                  {test.status === "fail" && (
                    <p className="text-xs text-destructive">{test.detail}</p>
                  )}
                  {test.status === "idle" && savedFlash && (
                    <p className="text-xs text-success">✓ 已保存到当前浏览器本地</p>
                  )}
                  {test.status === "idle" && !savedFlash && editingSavedKey && (
                    <p className="text-xs text-muted-foreground">
                      输入完成后将自动替换当前服务商的已存密钥
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    密钥只保存在本机浏览器；预设服务商经本站接口临时中转（不存储任何内容），自定义接口由浏览器直接请求。
                    发送给模型前会自动隐去邮箱、电话等联系方式。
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
            <CardDescription>毒舌有边界：点评只针对简历写法，不评价人。</CardDescription>
          </CardHeader>
          <CardContent>
            <Select
              value={roastLevel}
              onValueChange={(v) => setRoastLevel(v as "mild" | "sharp")}
            >
              <SelectTrigger aria-label="点评犀利度">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="mild">温和 · 点到为止</SelectItem>
                <SelectItem value="sharp">犀利 · 一针见血（默认）</SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {/* AI 运行状态 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">AI 运行状态</CardTitle>
            <CardDescription>
              本地体检、模板排版和 JD 关键词匹配无需配置即可使用；启用个人密钥后解锁真实 AI 评估与改写。
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {byokValid ? (
              <div className="rounded-lg border border-success/30 bg-success/10 p-3">
                <p className="text-sm font-medium text-success">真实 AI 已就绪</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {preset.label} · {model}
                </p>
              </div>
            ) : (
              <div className="space-y-2 rounded-lg border border-warning/40 bg-warning/10 p-3">
                <p className="text-sm font-medium text-warning">当前未配置模型密钥（AI 功能为预览态）</p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  5 种招聘视角首筛、深度体检、对话改写与 JD 语义分析需要配置个人密钥后才会运行，当前不会发送简历也不会生成真实 AI 报告。
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setByok({ byokEnabled: true });
                    setTimeout(scrollAndFocusKey, 80);
                  }}
                >
                  <KeyRound className="size-3.5" /> 立即配置模型密钥
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 数据与备份 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <DatabaseBackup className="size-4 text-primary" /> 数据与备份
            </CardTitle>
            <CardDescription>
              简历、报告与偏好默认只存在当前浏览器本地；只有你主动发布的脱敏分享会在服务端保留 30 天。
              清理浏览器数据、无痕模式或更换设备时，建议先导出备份文件。
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => void handleExportAll()}
                disabled={exporting}
              >
                {exporting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Download className="size-4" />
                )}
                导出全部简历与报告备份
              </Button>
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={importing}
              >
                <Upload className="size-4" /> 导入并还原备份
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                tabIndex={-1}
                aria-hidden
                onChange={(e) => void onImportFile(e)}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              换设备时可在旧设备导出备份，再于本页「导入并还原备份」。
              还原会覆盖同编号的已有简历与报告，其余新增；不含 API 密钥、分享撤回凭证和系统设置。
            </p>
          </CardContent>
        </Card>

        <div className="flex items-start gap-2 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          <span>
            简历正文默认只保存在当前浏览器本地；主动发布的脱敏分享是唯一的服务端留存例外。查看完整数据流向与每次请求记录，请前往{" "}
            <Link href="/privacy" className="text-primary underline">
              隐私说明与请求检查器
            </Link>
            。
          </span>
        </div>
      </main>

      {/* 关闭个人模型轻确认 */}
      <Dialog open={offConfirmOpen} onOpenChange={(o) => !o && setOffConfirmOpen(false)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>暂停使用个人 AI 模型？</DialogTitle>
            <DialogDescription>
              关闭后，首筛与 AI 陪练会切回预览态。本机保存的密钥是否一并清除？
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="sm:justify-end">
            <Button variant="ghost" onClick={() => setOffConfirmOpen(false)}>
              取消
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setByok({ byokEnabled: false });
                setOffConfirmOpen(false);
                toast.info("已关闭个人 AI 模型，密钥仍保留在本机");
              }}
            >
              仅关闭（保留密钥）
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setByok({ byokEnabled: false, apiKey: "" });
                resetKeyUi();
                setOffConfirmOpen(false);
                toast.success("已关闭并清除当前密钥");
              }}
            >
              关闭并清除密钥
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 导入还原二次确认 */}
      <Dialog
        open={pendingImport !== null}
        onOpenChange={(next) => {
          if (!next && importing) return;
          if (!next) setPendingImport(null);
        }}
      >
        <DialogContent busy={importing} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>确认还原这份备份？</DialogTitle>
            <DialogDescription>
              {pendingImport &&
                `备份包含 ${pendingImport.resumes.length} 份简历、${pendingImport.reports.length} 份首筛报告。与本机同编号的数据将被覆盖，其余作为新记录加入。`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" disabled={importing} onClick={() => setPendingImport(null)}>
              取消
            </Button>
            <Button
              onClick={() => pendingImport && void applyImport(pendingImport)}
              disabled={importing}
            >
              {importing ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Upload className="size-4" />
              )}
              确认还原
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
