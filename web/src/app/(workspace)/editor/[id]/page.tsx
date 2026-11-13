"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { FileQuestion, Loader2, RefreshCw, TriangleAlert } from "lucide-react";
import { EditorShell } from "@/components/editor/EditorShell";
import { Button } from "@/components/ui/button";
import { isDbUnavailable } from "@/lib/db";
import { useEditor } from "@/lib/store";

/**
 * 加载结果状态机（F9-2 / F8）：
 * - null（或 forId 与当前 id 不符）：读取中
 * - ready：加载成功，交给 EditorShell
 * - missing：简历不存在——Local First 下别人发来的 editor 链接必然打不开，
 *   明确解释「数据只在创建者的浏览器里」，不再静默 replace("/")
 * - failed：读取失败（存储不可用等），提供重试
 */
type LoadResult =
  | { kind: "ready" }
  | { kind: "missing" }
  | { kind: "failed"; storageDown: boolean };

export default function EditorPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id as string | undefined;

  const resume = useEditor((s) => s.resume);
  const loaded = useEditor((s) => s.loaded);
  const loadResume = useEditor((s) => s.loadResume);
  const flushSave = useEditor((s) => s.flushSave);

  const [result, setResult] = useState<{ forId: string; value: LoadResult } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    loadResume(id)
      .then((r) => {
        if (!cancelled) {
          setResult({ forId: id, value: r ? { kind: "ready" } : { kind: "missing" } });
        }
      })
      .catch((err: unknown) => {
        // F8：db 层失败不再 unhandled rejection——库不可用（含无痕模式/被禁用）
        // 与其他读取异常分开文案，都提供重试
        if (!cancelled) {
          setResult({ forId: id, value: { kind: "failed", storageDown: isDbUnavailable(err) } });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [id, loadResume, attempt]);

  // 离开前落盘
  useEffect(() => {
    return () => {
      void flushSave();
    };
  }, [flushSave]);

  const retryLoad = () => {
    setResult(null);
    setAttempt((n) => n + 1);
  };

  const state = result && result.forId === id ? result.value : null;

  if (state?.kind === "missing") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
        <FileQuestion className="size-10 text-muted-foreground" aria-hidden />
        <h1 className="mt-5 text-xl font-bold">这份简历不存在</h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          Easy Resume 数据只保存在创建它的浏览器里，链接无法跨设备打开。
          如果这是别人发给你的链接，请让 TA 改用「分享」生成分享页；
          如果是你自己的简历，回到当初创建它的那台设备、那个浏览器打开即可——数据还在那里。
        </p>
        <Button className="mt-6" asChild>
          <Link href="/dashboard">去我的简历</Link>
        </Button>
      </div>
    );
  }

  if (state?.kind === "failed") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
        <TriangleAlert className="size-10 text-warning" aria-hidden />
        <h1 className="mt-5 text-xl font-bold">
          {state.storageDown ? "浏览器存储暂时不可用" : "简历读取失败"}
        </h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          {state.storageDown
            ? "本地存储（IndexedDB）当前无法读取——可能处于无痕模式或被浏览器禁用。你的数据没有被删除，恢复存储访问后重试即可。"
            : "读取本地数据时出了点意外，先重试一次；数据仍保存在你的浏览器里。"}
        </p>
        <div className="mt-6 flex items-center gap-2">
          <Button onClick={retryLoad}>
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

  if (!state || state.kind !== "ready" || !loaded || !resume) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return <EditorShell />;
}
