import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckCircle2, XCircle, FileText } from "lucide-react";
import { AGENTS, AGENT_DISCLAIMER } from "@/lib/agents";
import { getShareStore, isExpired } from "@/lib/share-store";
import type { ShareSnapshot } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "这份简历被 5 位大厂 HR 毒舌了",
  description: "Easy Resume 六秒首筛：5 位大厂 HR 的犀利点评。你的简历能过几关？",
  openGraph: {
    title: "这份简历被 5 位大厂 HR 毒舌了 · Easy Resume",
    description: "5 位大厂 HR 的六秒首筛点评，免费测你的简历能过几关。",
    type: "website",
    locale: "zh_CN",
  },
};

export default async function SharePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const snapshot: ShareSnapshot | undefined = getShareStore().get(code);
  if (!snapshot || isExpired(snapshot)) notFound();

  const pass = snapshot.passCount;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 text-slate-100">
      <div className="mx-auto max-w-2xl px-4 py-10">
        {/* Header */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-white shadow-lg">
            <FileText className="size-6" />
          </div>
          <h1 className="text-2xl font-bold">这份简历，被 5 位大厂 HR 毒舌了</h1>
          <p className="mt-2 text-sm text-slate-400">Easy Resume · 六秒首筛</p>
        </div>

        {/* 通过汇总 */}
        <div className="mb-8 rounded-2xl bg-white/5 p-6 text-center ring-1 ring-white/10">
          <p className="text-5xl font-bold text-primary">
            {pass}
            <span className="text-slate-400"> / {snapshot.total}</span>
          </p>
          <p className="mt-1 text-sm text-slate-400">位 HR 通过初筛</p>
        </div>

        {/* Agent 卡片 */}
        <div className="space-y-4">
          {snapshot.results.map((r) => {
            const agent = AGENTS.find((a) => a.id === r.agentId);
            if (!agent) return null;
            return (
              <div key={r.agentId} className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
                <div className="flex items-center gap-3">
                  <span
                    className="flex size-10 items-center justify-center rounded-full text-xl"
                    style={{ backgroundColor: `${agent.accentColor}33` }}
                  >
                    {agent.avatar}
                  </span>
                  <div className="flex-1">
                    <p className="font-semibold">{agent.displayName}</p>
                    <div className="mt-0.5 flex flex-wrap gap-1">
                      {r.rememberedKeywords.map((k) => (
                        <span key={k} className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-slate-300">
                          {k}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold" style={{ color: agent.accentColor }}>
                      {r.firstImpressionScore}
                    </p>
                    {r.passed ? (
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                        <CheckCircle2 className="size-3.5" /> 过初筛
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs text-red-400">
                        <XCircle className="size-3.5" /> 未过
                      </span>
                    )}
                  </div>
                </div>
                <p className="mt-3 leading-relaxed text-slate-200">“{r.roast}”</p>
              </div>
            );
          })}
        </div>

        {/* 转化 CTA（E4.4） */}
        <Link
          href="/dashboard"
          className="mt-8 block rounded-xl bg-primary py-4 text-center text-lg font-semibold text-white shadow-lg transition-transform hover:scale-[1.02]"
        >
          你的简历能过几关？在 Easy Resume 免费测 →
        </Link>

        <p className="mt-6 text-center text-xs text-slate-500">{AGENT_DISCLAIMER}</p>
        <p className="mt-2 text-center text-xs text-slate-600">
          快照将于 {new Date(snapshot.expiresAt).toLocaleDateString("zh-CN")} 自动删除
        </p>
      </div>
    </div>
  );
}
