"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Bot,
  ChevronDown,
  ChevronUp,
  Copy,
  Database,
  Download,
  Eye,
  Globe,
  Home,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  Trash2,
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
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { copyToClipboard } from "@/lib/share";
import { PROVIDER_PRESETS } from "@/lib/llm/provider";
import { useSettings, type Provider } from "@/lib/settings";
import { WORKSPACE_EVENT_CATALOG } from "@/lib/workspaceEvents";
import {
  MAX_AI_REQUEST_RECORDS,
  clearAiRequests,
  formatAuditModeLabel,
  getLocalInventory,
  listAiRequests,
  wipeAllLocalData,
  type AiRequestRecord,
  type LocalInventory,
} from "@/lib/privacy";

const PROMISES = [
  {
    icon: Lock,
    title: "简历与投递记录默认保存在当前浏览器",
    body: "简历正文、首筛历史、体检记录、投递看板与设置偏好默认存放在本机，无需账号、不静默上传。",
  },
  {
    icon: Bot,
    title: "外发模型前自动脱敏，通道清晰可核对",
    body: "仅主动启用大模型功能时发送脱敏后的任务内容。预设服务商经本站临时转发不留存，自定义接口由浏览器直连。",
  },
  {
    icon: KeyRound,
    title: "个人 API 密钥按服务商独立保存",
    body: "随时可在设置页修改、暂停或清除单家服务商密钥，也可在本页一键清空全部本机数据。",
  },
];

function recordChannelLabel(r: AiRequestRecord): string {
  if (r.mode === "byok") {
    const label =
      r.provider && r.provider in PROVIDER_PRESETS
        ? PROVIDER_PRESETS[r.provider as Provider].label
        : r.provider ?? "模型服务商";
    const routeTag = r.provider === "openai-compatible" ? "自定义直连" : "预设转发";
    return `${label} · ${routeTag}`;
  }
  return formatAuditModeLabel(r);
}

function recordBadgeVariant(r: AiRequestRecord): "outline" | "secondary" {
  if (r.mode === "analytics" || r.mode === "demo") return "secondary";
  return "outline";
}

