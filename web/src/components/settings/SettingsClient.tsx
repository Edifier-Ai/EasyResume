"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Cable,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  DatabaseBackup,
  Download,
  Eraser,
  ExternalLink,
  Eye,
  EyeOff,
  Gauge,
  HeartHandshake,
  KeyRound,
  Loader2,
  Lock,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import {
  API_KEY_FIRST_MENTION,
  BYOK_FREE_QUOTA_GUIDES,
  KEY_REQUIRED_FEATURES,
  PREVIEW_MODE_LABEL,
  SPONSOR_INFO,
} from "@/lib/copy";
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
  listResumeSummaries,
  restoreLocalBackup,
  saveReport,
  saveResume,
} from "@/lib/db";
import {
  applyImportedResume,
  buildBackupPayload,
  parseBackup,
  type ImportMergeMode,
  type ParsedBackup,
} from "@/lib/backup";
import { trackWorkspaceEvent } from "@/lib/workspaceEvents";
import type { Resume, ResumeSummary, ScreeningReport } from "@/lib/types";
import { keyFormatHint, lanHttpWarning } from "./QuickAiConfigDialog";

type TestState =
  | { status: "idle" }
  | { status: "running" }
  | { status: "ok"; detail: string }
  | { status: "warn"; detail: string }
  | { status: "fail"; detail: string };

