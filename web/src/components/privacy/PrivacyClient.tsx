"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowUpRight,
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
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { copyToClipboard } from "@/lib/share";
import { PROVIDER_PRESETS } from "@/lib/llm/provider";
import type { Provider } from "@/lib/settings";
import {
  MAX_AI_REQUEST_RECORDS,
  clearAiRequests,
  getLocalInventory,
  listAiRequests,
  wipeAllLocalData,
  type AiRequestRecord,
  type LocalInventory,
} from "@/lib/privacy";

const PROMISES = [
  {
    icon: Lock,
    title: "你的简历，只存在当前浏览器本地",
    body: "简历正文、首筛历史、体检记录和模型配置默认只存在你的设备里，不建云端账号、不静默上传。",
  },
  {
    icon: Bot,
    title: "AI 分析前自动脱敏，用完不留存",
    body: "只有你主动触发 AI 首筛、深度体检或改写时才会发送脱敏后的简历内容（默认隐去姓名、邮箱、电话等联系方式）。预设模型经本站临时中转不留存，自定义接口由浏览器直连。",
  },
  {
    icon: KeyRound,
    title: "个人 API 密钥完全归你掌控",
    body: "密钥仅存在当前浏览器本地，按服务商隔离保存，随时可在设置页或本页一键彻底清除。",
  },
];

function modeLabel(r: AiRequestRecord): string {
  if (r.mode === "byok") {
    const label =
      r.provider && r.provider in PROVIDER_PRESETS
        ? PROVIDER_PRESETS[r.provider as Provider].label
        : r.provider ?? "模型服务商";
    return `个人密钥（${label}）`;
  }
  if (r.mode === "demo") return "本地预览（未联网）";
  return "旧版记录（入口已关闭）";
}

