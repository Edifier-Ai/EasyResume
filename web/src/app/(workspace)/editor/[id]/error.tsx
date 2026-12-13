"use client";

import { useEffect } from "react";
import Link from "next/link";
import { CircleAlert, Download, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEditor } from "@/lib/store";
import { exportResumeJSON } from "@/lib/export";

/**
 * editor/[id] 路由段错误边界：编辑器抛错时引导优先导出备份文件再重试恢复。
 */
export default function EditorError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const resume = useEditor((s) => s.resume);

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <CircleAlert className="size-10 text-destructive" aria-hidden />
      <h1 className="mt-5 text-xl font-bold">页面加载异常，本地简历数据未丢失</h1>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        {resume ? (
          <Button onClick={() => exportResumeJSON(resume)}>
            <Download aria-hidden />
            导出备份文件
          </Button>
        ) : null}
        <Button variant={resume ? "outline" : "default"} onClick={() => retry()}>
          <RefreshCw aria-hidden />
          重试
        </Button>
        <Button variant="outline" asChild>
          <Link href="/dashboard">返回我的简历</Link>
        </Button>
      </div>
    </div>
  );
}
