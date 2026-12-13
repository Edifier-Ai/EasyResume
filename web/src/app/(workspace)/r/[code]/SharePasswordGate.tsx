"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Loader2, Lock, Sparkles } from "lucide-react";
import { unlockShareSnapshot, type ExtendedShareSnapshot } from "@/lib/share";
import type { LockedShareMeta } from "@/lib/share-store";
import { ShareReportView } from "./ShareReportView";

export function SharePasswordGate({ meta }: { meta: LockedShareMeta }) {
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState<ExtendedShareSnapshot | null>(null);

  if (unlocked) {
    return <ShareReportView snapshot={unlocked} />;
  }

  const isPreview = Boolean(meta.isPreview || meta.isDemo);
  const expiryDate = new Date(meta.expiresAt).toLocaleDateString("zh-CN");

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = password.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const snapshot = await unlockShareSnapshot(meta.code, trimmed);
      setUnlocked(snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : "访问密码不正确，请重试");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dark min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 text-slate-100">
      <div className="mx-auto max-w-md px-4 py-20">
        <div className="rounded-2xl bg-white/5 p-6 text-center ring-1 ring-white/10">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-xl bg-sky-500/15 ring-1 ring-sky-400/30">
            <Lock className="size-6 text-sky-300" />
          </div>
          <h1 className="text-xl font-bold">
            {meta.shareKind === "checkup" ? "输入密码查看体检报告卡" : "输入密码查看首筛报告"}
          </h1>
          <p className="mt-2 text-xs text-slate-400">
            分享者设置了访问密码，验证通过后即可查看脱敏报告内容。
          </p>

          {isPreview && (
            <div className="mt-3 flex items-center justify-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-3 py-1 text-xs font-medium text-amber-300 ring-1 ring-amber-400/35">
                <Sparkles className="size-3.5" /> 效果预览（未调用模型）· 示例
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-3 text-left">
            <label htmlFor="share-password-input" className="block text-xs font-medium text-slate-300">
              访问密码
            </label>
            <input
              id="share-password-input"
              type="password"
              autoComplete="off"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="请输入分享者提供的访问密码"
              className="w-full rounded-xl border border-white/15 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
            {error && <p className="text-xs text-red-400">{error}</p>}
            <button
              type="submit"
              disabled={submitting || password.trim().length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold text-white shadow-lg transition-opacity disabled:opacity-50"
            >
              {submitting && <Loader2 className="size-4 animate-spin" />}
              验证并查看报告
            </button>
          </form>

          <p className="mt-4 text-xs text-slate-500">
            有效期至 {expiryDate}
            {meta.ttlDays ? `（${meta.ttlDays} 天自动删除）` : ""}
          </p>
        </div>

        <Link
          href="/#try-checkup"
          className="mt-6 block rounded-xl bg-white/[0.06] py-3 text-center text-sm font-medium text-sky-300 ring-1 ring-white/10 transition-colors hover:bg-white/10"
        >
          免费体检我的简历 →
        </Link>
      </div>
    </div>
  );
}
