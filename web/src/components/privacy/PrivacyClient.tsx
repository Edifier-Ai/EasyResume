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
    title: "你的简历，只存在你的设备里",
    body: "数据永不离开你的浏览器，除非你主动导出或分享。简历与首筛历史全部存在本地 IndexedDB。",
  },
  {
    icon: Bot,
    title: "AI 用完即走，不留痕",
    body: "每次 AI 评估只发送必要片段，Easy Resume 的服务器不保存任何内容。首筛需要简历全文，属例外，如下如实说明。",
  },
  {
    icon: KeyRound,
    title: "极客模式：用你自己的 API Key",
    body: "AI 请求从你的浏览器直达模型商，我们全程不经手，且不受配额限制。",
  },
];

function modeLabel(r: AiRequestRecord): string {
  if (r.mode === "byok") return `BYOK 直连（${r.provider}）`;
  if (r.mode === "demo") return "演示模式（未发送）";
  return "经无状态代理";
}

/** 下载一条调用记录为 JSON 文件（本地自证导出） */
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

  // 承诺 1 自证：本机存储清单 + 一键清除
  const [inventory, setInventory] = useState<LocalInventory | null>(null);
  const [invLoading, setInvLoading] = useState(false);
  const [invError, setInvError] = useState<string | null>(null);
  const [wiping, setWiping] = useState(false);
  const [wiped, setWiped] = useState(false);

  // 读取 localStorage 放在 .then 回调里（订阅式），
  // 避免 react-hooks/set-state-in-effect 误伤；SSR/首帧渲染为空态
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
      setInvError("本机存储清单读取失败：浏览器本地存储暂不可用（可能是隐私模式）。");
    } finally {
      setInvLoading(false);
    }
  }, []);

  const toggleInventory = useCallback(() => {
    if (inventory || invLoading || invError) {
      // 已展开 → 收起；同时刷新一次，避免展示陈旧数据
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

  return (
    <div className={embedded ? "" : "min-h-screen"}>
      {!embedded && (
        <header className="border-b border-border">
          <div className="mx-auto flex h-14 max-w-2xl items-center gap-2 px-4">
            <Button variant="ghost" size="icon" asChild aria-label="返回我的简历">
              <Link href="/dashboard">
                <ArrowLeft className="size-4" />
              </Link>
            </Button>
            <span className="font-semibold">隐私说明</span>
            <div className="ml-auto">
              <ThemeToggle />
            </div>
          </div>
        </header>
      )}

      <main className="mx-auto max-w-2xl space-y-6 px-4 py-8">
        {/* 隐私三句话 + 每条配「如何自证」入口（S5）。embedded 模式下由页面静态政策承载，此处省略 */}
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

                  {/* 承诺 1：一键存储清单 + 一键清除全部本地数据 */}
                  {idx === 0 && (
                    <div className="mt-3 space-y-3">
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
                          description="将删除本浏览器里的全部简历、首筛报告、分享记录、体检快照，以及设置与 API Key。删完无法找回——介意的话，先去设置页导出一份 JSON 备份。"
                          confirmLabel="全部清除"
                          onConfirm={() => void handleWipe()}
                        />
                      </div>

                      {invError && (
                        <p className="text-xs text-destructive">{invError}</p>
                      )}

                      {inventory && (
                        <div className="space-y-2 rounded-lg bg-muted/50 p-3 text-xs">
                          <p className="font-medium">
                            IndexedDB（库：easy-resume）里只有这些：
                          </p>
                          <ul className="space-y-0.5 text-muted-foreground">
                            <li>简历：{inventory.resumes} 条</li>
                            <li>首筛报告：{inventory.reports} 条</li>
                            <li>分享记录（本地凭证）：{inventory.shares} 条</li>
                            <li>体检快照：{inventory.checkupSnapshots} 条</li>
                          </ul>
                          <p className="pt-1 font-medium">
                            localStorage 里只有这些键：
                          </p>
                          {inventory.localStorageKeys.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {inventory.localStorageKeys.map((k) => (
                                <code
                                  key={k}
                                  className="rounded bg-background px-1.5 py-0.5 font-mono"
                                >
                                  {k}
                                </code>
                              ))}
                            </div>
                          ) : (
                            <p className="text-muted-foreground">（空）</p>
                          )}
                          <p className="pt-1 text-muted-foreground">
                            就这些，没有别的。不放心可以打开浏览器开发者工具自己翻。
                          </p>
                          {wiped && (
                            <div className="space-y-2 rounded-md border border-border bg-background p-2">
                              <p className="font-medium text-success-foreground bg-success rounded px-1.5 py-0.5 w-fit">
                                已清除全部本地数据
                              </p>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => window.location.reload()}
                              >
                                <RefreshCw className="size-3.5" /> 刷新页面，从干净状态重新开始
                              </Button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 承诺 2：锚点跳转请求检查器 */}
                  {idx === 1 && (
                    <div className="mt-3">
                      <Button variant="outline" size="sm" onClick={scrollToInspector}>
                        <Eye className="size-3.5" /> 口说无凭，看请求检查器
                      </Button>
                    </div>
                  )}

                  {/* 承诺 3：跳设置页 BYOK，并如实注明代理模式的服务端边界 */}
                  {idx === 2 && (
                    <div className="mt-3 space-y-1.5">
                      <Button variant="outline" size="sm" asChild>
                        <Link href="/settings">
                          <ArrowUpRight className="size-3.5" /> 去设置里配置我的 Key
                        </Link>
                      </Button>
                      <p className="text-xs text-muted-foreground">
                        不开 BYOK 时，首筛请求经 Easy Resume 的无状态代理
                        （/api/screening）转发：只做鉴权与限流，不保存任何内容——
                        下面的检查器会如实标出每次调用走的通道。
                      </p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        )}

        {/* embedded 模式（隐私政策页）：承诺文案由页面静态政策承载，
            这里直接给出「本机存储清单 + 一键清除」自证工具 */}
        {embedded && (
          <Card>
            <CardContent className="p-4">
              <p className="font-semibold">本机存储清单与一键清除</p>
              <p className="mt-1 text-sm text-muted-foreground">
                查看本浏览器 IndexedDB / localStorage 里实际存了什么，并可一键清空。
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
                  description="将删除本浏览器里的全部简历、首筛报告、分享记录、体检快照，以及设置与 API Key。删完无法找回——介意的话，先去设置页导出一份 JSON 备份。"
                  confirmLabel="全部清除"
                  onConfirm={() => void handleWipe()}
                />
              </div>
              {invError && <p className="mt-2 text-xs text-destructive">{invError}</p>}
              {inventory && (
                <div className="mt-3 space-y-2 rounded-lg bg-muted/50 p-3 text-xs">
                  <p className="font-medium">IndexedDB（库：easy-resume）里只有这些：</p>
                  <ul className="space-y-0.5 text-muted-foreground">
                    <li>简历：{inventory.resumes} 条</li>
                    <li>首筛报告：{inventory.reports} 条</li>
                    <li>分享记录（本地凭证）：{inventory.shares} 条</li>
                    <li>体检快照：{inventory.checkupSnapshots} 条</li>
                  </ul>
                  <p className="pt-1 font-medium">localStorage 里只有这些键：</p>
                  {inventory.localStorageKeys.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {inventory.localStorageKeys.map((k) => (
                        <code key={k} className="rounded bg-background px-1.5 py-0.5 font-mono">
                          {k}
                        </code>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted-foreground">（空）</p>
                  )}
                  <p className="pt-1 text-muted-foreground">
                    就这些，没有别的。不放心可以打开浏览器开发者工具自己翻。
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
              )}
            </CardContent>
          </Card>
        )}

        {/* 网络请求检查器（E5.4 / S5：保留最近 N 条，可复制/导出） */}
        <Card id="request-inspector" className="scroll-mt-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Eye className="size-4 text-primary" /> 网络请求检查器
            </CardTitle>
            <CardDescription>
              可自行验证每次 AI 调用发送的内容。保留最近{" "}
              {MAX_AI_REQUEST_RECORDS} 条（新到旧），更早的自动丢弃。
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {records.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                还没有 AI 调用记录。做一次首筛后，这里会展示实际发送的内容。
              </p>
            ) : (
              <>
                {records.map((r, i) => (
                  <div
                    key={`${r.at}-${i}`}
                    className="rounded-lg border border-border"
                  >
                    <div className="flex flex-wrap items-center gap-2 p-3 pb-2 text-xs">
                      <Badge variant="outline">{modeLabel(r)}</Badge>
                      <Badge variant="outline">{r.agentCount} 个 Agent</Badge>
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
                      → {r.endpoint || "未向任何模型服务发送（本地演示）"}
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
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-muted-foreground"
                      >
                        <Trash2 className="size-4" /> 清除全部记录
                      </Button>
                    }
                    title="清除全部请求记录？"
                    description={`将立即删除本机保存的 ${records.length} 条 AI 调用证据，无法找回。`}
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

        <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
          唯一例外：分享快照。当你主动点击「分享报告」时，服务端仅存储脱敏的报告
          JSON（各 Agent 评语/关键词/分数），不含简历正文与姓名，30 天自动删除。
        </div>
      </main>
    </div>
  );
}
