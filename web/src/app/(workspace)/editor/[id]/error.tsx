"use client";

import { useEffect } from "react";
import Link from "next/link";
import { CircleAlert, Download, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEditor } from "@/lib/store";
import { exportResumeJSON } from "@/lib/export";

/**
 * F8-4：editor/[id] 路由段错误边界（Client Component 约定）。
 * 编辑器内抛错时，简历数据通常仍完整保存在浏览器本地（store 内存 + IndexedDB）——
 * 优先引导「先导出 JSON 备份，再恢复」，避免用户带伤继续编辑。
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
      <h1 className="mt-5 text-xl font-bold">编辑器出了点小状况</h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        你的简历数据仍在浏览器本地，没有丢。保险起见，先把当前内容导出成
        JSON 备份，再尝试恢复。
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        {resume ? (
          <Button onClick={() => exportResumeJSON(resume)}>
            <Download aria-hidden />
            先导出 JSON 备份
          </Button>
        ) : null}
        <Button variant={resume ? "outline" : "default"} onClick={() => retry()}>
          <RefreshCw aria-hidden />
          重试恢复
        </Button>
        <Button variant="outline" asChild>
          <Link href="/dashboard">回我的简历</Link>
        </Button>
      </div>
    </div>
  );
}
