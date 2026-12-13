"use client";

import { useEffect } from "react";
import Link from "next/link";
import { CircleAlert, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * F8-4：根路由段错误边界（Next 约定：error 必须是 Client Component）。
 * 兜底 layout 以下所有未被更内层 error.tsx 捕获的运行时错误。
 * 文案强调 Local First：数据只存浏览器，出错不丢数据。
 */
export default function Error({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <CircleAlert className="size-10 text-destructive" aria-hidden />
      <h1 className="mt-5 text-xl font-bold">页面加载出现异常</h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-foreground/80">
        你的简历数据保存在浏览器本地，不会因页面异常丢失。请点击重试，或返回我的简历列表。
      </p>
      {error.digest ? (
        <p className="mt-2 text-xs text-muted-foreground/70">
          错误编号：{error.digest}
        </p>
      ) : null}
      <div className="mt-6 flex items-center gap-2">
        <Button onClick={() => retry()}>
          <RefreshCw aria-hidden />
          重试
        </Button>
        <Button variant="outline" asChild>
          <Link href="/dashboard">回我的简历</Link>
        </Button>
      </div>
    </div>
  );
}