function downloadRecord(r: AiRequestRecord, index: number) {
  const ts = new Date(r.at).toISOString().replace(/[:.]/g, "-");
  const blob = new Blob([JSON.stringify(r, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `easy-resume-AI请求记录-${index + 1}-${ts}.json`;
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
  const [records, setRecords] = useState<AiRequestRecord[]>([]);
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set([0]));

  const [inventory, setInventory] = useState<LocalInventory | null>(null);
  const [invLoading, setInvLoading] = useState(false);
  const [invError, setInvError] = useState<string | null>(null);
  const [wiping, setWiping] = useState(false);
  const [wiped, setWiped] = useState(false);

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
      setInvError("本机存储清单读取失败：浏览器本地存储暂不可用（可能是无痕/隐私模式）。");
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
      toast.error("清除失败：浏览器本地存储暂不可用，请刷新页面后重试");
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
    if (ok) toast.success("已复制这次实际发送的内容");
    else toast.error("复制失败：请手动展开内容选择复制");
  };

  const wipeWarningDescription =
    "将永久删除本浏览器里的全部简历、首筛报告、AI 陪练记录、分享撤回凭证、体检记录、界面偏好以及模型 API 密钥。" +
    "注意：如果你曾发布过公开分享链接且尚未撤回，清空本地数据后将无法再通过界面主动撤回，这些链接会保持脱敏状态直至 30 天到期自动删除。" +
    "如需保留数据，请先去设置页导出 JSON 备份。";

  const renderInventoryBlock = () =>
    inventory && (
      <div className="mt-3 space-y-2 rounded-lg bg-muted/50 p-3 text-xs">
        <p className="font-medium">浏览器本地数据库（IndexedDB: easy-resume）存储条目：</p>
        <ul className="space-y-0.5 text-muted-foreground">
          <li>简历：{inventory.resumes} 份</li>
          <li>首筛报告：{inventory.reports} 份</li>
          <li>AI 陪练与追问记录：{inventory.aiSessions} 条</li>
          <li>已发布分享的本地记录：{inventory.shares} 条</li>
          <li>体检快照：{inventory.checkupSnapshots} 条</li>
        </ul>
        <p className="pt-1 font-medium">浏览器轻量存储（localStorage）键名：</p>
        {inventory.localStorageKeys.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {inventory.localStorageKeys.map((k) => (
              <code key={k} className="rounded bg-background px-1.5 py-0.5 font-mono">
                {k}
              </code>
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground">（已清空）</p>
        )}
        <p className="pt-1 text-muted-foreground">
          以上即本站在你浏览器中保存的全部内容，你也可以在浏览器开发者工具中核实。
        </p>
        {wiped && (
          <div className="space-y-2 rounded-md border border-border bg-background p-2">
            <p className="w-fit rounded bg-success px-1.5 py-0.5 font-medium text-success-foreground">
              已清除全部本地数据
            </p>
            <Button size="sm" variant="outline" onClick={() => window.location.reload()}>
              <RefreshCw className="size-3.5" /> 刷新页面，从干净状态重新开始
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
              <Link href="/dashboard" aria-label="返回工作台">
                <ArrowLeft className="size-4" /> 工作台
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
                      <div className="mt-3 space-y-1.5">
                        <Button variant="outline" size="sm" asChild>
                          <Link href="/settings#ai-config">
                            <ArrowUpRight className="size-3.5" /> 去设置页管理我的密钥
                          </Link>
                        </Button>
                        <p className="text-xs text-muted-foreground">
                          预设服务商通过本站接口临时中转（仅用于解决浏览器跨域限制，不记录请求正文或密钥）；
                          自定义兼容接口由浏览器直连目标地址。两种通道都会在下方检查器如实标出。
                        </p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {embedded && (
          <Card>
            <CardContent className="p-4">
              <p className="font-semibold">本机存储清单与一键清除</p>
              <p className="mt-1 text-sm text-muted-foreground">
                查看当前浏览器里实际保存的数据明细，并可随时一键彻底清空。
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

        {/* 网络请求检查器 */}
        <Card id="request-inspector" className="scroll-mt-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Eye className="size-4 text-primary" /> 网络请求检查器
            </CardTitle>
            <CardDescription>
              自动记录本机发起的全部 AI 请求（含首筛、深度体检、JD 语义、对话陪练、追问、单条改写、导入增强与连接测试），
              保留最近 {MAX_AI_REQUEST_RECORDS} 条供你随时核查。
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {records.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                还没有 AI 请求记录。运行任意 AI 功能后，这里会如实展示发送的脱敏内容与目标通道。
              </p>
            ) : (
              <>
                {records.map((r, i) => (
                  <div key={`${r.at}-${i}`} className="rounded-lg border border-border">
                    <div className="flex flex-wrap items-center gap-2 p-3 pb-2 text-xs">
                      <Badge variant="outline">{modeLabel(r)}</Badge>
                      {r.purpose && <Badge variant="secondary">{r.purpose}</Badge>}
                      {r.model && (
                        <span className="font-mono text-[11px] text-muted-foreground">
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
                    <p className="break-all px-3 pb-2 font-mono text-[11px] text-muted-foreground">
                      → {r.endpoint || "未向任何模型服务发送（本地预览）"}
                    </p>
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
                    title="清除全部请求记录？"
                    description={`将立即删除本机保存的 ${records.length} 条 AI 调用记录，无法找回。`}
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
              <Globe className="size-4 text-primary" /> 外部服务与服务端边界清单
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs leading-relaxed text-muted-foreground">
            <p>
              <span className="font-medium text-foreground">1. AI 模型接口：</span>
              仅在你主动使用 AI 功能时请求你配置的模型服务商；预设服务商经本站接口临时中转不落盘，自定义兼容接口由浏览器直连。
            </p>
            <p>
              <span className="font-medium text-foreground">2. GitHub 贡献图（可选）：</span>
              仅当你在「基本信息」里填写了 GitHub 用户名并开启贡献图展示时，浏览器会直接请求{" "}
              <code className="rounded bg-muted px-1">api.github.com</code>（或你配置的公开接口）拉取公开提交日历；不填写则零请求。
            </p>
            <p>
              <span className="font-medium text-foreground">3. 公开分享快照（唯一服务端留存）：</span>
              仅当你主动点击「分享报告」时，服务端会保存脱敏后的首筛结果（不含简历正文、姓名、联系方式），30 天后自动清理，你也可随时主动撤回。
            </p>
          </CardContent>
        </Card>
      </BodyWrapper>
    </div>
  );
}