const GUIDE_BY_PROVIDER = new Map(
  BYOK_FREE_QUOTA_GUIDES.map((guide) => [guide.provider, guide])
);
const KEY_FEATURE_LIST = KEY_REQUIRED_FEATURES.map((f) => f.name).join("、");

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
  const analyticsEnabled = useSettings((s) => s.analyticsEnabled);
  const setByok = useSettings((s) => s.setByok);
  const setRoastLevel = useSettings((s) => s.setRoastLevel);
  const setAnalyticsEnabled = useSettings((s) => s.setAnalyticsEnabled);

  const keyInputRef = useRef<HTMLInputElement>(null);
  const keyAtFocusRef = useRef("");
  const [returnHref, setReturnHref] = useState("/dashboard");
  const [showKey, setShowKey] = useState(false);
  const [formatHint, setFormatHint] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);
  const [editingSavedKey, setEditingSavedKey] = useState(false);
  const [test, setTest] = useState<TestState>({ status: "idle" });
  const [offConfirmOpen, setOffConfirmOpen] = useState(false);
  const [showAllGuides, setShowAllGuides] = useState(true);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [pendingImport, setPendingImport] = useState<ParsedBackup | null>(null);
  const [importMode, setImportMode] = useState<ImportMergeMode>("create");
  const [existingSummaries, setExistingSummaries] = useState<ResumeSummary[]>([]);
  const [targetResumeId, setTargetResumeId] = useState<string>("");

  const hasKey = apiKey.trim().length > 0;
  const byokValid = byokEnabled && hasKey;
  const preset = PROVIDER_PRESETS[provider];
  const activeGuide = GUIDE_BY_PROVIDER.get(provider);
  const hasModels = preset.models.length > 0;
  const isPresetModel = hasModels && preset.models.includes(model);
  const lanWarning = lanHttpWarning(provider, baseUrl);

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
      byokEnabled: true,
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
      setTest({ status: "fail", detail: "请先填入个人 API 密钥，再测试连接。" });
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
          detail: "模型名称填写有误，或当前个人 API 密钥无权调用该模型，请更换推荐模型后重试。",
        });
      } else if (err instanceof ModelError && (err.status === 401 || err.status === 403)) {
        setTest({ status: "fail", detail: "个人 API 密钥无效、已过期或缺少权限，请核对后重试。" });
      } else if (err instanceof ModelError && err.status === 429) {
        setTest({
          status: "warn",
          detail: "接口已连通，但当前请求过于频繁或模型额度已用完，请检查余额或稍后再试。",
        });
      } else if (err instanceof ModelError && err.kind === "config") {
        setTest({ status: "fail", detail: err.message });
      } else if (typeof navigator !== "undefined" && !navigator.onLine) {
        setTest({ status: "fail", detail: "当前网络未连接，请恢复网络后重试。" });
      } else {
        setTest({
          status: "fail",
          detail:
            lanWarning ??
            (err instanceof Error
              ? err.message
              : "暂时无法连接模型服务商，请检查网络或接口地址后重试。"),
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
      void trackWorkspaceEvent("export_json");
      toast.success(`备份已导出：${resumes.length} 份简历、${reports.length} 份首筛报告`, {
        description: "出于安全保护，备份文件不包含个人 API 密钥、设置偏好与当前浏览器的撤回权限。",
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
        toast.error("无法识别该文件：请选择 Easy Resume、JSON Resume 或 LinkedIn 导出的 JSON 文件");
        return;
      }
      const list = await listResumeSummaries().catch(() => []);
      setExistingSummaries(list);
      setTargetResumeId(list[0]?.id ?? "");
      setImportMode(list.length > 0 ? "merge" : "create");
      setPendingImport(backup);
    } catch {
      toast.error("读取失败：文件不是有效的 JSON 格式");
    }
  }

  async function applyImport(b: ParsedBackup, mode: ImportMergeMode) {
    setImporting(true);
    try {
      let savedResumeCount = 0;
      let savedReportCount = 0;

      if (mode === "overwrite" && b.reports.length > 0 && b.resumes.length > 1) {
        const restored = await restoreLocalBackup(b);
        savedResumeCount = restored.resumes;
        savedReportCount = restored.reports;
      } else {
        const singleTargetResume =
          b.resumes.length === 1 && targetResumeId
            ? await getResume(targetResumeId)
            : undefined;

        for (const incoming of b.resumes) {
          if (mode === "create") {
            const created = applyImportedResume(incoming, incoming, "create");
            await saveResume(created);
            savedResumeCount += 1;
            continue;
          }
          const matchedExisting =
            (await getResume(incoming.id)) ??
            (b.resumes.length === 1 ? singleTargetResume : undefined);
          if (matchedExisting) {
            const applied = applyImportedResume(matchedExisting, incoming, mode);
            await saveResume(applied);
          } else {
            const created = applyImportedResume(incoming, incoming, "create");
            await saveResume(created);
          }
          savedResumeCount += 1;
        }

        for (const report of b.reports) {
          await saveReport(report);
          savedReportCount += 1;
        }
      }

      void trackWorkspaceEvent("resume_imported");
      const modeText =
        mode === "create" ? "新建导入" : mode === "overwrite" ? "覆盖导入" : "合并导入";
      const parts = [
        `${savedResumeCount} 份简历`,
        ...(savedReportCount > 0 ? [`${savedReportCount} 份首筛报告`] : []),
      ];
      toast.success(`${modeText}完成：已处理 ${parts.join("、")}`);
    } catch (err) {
      toast.error(isDbUnavailable(err) ? "浏览器本地存储暂不可用，无法导入" : "导入失败，请重试");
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
          <div className="ml-auto flex items-center gap-1">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/privacy" className="inline-flex items-center gap-1 text-xs">
                <Lock className="size-3.5" aria-hidden /> 隐私说明
              </Link>
            </Button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-6 px-4 py-8">
        {/* 本页唯一一处完整本地存储说明 */}
        <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/40 p-3.5 text-xs leading-relaxed text-foreground/85">
          <Lock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <div>
            <p>
              简历内容、首筛报告、投递看板与个人 API 密钥默认仅保存在当前浏览器本地，不上传至云端简历库。
              清理浏览器数据或更换设备前，可在下方导出备份文件。
            </p>
            <Link
              href="/privacy"
              className="mt-1 inline-flex items-center gap-1 font-medium text-primary hover:underline"
            >
              前往隐私页查看数据流向与网络请求检查器 →
            </Link>
          </div>
        </div>

        {/* 个人 API 密钥配置（全部 10 家服务商含火山方舟 + 免费额度指南） */}
        <Card id="ai-config" className="scroll-mt-20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="size-4 text-primary" /> {API_KEY_FIRST_MENTION}配置
            </CardTitle>
            <CardDescription>
              完整支持全部 {PROVIDER_ORDER.length} 家主流模型服务商（含火山方舟 Coding Plan 与本机兼容接口）。
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="byok-enabled">启用个人 API 密钥</Label>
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
                    <Label htmlFor="byok-provider">模型服务商（共 {PROVIDER_ORDER.length} 家）</Label>
                    {(activeGuide?.docsUrl || preset.docsUrl) && (
                      <a
                        href={activeGuide?.docsUrl ?? preset.docsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                      >
                        领取免费额度 / 获取密钥 <ExternalLink className="size-3" />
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
                  <p className="text-xs text-muted-foreground">
                    {activeGuide
                      ? `${activeGuide.freeQuotaSummary}（单次首筛参考：${activeGuide.estimatedCostPerScreening}）`
                      : preset.hint}
                  </p>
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
                    <p className="text-xs text-muted-foreground">
                      {provider === "openai-compatible"
                        ? "由浏览器直接发起请求；如接入远程中转站，目标服务需允许浏览器直接访问。"
                        : "预设服务商使用官方固定接口，经本站临时转发不留存；自定义服务请切换至「自定义兼容接口」。"}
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
                    <Label htmlFor="byok-key">个人 API 密钥（按服务商独立保存）</Label>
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
                        description="会立即清除当前服务商的已存密钥，不影响其他服务商配置。"
                        confirmLabel="清除"
                        onConfirm={() => {
                          setByok({ apiKey: "" });
                          resetKeyUi();
                          toast.success("已清除该服务商密钥");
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

                  {formatHint && <p className="text-xs text-warning">{formatHint}</p>}
                  {test.status === "ok" && <p className="text-xs text-success">{test.detail}</p>}
                  {test.status === "warn" && <p className="text-xs text-warning">{test.detail}</p>}
                  {test.status === "fail" && (
                    <p className="text-xs text-destructive">{test.detail}</p>
                  )}
                  {test.status === "idle" && savedFlash && (
                    <p className="text-xs text-success">✓ 已保存密钥</p>
                  )}
                  {test.status === "idle" && !savedFlash && editingSavedKey && (
                    <p className="text-xs text-muted-foreground">
                      输入完成后将自动替换当前服务商的已存密钥
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    发送给模型前会自动移除隐藏模块与邮箱、电话等联系方式。{" "}
                    <Link
                      href="/privacy"
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      <Lock className="size-3" aria-hidden /> 查看脱敏与中转说明
                    </Link>
                  </p>
                </div>
              </>
            )}

            {/* 全部 10 家服务商免费额度与费用一览（含火山方舟） */}
            <div className="rounded-xl border border-border bg-muted/20 p-3.5">
              <button
                type="button"
                onClick={() => setShowAllGuides((v) => !v)}
                aria-expanded={showAllGuides}
                className="flex w-full items-center justify-between text-left text-xs font-semibold text-foreground"
              >
                <span>
                  全部 {BYOK_FREE_QUOTA_GUIDES.length} 家支持服务商与免费额度领取指引（含火山方舟）
                </span>
                {showAllGuides ? (
                  <ChevronUp className="size-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="size-4 text-muted-foreground" />
                )}
              </button>
              {showAllGuides && (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {BYOK_FREE_QUOTA_GUIDES.map((g) => {
                    const selected = byokEnabled && provider === g.provider;
                    return (
                      <div
                        key={g.provider}
                        className={`flex flex-col justify-between rounded-lg border p-2.5 text-xs ${
                          selected
                            ? "border-primary bg-primary/5"
                            : "border-border bg-card"
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-semibold text-foreground">{g.name}</span>
                            {g.recommendedForBeginners && (
                              <Badge variant="secondary" className="text-[11px]">
                                新手推荐
                              </Badge>
                            )}
                          </div>
                          <p className="mt-1 leading-relaxed text-foreground/80">
                            {g.freeQuotaSummary}
                          </p>
                          <p className="mt-1 text-muted-foreground">
                            参考费用：{g.estimatedCostPerScreening}
                          </p>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border/70 pt-2">
                          <button
                            type="button"
                            onClick={() => handleProviderChange(g.provider)}
                            className="font-medium text-primary hover:underline"
                          >
                            {selected ? "当前已选" : "切换为此项"}
                          </button>
                          <a
                            href={g.docsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground hover:underline"
                          >
                            官网领取 <ExternalLink className="size-3" />
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* 点评犀利度 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Gauge className="size-4 text-warning" /> 点评犀利度
            </CardTitle>
            <CardDescription>点评只针对简历写法、结构与信息完整性，不评价个人能力。</CardDescription>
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
                <SelectItem value="mild">温和 · 委婉建议</SelectItem>
                <SelectItem value="sharp">犀利 · 直指问题（默认）</SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {/* AI 运行状态 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">大模型功能状态</CardTitle>
            <CardDescription>
              基础编辑、12 套模板、本地七维体检、JD 关键词匹配与全部格式导出永久免费。
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {byokValid ? (
              <div className="rounded-lg border border-success/30 bg-success/10 p-3">
                <p className="text-sm font-medium text-success">个人 API 密钥已就绪</p>
                <p className="mt-1 text-xs text-foreground/80">
                  当前通道：{preset.label} · {model}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  已启用 5 项功能：{KEY_FEATURE_LIST}。
                </p>
              </div>
            ) : (
              <div className="space-y-2 rounded-lg border border-warning/40 bg-warning/10 p-3">
                <p className="text-sm font-medium text-warning-foreground">
                  当前未配置个人 API 密钥（处于{PREVIEW_MODE_LABEL}）
                </p>
                <p className="text-xs leading-relaxed text-foreground/80">
                  以下 {KEY_REQUIRED_FEATURES.length} 项功能需要个人 API 密钥：{KEY_FEATURE_LIST}。
                  未配置时不会发送简历内容，支持查看效果预览与一键复制提示词。
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setByok({ byokEnabled: true });
                    setTimeout(scrollAndFocusKey, 80);
                  }}
                >
                  <KeyRound className="size-3.5" /> 立即配置个人 API 密钥
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 匿名事件计数统计开关 */}
        <Card id="analytics-setting" className="scroll-mt-20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="size-4 text-primary" /> 匿名事件计数统计
            </CardTitle>
            <CardDescription>
              仅统计 11 项基础功能使用次数（如新建、体检、导出、分享），绝不采集简历正文、文档名或任何个人敏感信息。
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="analytics-enabled" className="text-sm font-medium">
                允许匿名统计功能使用次数
              </Label>
              <Switch
                id="analytics-enabled"
                checked={analyticsEnabled}
                onCheckedChange={(checked) => {
                  setAnalyticsEnabled(checked);
                  toast.success(
                    checked ? "已开启匿名事件计数统计" : "已关闭匿名事件计数统计，后续不再发送计数请求"
                  );
                }}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              关闭后立即生效，且同样遵循浏览器「请勿追踪」偏好。{" "}
              <Link
                href="/privacy#analytics-catalog"
                className="inline-flex items-center gap-1 text-primary hover:underline"
              >
                <Lock className="size-3" aria-hidden /> 查看全部 11 项公示事件与发送记录
              </Link>
            </p>
          </CardContent>
        </Card>

        {/* 数据与备份（支持新建 / 覆盖 / 合并） */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <DatabaseBackup className="size-4 text-primary" /> 数据备份与导入
            </CardTitle>
            <CardDescription>
              换设备或清理浏览器前可一键导出完整 JSON 备份；导入时支持自由选择新建、覆盖或合并模式。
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
                <Upload className="size-4" /> 导入备份 / JSON Resume / LinkedIn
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
              支持 Easy Resume 备份、标准 JSON Resume 与 LinkedIn JSON；导出文件不包含个人 API 密钥、当前浏览器的撤回权限和系统设置。
            </p>
          </CardContent>
        </Card>

        {/* 永久免费承诺与开源赞助 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <HeartHandshake className="size-4 text-success" /> {SPONSOR_INFO.freePromiseTitle}
            </CardTitle>
            <CardDescription>{SPONSOR_INFO.freePromiseDescription}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs leading-relaxed text-foreground/85">
            <ul className="space-y-1.5">
              {SPONSOR_INFO.freeCapabilities.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <p className="border-t border-border pt-3 text-muted-foreground">
              {SPONSOR_INFO.supportDescription} {SPONSOR_INFO.sponsorNote}
            </p>
            <div>
              <Button variant="outline" size="sm" asChild>
                <a
                  href={SPONSOR_INFO.projectStoryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  了解项目开源计划与赞助支持 <ExternalLink className="size-3.5" />
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>

      {/* 关闭个人 API 密钥确认 */}
      <Dialog open={offConfirmOpen} onOpenChange={(o) => !o && setOffConfirmOpen(false)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>暂停使用个人 API 密钥？</DialogTitle>
            <DialogDescription>
              关闭后，5 项大模型功能将切回{PREVIEW_MODE_LABEL}。已保存的密钥是否一并清除？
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
                toast.info("已暂停使用个人 API 密钥，密钥仍保留");
              }}
            >
              仅暂停（保留密钥）
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setByok({ byokEnabled: false, apiKey: "" });
                resetKeyUi();
                setOffConfirmOpen(false);
                toast.success("已暂停并清除当前服务商密钥");
              }}
            >
              暂停并清除密钥
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 导入模式选择（新建 / 覆盖 / 合并） */}
      <Dialog
        open={pendingImport !== null}
        onOpenChange={(next) => {
          if (!next && importing) return;
          if (!next) setPendingImport(null);
        }}
      >
        <DialogContent busy={importing} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>选择导入方式</DialogTitle>
            <DialogDescription>
              {pendingImport &&
                `已识别 ${pendingImport.resumes.length} 份简历${
                  pendingImport.reports.length > 0
                    ? `、${pendingImport.reports.length} 份首筛报告`
                    : ""
                }。请选择如何写入本机：`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div role="radiogroup" aria-label="导入模式" className="space-y-2">
              {(
                [
                  {
                    value: "create" as const,
                    title: "新建为独立简历",
                    desc: "生成全新简历条目，完全保留本机已有简历不变。",
                  },
                  {
                    value: "merge" as const,
                    title: "合并到已有简历（推荐）",
                    desc: "保留现有非空字段与条目，仅补齐空白并增量合并去重后的新条目。",
                  },
                  {
                    value: "overwrite" as const,
                    title: "覆盖已有简历",
                    desc: "用导入内容覆盖同编号或选定目标简历的正文，保留原有排版样式。",
                  },
                ] as const
              ).map((opt) => (
                <label
                  key={opt.value}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-xs transition-colors ${
                    importMode === opt.value
                      ? "border-primary bg-primary/5"
                      : "border-border hover:bg-muted/40"
                  }`}
                >
                  <input
                    type="radio"
                    name="settings-import-mode"
                    value={opt.value}
                    checked={importMode === opt.value}
                    onChange={() => setImportMode(opt.value)}
                    className="mt-0.5 accent-primary"
                  />
                  <div>
                    <p className="font-semibold text-foreground">{opt.title}</p>
                    <p className="mt-0.5 text-muted-foreground">{opt.desc}</p>
                  </div>
                </label>
              ))}
            </div>

            {pendingImport?.resumes.length === 1 &&
              importMode !== "create" &&
              existingSummaries.length > 0 && (
                <div className="space-y-1.5">
                  <Label htmlFor="settings-import-target">目标简历（单份外部导入时生效）</Label>
                  <Select value={targetResumeId} onValueChange={setTargetResumeId}>
                    <SelectTrigger id="settings-import-target" aria-label="选择目标简历">
                      <SelectValue placeholder="选择要写入的已有简历" />
                    </SelectTrigger>
                    <SelectContent>
                      {existingSummaries.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
          </div>

          <DialogFooter>
            <Button variant="ghost" disabled={importing} onClick={() => setPendingImport(null)}>
              取消
            </Button>
            <Button
              onClick={() => pendingImport && void applyImport(pendingImport, importMode)}
              disabled={importing}
            >
              {importing ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Upload className="size-4" />
              )}
              确认导入
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
