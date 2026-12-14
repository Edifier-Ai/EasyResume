"use client";

import { useState } from "react";
import { Check, Copy, Laptop } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SITE_NAME, SITE_NAME_ZH, SITE_URL } from "@/lib/site";
import { trackWorkspaceEvent } from "@/lib/workspaceEvents";

/**
 * 移动端低摩擦承接条：
 * 社媒引流访问多为手机端，在内容页与免费工具页提供一键复制带中文品牌说明的链接，
 * 方便用户发到微信文件传输助手后在电脑端继续精排。
 */
export function MobileHandoverBar({
  path = "/",
  hint = "手机先查分看范文，电脑端精排更顺手",
}: {
  path?: string;
  hint?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const cleanPath = path === "/" ? "" : path;
    const url = `${SITE_URL}${cleanPath}`;
    const text = `${SITE_NAME}（${SITE_NAME_ZH}，免费无水印做简历）：${url}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      void trackWorkspaceEvent("mobile_send_to_pc");
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      window.prompt("复制下方链接发到电脑打开：", url);
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card/80 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-2.5 text-sm">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Laptop className="size-4" aria-hidden />
        </span>
        <div>
          <p className="font-semibold text-foreground">{hint}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            复制链接发至微信「文件传输助手」，在电脑浏览器打开免注册继续编辑
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleCopy}
        className="shrink-0 self-start sm:self-center"
      >
        {copied ? (
          <>
            <Check className="size-3.5 text-emerald-600" /> 已复制，可发至电脑
          </>
        ) : (
          <>
            <Copy className="size-3.5" /> 复制网址发电脑
          </>
        )}
      </Button>
    </div>
  );
}
