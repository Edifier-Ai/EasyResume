"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  Cable,
  DatabaseBackup,
  Download,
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
  PROVIDER_PRESETS,
} from "@/lib/llm/provider";
import {
  getLocalShares,
  getReport,
  getResume,
  isDbUnavailable,
  listReportIds,
  listResumeIds,
  saveLocalShare,
  saveReport,
  saveResume,
} from "@/lib/db";
import { migrateResume } from "@/lib/schema";
import type { LocalShareRecord, Resume, ScreeningReport } from "@/lib/types";

// ---------------------------------------------------------------------------
// S6：BYOK Key 格式校验（按 provider 前缀，行内提示）
// ---------------------------------------------------------------------------

function keyFormatHint(value: string, provider: Provider): string | null {
  const v = value.trim();
  if (!v) return null;
  if (provider === "anthropic" && !v.startsWith("sk-ant-")) {
    return "Anthropic 的 Key 一般以 sk-ant- 开头，这个看着不太对，请再核对一下";
  }
  if (provider === "deepseek" && !v.startsWith("sk-")) {
    return "DeepSeek 的 Key 一般以 sk- 开头，请再核对一下";
  }
  return null;
}

type TestState =
  | { status: "idle" }
  | { status: "running" }
  | { status: "ok"; detail: string }
  | { status: "fail"; detail: string };

// ---------------------------------------------------------------------------
// F7-1：备份解析（「导出全部 / 导入还原」，恢复备份语义，独立于编辑器导入）
// ---------------------------------------------------------------------------

interface ParsedBackup {
  resumes: Resume[];
  reports: ScreeningReport[];
  shares: LocalShareRecord[];
}