function downloadRecord(r: AiRequestRecord, index: number) {
  const ts = new Date(r.at).toISOString().replace(/[:.]/g, "-");
  const blob = new Blob([JSON.stringify(r, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `easy-resume-请求记录-${index + 1}-${ts}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function scrollToInspector() {
  document
    .getElementById("request-inspector")
    ?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function PrivacyClient({ embedded = false }: { embedded?: boolean }) {
  const analyticsEnabled = useSettings((s) => s.analyticsEnabled);
  const setAnalyticsEnabled = useSettings((s) => s.setAnalyticsEnabled);

  const [records, setRecords] = useState<AiRequestRecord[]>([]);
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set([0]));
  const [showConfigDetails, setShowConfigDetails] = useState(false);

  const [inventory, setInventory] = useState<LocalInventory | null>(null);
  const [invLoading, setInvLoading] = useState(false);
  const [invError, setInvError] = useState<string | null>(null);
  const [wiping, setWiping] = useState(false);
  const [wiped, setWiped] = useState(false);

  const refreshRecords = useCallback(() => {
    setRecords(listAiRequests());
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve(listAiRequests()).then((list) => {
      if (!cancelled) setRecords(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshInventory = useCallback(async () => {
    setInvLoading(true);
    setInvError(null);
    try {
      setInventory(await getLocalInventory());
    } catch {
      setInvError("本机存储清单读取失败：当前浏览器限制了本地存储（可能是无痕模式）。");
    } finally {
      setInvLoading(false);
    }
  }, []);

  const toggleInventory = useCallback(() => {
    if (inventory || invLoading || invError) {
      setInventory(null);
      setInvError(null);
      return;
    }
    void refreshInventory();
  }, [inventory, invLoading, invError, refreshInventory]);

  const handleWipe = useCallback(async () => {
    setWiping(true);
    try {
      await wipeAllLocalData();
      setRecords([]);
      setWiped(true);
      await refreshInventory();
    } catch {
      toast.error("清除失败：当前浏览器本地存储暂不可用，请刷新页面后重试");
    } finally {
      setWiping(false);
    }
  }, [refreshInventory]);

  const toggleRecord = (i: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  const copyRecord = async (r: AiRequestRecord) => {
    const ok = await copyToClipboard(r.sentContent);
    if (ok) toast.success("已复制这条记录的实际载荷内容");
    else toast.error("复制失败：请手动展开内容选择复制");
  };

  // 将原 170-172 行超长句拆分为简明分段说明，并去除技术黑话
  const wipeWarningDescription = [
    "将清除本浏览器中的全部简历、首筛报告、AI 简历陪练记录、体检记录、个人 API 密钥与界面偏好。",
    "若曾发布公开分享链接，清空后将失去当前浏览器的撤回权限，未过期链接会按原有效期到期后自动删除。",
    "如需保留简历，请先前往设置页导出 JSON 备份。",
  ].join("\n");

  const renderInventoryBlock = () =>
    inventory && (
      <div className="mt-3 space-y-2 rounded-lg bg-muted/50 p-3 text-xs">
        <p className="font-medium text-foreground">当前浏览器本地存储明细：</p>
        <ul className="space-y-0.5 text-foreground/80">
          <li>简历：{inventory.resumes} 份</li>
          <li>首筛报告：{inventory.reports} 份</li>
          <li>AI 简历陪练与追问记录：{inventory.aiSessions} 条</li>
          <li>已发布分享的本机记录：{inventory.shares} 条</li>
          <li>体检分数快照：{inventory.checkupSnapshots} 条</li>
          <li>界面与设置配置项：{inventory.localStorageKeys.length} 项</li>
        </ul>
        {inventory.localStorageKeys.length > 0 && (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowConfigDetails((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              {showConfigDetails ? "收起配置项标识" : "查看配置项标识明细"}
              {showConfigDetails ? (
                <ChevronUp className="size-3.5" />
              ) : (
                <ChevronDown className="size-3.5" />
              )}
            </button>
            {showConfigDetails && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {inventory.localStorageKeys.map((k) => (
                  <code key={k} className="rounded bg-background px-1.5 py-0.5 font-mono text-[11px]">
                    {k}
                  </code>
                ))}
              </div>
            )}
          </div>
        )}
        <p className="pt-1 text-muted-foreground">
          首次发布分享链接后，本机页面才会出现「我的分享」管理入口。
        </p>
        {wiped && (
          <div className="space-y-2 rounded-md border border-border bg-background p-2">
            <p className="w-fit rounded bg-success px-1.5 py-0.5 font-medium text-success-foreground">
              已清除全部本地数据
            </p>
            <Button size="sm" variant="outline" onClick={() => window.location.reload()}>
              <RefreshCw className="size-3.5" /> 刷新页面，从空白状态重新开始
            </Button>
          </div>
        )}
      </div>
    );

  const BodyWrapper = embedded ? "div" : "main";

  return (
    <div className={embedded ? "" : "min-h-screen"}>
      {!embedded && (
        <header className="border-b border-border">
          <div className="mx-auto flex h-14 max-w-2xl items-center gap-2 px-4">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/dashboard" aria-label="返回我的简历">
                <ArrowLeft className="size-4" /> 我的简历
              </Link>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/" aria-label="返回首页">
                <Home className="size-4" /> 首页
              </Link>
            </Button>
            <span className="ml-1 font-semibold">隐私说明与请求检查器</span>
            <div className="ml-auto">
              <ThemeToggle />
            </div>
          </div>
        </header>
      )}

      <BodyWrapper className="mx-auto max-w-2xl space-y-6 px-4 py-8">
        {!embedded && (
          <div className="space-y-3">
            {PROMISES.map((p, idx) => (
              <Card key={p.title}>
                <CardContent className="flex items-start gap-3 p-4">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <p.icon className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{p.title}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{p.body}</p>

                    {idx === 0 && (
                      <div className="mt-3 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={toggleInventory}
                            disabled={invLoading}
                          >
                            {invLoading ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <Database className="size-3.5" />
                            )}
                            {inventory || invLoading || invError
                              ? "收起本机存储清单"
                              : "查看本机存储清单"}
                          </Button>
                          <ConfirmDialog
                            trigger={
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-destructive hover:text-destructive"
                                disabled={wiping}
                              >
                                {wiping ? (
                                  <Loader2 className="size-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="size-3.5" />
                                )}
                                一键清除全部本地数据
                              </Button>
                            }
                            title="清除全部本地数据？"
                            description={wipeWarningDescription}
                            confirmLabel="确认全部清除"
                            onConfirm={() => void handleWipe()}
                          />
                        </div>
                        {invError && <p className="text-xs text-destructive">{invError}</p>}
                        {renderInventoryBlock()}
                      </div>
                    )}

                    {idx === 1 && (
                      <div className="mt-3">
                        <Button variant="outline" size="sm" onClick={scrollToInspector}>
                          <Eye className="size-3.5" /> 查看实际发送记录
                        </Button>
                      </div>
                    )}

                    {idx === 2 && (
                      <div className="mt-3">
                        <Button variant="outline" size="sm" asChild>
                          <Link href="/settings#ai-config">
                            <ArrowUpRight className="size-3.5" /> 前往设置页管理密钥
                          </Link>
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* 工作台纯计数匿名事件统计公示与一键开关 */}
        <Card id="analytics-catalog" className="scroll-mt-4">
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <BarChart3 className="size-4 text-primary" />
                  工作台匿名次数统计公示（共 {WORKSPACE_EVENT_CATALOG.length} 项）
                </CardTitle>
                <CardDescription className="mt-1">
                  仅累计下方 11 项白名单功能的使用次数，严禁采集简历正文、文档名、联系方式、IP 或个人标识。
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Label htmlFor="privacy-analytics-switch" className="text-xs font-medium">
                  {analyticsEnabled ? "已开启" : "已关闭"}
                </Label>
                <Switch
                  id="privacy-analytics-switch"
                  checked={analyticsEnabled}
                  onCheckedChange={(checked) => {
                    setAnalyticsEnabled(checked);
                    toast.success(
                      checked
                        ? "已开启匿名次数统计"
                        : "已关闭匿名次数统计，后续操作均跳过上报并记录在下方检查器"
                    );
                  }}
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-2">
              {WORKSPACE_EVENT_CATALOG.map((item) => (
                <div
                  key={item.event}
                  className="rounded-lg border border-border bg-muted/20 p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">{item.label}</span>
                    <code className="rounded bg-background px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                      {item.event}
                    </code>
                  </div>
                  <p className="mt-1 leading-relaxed text-foreground/80">{item.description}</p>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              每次事件发送或因关闭开关 / 开启浏览器「请勿追踪」而跳过时，都会在下方的网络请求检查器留痕，随时可核对实际发送载荷。
            </p>
          </CardContent>
        </Card>

        {embedded && (
          <Card>
            <CardContent className="p-4">
              <p className="font-semibold">本机存储清单与一键清除</p>
              <p className="mt-1 text-sm text-muted-foreground">
                现场核对当前浏览器中保存的条目数量，并可随时一键清空。
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={toggleInventory} disabled={invLoading}>
                  {invLoading ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Database className="size-3.5" />
                  )}
                  {inventory || invLoading || invError ? "收起本机存储清单" : "查看本机存储清单"}
                </Button>
                <ConfirmDialog
                  trigger={
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      disabled={wiping}
                    >
                      {wiping ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                      一键清除全部本地数据
                    </Button>
                  }
                  title="清除全部本地数据？"
                  description={wipeWarningDescription}
                  confirmLabel="确认全部清除"
                  onConfirm={() => void handleWipe()}
                />
              </div>
              {invError && <p className="mt-2 text-xs text-destructive">{invError}</p>}
              {renderInventoryBlock()}
            </CardContent>
          </Card>
        )}

        {/* 网络请求检查器（保留最近 20 条） */}
        <Card id="request-inspector" className="scroll-mt-4">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Eye className="size-4 text-primary" /> 网络请求检查器
              </CardTitle>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={refreshRecords}
              >
                <RefreshCw className="size-3.5" /> 刷新记录
              </Button>
            </div>
            <CardDescription>
              自动记录本机发起的全部大模型请求、本地预览与匿名次数统计（含已发送和已跳过），固定保留最近{" "}
              {MAX_AI_REQUEST_RECORDS} 条供你随时核对。
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {records.length === 0 ? (
              <p className="text-sm text-foreground/80">
                暂无记录。当你运行大模型功能、查看本地预览或触发匿名计数后，这里会如实展示方式、目标通道与实际发送内容。
              </p>
            ) : (
              <>
                {records.map((r, i) => (
                  <div key={`${r.at}-${i}`} className="rounded-lg border border-border">
                    <div className="flex flex-wrap items-center gap-2 p-3 pb-2 text-xs">
                      <Badge variant={recordBadgeVariant(r)}>{recordChannelLabel(r)}</Badge>
                      {r.purpose && <Badge variant="secondary">{r.purpose}</Badge>}
                      {r.mode === "analytics" && (
                        <Badge
                          variant="outline"
                          className={
                            r.skipped
                              ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300"
                              : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300"
                          }
                        >
                          {r.skipped ? "已跳过 · 未联网" : "已发送 · 纯计数"}
                        </Badge>
                      )}
                      {r.model && (
                        <span className="font-mono text-xs text-muted-foreground">
                          {r.model}
                        </span>
                      )}
                      <span className="text-muted-foreground">
                        {new Date(r.at).toLocaleString("zh-CN")}
                      </span>
                      <div className="ml-auto flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() => void copyRecord(r)}
                        >
                          <Copy className="size-3.5" /> 复制
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() => downloadRecord(r, i)}
                        >
                          <Download className="size-3.5" /> 导出
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() => toggleRecord(i)}
                          aria-expanded={expanded.has(i)}
                        >
                          {expanded.has(i) ? (
                            <>
                              <ChevronUp className="size-3.5" /> 收起
                            </>
                          ) : (
                            <>
                              <ChevronDown className="size-3.5" /> 展开
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                    <p className="break-all px-3 pb-2 font-mono text-xs text-muted-foreground">
                      → {r.endpoint || "仅在当前浏览器运行（未发送网络请求）"}
                    </p>
                    {r.skipped && r.skipReason && (
                      <p className="px-3 pb-2 text-xs text-amber-800 dark:text-amber-300">
                        跳过原因：{r.skipReason}
                      </p>
                    )}
                    {expanded.has(i) && (
                      <pre className="mx-3 mb-3 max-h-56 overflow-auto whitespace-pre-wrap rounded-lg bg-muted/60 p-3 text-xs leading-relaxed">
                        {r.sentContent}
                      </pre>
                    )}
                  </div>
                ))}
                <div className="flex justify-end">
                  <ConfirmDialog
                    trigger={
                      <Button variant="ghost" size="sm" className="text-muted-foreground">
                        <Trash2 className="size-4" /> 清除全部记录
                      </Button>
                    }
                    title="清除全部检查器记录？"
                    description={`将立即删除当前保存的 ${records.length} 条记录，不影响你的简历与设置。`}
                    confirmLabel="清除"
                    onConfirm={() => {
                      clearAiRequests();
                      setRecords([]);
                      toast.success("请求记录已清除");
                    }}
                  />
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* 外部服务与服务端留存边界清单 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Globe className="size-4 text-primary" /> 外部服务与服务端边界速览
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs leading-relaxed text-muted-foreground">
            <p>
              <span className="font-medium text-foreground">1. 大模型接口：</span>
              预设服务商经本站接口临时转发不落盘，自定义兼容接口由浏览器直连；未配置个人 API 密钥时仅在本地运行效果预览。
            </p>
            <p>
              <span className="font-medium text-foreground">2. 工作台匿名纯计数：</span>
              仅向本站累计 11 项白名单功能次数，不含正文与个人信息；关闭上方开关即停止发送。
            </p>
            <p>
              <span className="font-medium text-foreground">3. GitHub 贡献图（可选）：</span>
              仅在主动填写用户名并开启时请求 <code className="rounded bg-muted px-1">api.github.com</code>；未开启则零请求。
            </p>
            <p>
              <span className="font-medium text-foreground">4. 公开分享快照：</span>
              仅在主动发布分享时暂存脱敏报告（支持 7/30/90 天到期自动删除与可选访问密码）；首次发布后本机才会显示「我的分享」管理入口。
            </p>
          </CardContent>
        </Card>
      </BodyWrapper>
    </div>
  );
}
