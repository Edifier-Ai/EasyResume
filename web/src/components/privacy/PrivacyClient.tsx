"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Lock, Bot, KeyRound, Eye, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getLastAiRequest, clearLastAiRequest, type LastAiRequest } from "@/lib/privacy";

const PROMISES = [
  {
    icon: Lock,
    title: "你的简历，只存在你的设备里",
    body: "数据永不离开你的浏览器，除非你主动导出或分享。简历与首筛历史全部存在本地 IndexedDB。",
  },
  {
    icon: Bot,
    title: "AI 是无状态临时工",
    body: "每次 AI 评估只发送必要片段，Easy Resume 的服务器不保存任何内容。首筛需要简历全文，属例外，如下如实说明。",
  },
  {
    icon: KeyRound,
    title: "极客模式：用你自己的 API Key",
    body: "AI 请求从你的浏览器直达模型商，我们全程不经手，且不受配额限制。",
  },
];

export function PrivacyClient() {
  const [lastReq, setLastReq] = useState<LastAiRequest | null>(null);

  useEffect(() => {
    setLastReq(getLastAiRequest());
  }, []);

  return (
    <div className="min-h-screen">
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

      <main className="mx-auto max-w-2xl space-y-6 px-4 py-8">
        {/* 隐私三句话（对外文案） */}
        <div className="space-y-3">
          {PROMISES.map((p) => (
            <Card key={p.title}>
              <CardContent className="flex items-start gap-3 p-4">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <p.icon className="size-4" />
                </div>
                <div>
                  <p className="font-semibold">{p.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{p.body}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* 网络请求检查器（E5.4） */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Eye className="size-4 text-primary" /> 网络请求检查器
            </CardTitle>
            <CardDescription>
              可自行验证每次 AI 调用发送的内容。以下是最近一次首筛的记录。
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!lastReq ? (
              <p className="text-sm text-muted-foreground">
                还没有 AI 调用记录。做一次首筛后，这里会展示实际发送的内容。
              </p>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="outline">
                    {lastReq.mode === "byok"
                      ? `BYOK 直连（${lastReq.provider}）`
                      : lastReq.mode === "demo"
                        ? "演示模式（未发送）"
                        : "经无状态代理"}
                  </Badge>
                  <Badge variant="outline">{lastReq.agentCount} 个 Agent</Badge>
                  <span>{new Date(lastReq.at).toLocaleString("zh-CN")}</span>
                </div>
                <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-lg bg-muted/60 p-3 text-xs leading-relaxed">
                  {lastReq.sentContent}
                </pre>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    clearLastAiRequest();
                    setLastReq(null);
                  }}
                >
                  <Trash2 className="size-4" /> 清除记录
                </Button>
              </div>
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