function parseBackup(raw: unknown): ParsedBackup | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const isObj = (v: unknown) => Boolean(v) && typeof v === "object";

  // 全量备份格式（本页「导出全部」产物）
  if (Array.isArray(obj.resumes)) {
    return {
      resumes: obj.resumes.filter(isObj) as Resume[],
      reports: (Array.isArray(obj.reports) ? obj.reports.filter(isObj) : []) as ScreeningReport[],
      shares: (Array.isArray(obj.shares) ? obj.shares.filter(isObj) : []) as LocalShareRecord[],
    };
  }

  // 兼容编辑器单份导出：{ $schema, resume } 包裹或裸简历对象
  const inner = obj.resume && typeof obj.resume === "object" ? obj.resume : obj;
  const c = inner as Record<string, unknown>;
  if ("basics" in c && Array.isArray(c.sections)) {
    return { resumes: [inner as Resume], reports: [], shares: [] };
  }
  return null;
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

  // --- S6：Key 生命周期本地状态 ---
  const keyInputRef = useRef<HTMLInputElement>(null);
  const keyAtFocusRef = useRef("");
  const [showKey, setShowKey] = useState(false);
  const [formatHint, setFormatHint] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);
  const [editingSavedKey, setEditingSavedKey] = useState(false);
  const [test, setTest] = useState<TestState>({ status: "idle" });
  const [offConfirmOpen, setOffConfirmOpen] = useState(false);

  // --- F7-1：数据与备份本地状态 ---
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [pendingImport, setPendingImport] = useState<ParsedBackup | null>(null);

  // --- Q6：配额三态 ---
  const hasKey = apiKey.trim().length > 0;
  const byokValid = byokEnabled && hasKey;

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
      // Q6：Switch 打开时若 Key 为空，滚动定位到输入框
      if (!hasKey) setTimeout(scrollAndFocusKey, 80);
    } else {
      // S6：关闭 BYOK 轻确认（Key 是否一并清除）
      setOffConfirmOpen(true);
    }
  }

  // --- S6：测试连接（复用真实业务调用链，避免设置页假通）---
  async function testConnection() {
    const key = apiKey.trim();
    if (!key) {
      setFormatHint("先填 Key，才能测试连接");
      return;
    }
    setTest({ status: "running" });
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      await callModelText({
        config: { provider, apiKey: key, baseUrl, model },
        prompt: "只回复 OK",
        maxTokens: 8,
        temperature: 0,
        signal: ctrl.signal,
      });
      setTest({ status: "ok", detail: `连接成功：${PROVIDER_PRESETS[provider].label} · ${model}` });
      toast.success("API 测试连接通过");
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setTest({ status: "fail", detail: "连接超时（15 秒），检查网络后重试" });
      } else if (err instanceof ModelError && (err.status === 401 || err.status === 403)) {
        setTest({ status: "fail", detail: "Key 无效或已过期（模型商拒绝了它），请核对后重试" });
      } else if (err instanceof ModelError && err.status === 429) {
        setTest({ status: "ok", detail: "接口可达，但当前被限流（429），稍后再试" });
      } else if (err instanceof ModelError && err.kind === "config") {
        setTest({ status: "fail", detail: err.message });
      } else if (typeof navigator !== "undefined" && !navigator.onLine) {
        setTest({ status: "fail", detail: "当前好像断网了，连上网络再试" });
      } else {
        setTest({
          status: "fail",
          detail: err instanceof Error ? err.message : "连不上模型商，检查网络或代理设置后重试",
        });
      }
    } finally {
      clearTimeout(timer);
    }
  }

  // --- F7-1：导出全部 JSON 备份 ---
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
      const shares = await getLocalShares().catch(() => []);
      const payload = {
        $schema: "https://resume.esaylab.com/schema/backup-v1.json",
        app: "easy-resume",
        version: 1,
        exportedAt: new Date().toISOString(),
        resumes,
        reports,
        shares,
      };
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
      toast.success(`备份已导出：${resumes.length} 份简历、${reports.length} 份首筛报告，存好别丢`);
    } catch (err) {
      toast.error(
        isDbUnavailable(err) ? "本地存储暂不可用，无法导出备份" : "导出备份失败，请重试"
      );
    } finally {
      setExporting(false);
    }
  }

  // --- F7-1：导入还原（恢复备份语义：同 id 覆盖，独立实现）---
  async function onImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // 允许再次选择同一文件
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const backup = parseBackup(parsed);
      if (!backup || backup.resumes.length + backup.reports.length === 0) {
        toast.error("认不出这个文件：不是有效的 Easy Resume 备份 JSON");
        return;
      }
      setPendingImport(backup);
    } catch {
      toast.error("读不了这个文件：不是合法的 JSON");
    }
  }

  async function applyImport(b: ParsedBackup) {
    setImporting(true);
    let okResumes = 0;
    let okReports = 0;
    let okShares = 0;
    let skipped = 0;
    try {
      for (const r of b.resumes) {
        try {
          await saveResume(migrateResume(r)); // migrateResume 兜底损坏数据、保留原 id
          okResumes++;
        } catch {
          skipped++;
        }
      }
      for (const p of b.reports) {
        const valid =
          typeof p.id === "string" &&
          p.id !== "" &&
          typeof p.resumeId === "string" &&
          Array.isArray(p.results);
        if (!valid) {
          skipped++;
          continue;
        }
        try {
          await saveReport(p);
          okReports++;
        } catch {
          skipped++;
        }
      }
      for (const s of b.shares) {
        try {
          await saveLocalShare(s);
          okShares++;
        } catch {
          skipped++;
        }
      }
      const parts = [`${okResumes} 份简历`, `${okReports} 份首筛报告`];
      if (b.shares.length > 0) parts.push(`${okShares} 条分享记录`);
      toast.success(
        `还原完成：${parts.join("、")}${skipped > 0 ? `（${skipped} 条损坏数据已跳过）` : ""}`
      );
    } catch (err) {
      toast.error(isDbUnavailable(err) ? "本地存储暂不可用，无法还原" : "还原失败，请重试");
    } finally {
      setImporting(false);
      setPendingImport(null);
    }
  }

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
        {/* BYOK（E5.3 / S6 Key 生命周期） */}
        <Card id="ai-config" className="scroll-mt-20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="size-4 text-primary" /> AI 模型配置（BYOK）
            </CardTitle>
            <CardDescription>
              支持 Anthropic、DeepSeek、火山方舟 Coding Plan，以及任意 OpenAI Chat Completions 兼容接口。Key 仅保存在本机浏览器。
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>启用 BYOK</Label>
              <Switch checked={byokEnabled} onCheckedChange={handleByokToggle} />
            </div>

            {byokEnabled && (
              <>
                <div className="space-y-1.5">
                  <Label>模型商</Label>
                  <Select
                    value={provider}
                    onValueChange={(v) => {
                      const p = v as Provider;
                      const preset = PROVIDER_PRESETS[p];
                      setByok({ provider: p, baseUrl: preset.baseUrl, model: preset.model });
                      setTest({ status: "idle" });
                      if (apiKey.trim()) setFormatHint(keyFormatHint(apiKey, p));
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="anthropic">Anthropic（Claude）</SelectItem>
                      <SelectItem value="deepseek">DeepSeek</SelectItem>
                      <SelectItem value="coding-plan">火山方舟 Coding Plan</SelectItem>
                      <SelectItem value="openai-compatible">自定义 OpenAI 兼容接口</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="byok-base-url">Base URL</Label>
                    <Input
                      id="byok-base-url"
                      value={baseUrl}
                      onChange={(e) => {
                        setByok({ baseUrl: e.target.value });
                        setTest({ status: "idle" });
                      }}
                      placeholder="https://example.com/v1"
                      spellCheck={false}
                      readOnly={provider !== "openai-compatible"}
                      className={provider !== "openai-compatible" ? "bg-muted/50" : undefined}
                    />
                    <p className="text-[11px] text-muted-foreground">
                      {provider === "openai-compatible"
                        ? "可填 Base URL 或完整的 /chat/completions 地址；接口需允许浏览器跨域访问。"
                        : "预设模型使用固定官方端点；如需自定义地址，请选择“自定义 OpenAI 兼容接口”。"}
                    </p>
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="byok-model">模型名称</Label>
                    <Input
                      id="byok-model"
                      value={model}
                      onChange={(e) => {
                        setByok({ model: e.target.value });
                        setTest({ status: "idle" });
                      }}
                      placeholder="例如 deepseek-v4-flash"
                      spellCheck={false}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="byok-key">API Key</Label>
                    {hasKey && (
                      <ConfirmDialog
                        trigger={
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs text-muted-foreground"
                          >
                            <Eraser className="size-3.5" /> 清除 Key
                          </Button>
                        }
                        title="清除这个 Key？"
                        description="会从本机 localStorage 删掉它。下次用 BYOK 需要重新输入，确定吗？"
                        confirmLabel="清除"
                        onConfirm={() => {
                          setByok({ apiKey: "" });
                          resetKeyUi();
                          toast.success("Key 已从本机清除");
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
                        placeholder={PROVIDER_PRESETS[provider].keyPlaceholder}
                        autoComplete="off"
                        className="pr-9"
                      />
                      <button
                        type="button"
                        onClick={() => setShowKey((s) => !s)}
                        aria-label={showKey ? "隐藏 Key" : "显示 Key"}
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
                  {formatHint ? (
                    <p className="text-xs text-destructive">{formatHint}</p>
                  ) : test.status === "ok" ? (
                    <p className="text-xs text-success">{test.detail}</p>
                  ) : test.status === "fail" ? (
                    <p className="text-xs text-destructive">{test.detail}</p>
                  ) : savedFlash ? (
                    <p className="text-xs text-success">✓ 已保存到本机（localStorage）</p>
                  ) : editingSavedKey ? (
                    <p className="text-xs text-muted-foreground">
                      输入完成后将替换已保存的 Key
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Key 只持久化在浏览器；预设模型经无状态代理转发（不记录），自定义兼容接口由浏览器直连。
                    </p>
                  )}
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
            <CardDescription>毒舌有边界：点评只针对简历，不针对你。</CardDescription>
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

        {/* AI 运行状态：无 Key 只预览，绝不伪装成真实调用 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">AI 运行状态</CardTitle>
            <CardDescription>
              只有启用并配置有效 API 后才运行真实模型；无 Key 时仅展示明确标注的功能预览。
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {byokValid ? (
              <div className="rounded-lg border border-success/30 bg-success/10 p-3">
                <p className="text-sm font-medium text-success">真实 AI 已启用</p>
                <p className="mt-1 text-xs text-muted-foreground">{PROVIDER_PRESETS[provider].label} · {model}</p>
              </div>
            ) : (
              <div className="space-y-2 rounded-lg border border-warning/40 bg-warning/10 p-3">
                <p className="text-sm font-medium text-warning">当前是功能预览模式</p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  首筛、深度体检、对话改写与 JD 语义分析不会调用模型，也不会生成可应用的真实结果。
                </p>
                <Button size="sm" variant="outline" onClick={() => { setByok({ byokEnabled: true }); setTimeout(scrollAndFocusKey, 80); }}>
                  <KeyRound className="size-3.5" /> 去配置 API
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 数据与备份（F7-1） */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <DatabaseBackup className="size-4 text-primary" /> 数据与备份
            </CardTitle>
            <CardDescription>
              Easy Resume 不把你的数据传上云：简历和报告只存在这个浏览器里。
              清理浏览器缓存、无痕模式、换浏览器或换设备，都会让它们消失。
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
                导出全部 JSON 备份
              </Button>
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={importing}
              >
                <Upload className="size-4" /> 导入还原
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
              换设备了？在旧设备上「导出全部」，再到本页「导入还原」。
              还原按备份语义工作：同 id 的简历与报告会被备份内容覆盖，其余新增。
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

      {/* S6：关闭 BYOK 轻确认（Key 是否一并清除） */}
      <Dialog open={offConfirmOpen} onOpenChange={(o) => !o && setOffConfirmOpen(false)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>关闭 BYOK？</DialogTitle>
            <DialogDescription>
              关闭后所有模型能力切回“仅效果预览”。你的 Key 仍保存在本机——要一并清除吗？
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
                toast.info("BYOK 已关闭，Key 仍保存在本机");
              }}
            >
              只关闭（保留 Key）
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setByok({ byokEnabled: false, apiKey: "" });
                resetKeyUi();
                setOffConfirmOpen(false);
                toast.success("BYOK 已关闭，Key 已清除");
              }}
            >
              关闭并清除 Key
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* F7-1：导入还原确认（解析完成后二次确认） */}
      <Dialog open={pendingImport !== null} onOpenChange={(o) => !o && setPendingImport(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>确认还原这份备份？</DialogTitle>
            <DialogDescription>
              {pendingImport &&
                `备份里有 ${pendingImport.resumes.length} 份简历、${pendingImport.reports.length} 份首筛报告${
                  pendingImport.shares.length > 0
                    ? `、${pendingImport.shares.length} 条分享记录`
                    : ""
                }。与本机 id 相同的简历和报告会被备份内容覆盖（还原语义），其余新增。`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPendingImport(null)}>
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
