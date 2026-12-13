import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  Lock,
  Sparkles,
  XCircle,
} from "lucide-react";
import { AGENTS, AGENT_DISCLAIMER } from "@/lib/agents";
import { HrAvatar } from "@/components/screening/HrAvatar";
import { BRAND_ICON_SRC } from "@/lib/brand-assets";
import {
  CHECKUP_DIMENSION_LABELS,
  getShareToneCopy,
  type ExtendedShareSnapshot,
} from "@/lib/share";

function scoreToneClass(score: number): string {
  if (score >= 80) return "text-emerald-400";
  if (score >= 60) return "text-amber-300";
  return "text-red-400";
}

function barToneClass(score: number): string {
  if (score >= 80) return "bg-emerald-400";
  if (score >= 60) return "bg-amber-400";
  return "bg-red-400";
}

export function ShareReportView({ snapshot }: { snapshot: ExtendedShareSnapshot }) {
  const shareKind =
    snapshot.shareKind ??
    (snapshot.checkupSummary && snapshot.results.length === 0 ? "checkup" : "screening");
  const isPreview = Boolean(snapshot.isPreview || snapshot.isDemo);
  const tone = getShareToneCopy({
    roastLevel: snapshot.roastLevel,
    shareKind,
  });
  const ttlText = snapshot.ttlDays ? `${snapshot.ttlDays} 天自动删除` : "到期自动删除";
  const expiryDate = new Date(snapshot.expiresAt).toLocaleDateString("zh-CN");

  return (
    <div className="dark min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 text-slate-100">
      <div className="mx-auto max-w-2xl px-4 py-10">
        {/* Header */}
        <div className="mb-8 text-center">
          <Image
            src={BRAND_ICON_SRC}
            alt=""
            aria-hidden="true"
            width={48}
            height={48}
            className="mx-auto mb-4 size-12 rounded-xl shadow-lg"
          />
          <h1 className="text-2xl font-bold">{tone.pageHeading}</h1>
          <p className="mt-2 text-sm text-slate-400">{tone.subtitle}</p>

          {/* 状态徽标行：效果预览 / 示例 / 访问密码 */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            {isPreview && (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 text-xs font-semibold text-amber-300 ring-1 ring-amber-400/40">
                  <Sparkles className="size-3.5" /> 效果预览（未调用模型）
                </span>
                <span className="inline-flex items-center rounded-full bg-amber-400/10 px-2.5 py-1 text-xs font-medium text-amber-200 ring-1 ring-amber-400/30">
                  示例
                </span>
              </>
            )}
            {snapshot.passwordProtected && (
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-400/10 px-2.5 py-1 text-xs text-sky-300 ring-1 ring-sky-400/30">
                <Lock className="size-3" /> 已通过密码验证
              </span>
            )}
          </div>

          {isPreview && (
            <p className="mx-auto mt-3 max-w-lg rounded-xl bg-amber-400/10 px-4 py-2.5 text-xs leading-relaxed text-amber-200/90 ring-1 ring-amber-400/25">
              该分享为无密钥状态下的效果预览示例（未调用 AI 模型），仅展示评估形式，不代表真实模型结论。
            </p>
          )}
        </div>

        {/* 主体内容：本地体检分报告卡 OR 5 种招聘视角首筛 */}
        {shareKind === "checkup" && snapshot.checkupSummary ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-white/5 p-6 text-center ring-1 ring-white/10">
              <div className="inline-flex items-center gap-1.5 text-xs text-sky-300">
                <ClipboardCheck className="size-4" /> 本地七维体检综合分
              </div>
              <p className="mt-2 text-5xl font-bold text-primary">
                {snapshot.checkupSummary.total}
                <span className="text-2xl text-slate-400"> / 100</span>
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-xs text-slate-300">
                {typeof snapshot.checkupSummary.atsScore === "number" && (
                  <span className="rounded-full bg-white/10 px-3 py-1">
                    ATS 兼容 {snapshot.checkupSummary.atsScore} 分
                  </span>
                )}
                <span className="rounded-full bg-white/10 px-3 py-1">
                  待优化项 {snapshot.checkupSummary.issueCount} 条
                </span>
              </div>
            </div>

            <div className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
              <p className="mb-4 text-sm font-semibold text-slate-200">七维体检明细</p>
              <div className="space-y-3">
                {snapshot.checkupSummary.dimensions.map((dim) => {
                  const label = dim.label || CHECKUP_DIMENSION_LABELS[dim.dimension] || dim.dimension;
                  return (
                    <div key={dim.dimension} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-200">{label}</span>
                        <span className={`font-semibold tabular-nums ${scoreToneClass(dim.score)}`}>
                          {dim.score} 分
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/10">
                        <div
                          className={`h-full rounded-full ${barToneClass(dim.score)}`}
                          style={{ width: `${Math.max(4, dim.score)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {snapshot.checkupSummary.highlights && snapshot.checkupSummary.highlights.length > 0 && (
              <div className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
                <p className="mb-2 text-sm font-semibold text-slate-200">体检摘要</p>
                <ul className="space-y-2 text-sm leading-relaxed text-slate-300">
                  {snapshot.checkupSummary.highlights.map((text, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-sky-400" />
                      <span>{text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* 通过汇总 */}
            <div className="mb-8 rounded-2xl bg-white/5 p-6 text-center ring-1 ring-white/10">
              <p className="text-5xl font-bold text-primary">
                {snapshot.passCount}
                <span className="text-slate-400"> / {snapshot.total}</span>
              </p>
              <p className="mt-1 text-sm text-slate-400">个招聘视角通过首筛</p>
            </div>

            {/* 5 种招聘视角卡片 */}
            <div className="space-y-4">
              {snapshot.results.map((r) => {
                const agent = AGENTS.find((a) => a.id === r.agentId);
                if (!agent) return null;
                return (
                  <div key={r.agentId} className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
                    <div className="flex items-center gap-3">
                      <HrAvatar agentId={agent.id} size={40} className="shrink-0" />
                      <div className="flex-1">
                        <p className="font-semibold">{agent.displayName}</p>
                        <div className="mt-0.5 flex flex-wrap gap-1">
                          {r.rememberedKeywords.map((k) => (
                            <span
                              key={k}
                              className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-slate-300"
                            >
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
                          <span className="inline-flex items-center gap-1 text-xs text-success">
                            <CheckCircle2 className="size-3.5" /> 过首筛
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
          </>
        )}

        {/* 主 CTA：免费体检我的简历 */}
        <Link
          href="/#try-checkup"
          className="mt-8 block rounded-xl bg-primary py-4 text-center text-lg font-semibold text-white shadow-lg transition-transform hover:scale-[1.02]"
        >
          免费体检我的简历 →
        </Link>

        {/* 次入口：进入工作台 */}
        <Link
          href="/dashboard"
          className="group mt-4 flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] px-4 py-3 text-sm ring-1 ring-white/10 transition-colors hover:bg-white/[0.08]"
        >
          <span className="text-slate-400">
            由 <span className="font-medium text-slate-200">Easy Resume</span> 生成
            <span className="mx-1.5 text-slate-600">·</span>
            本地优先制作简历、七维体检与 5 种招聘视角首筛
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-medium text-sky-300">
            进入工作台
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>

        {/* 浏览次数与有效期信息 */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-400">
          {typeof snapshot.viewCount === "number" && (
            <span className="inline-flex items-center gap-1">
              <Eye className="size-3.5" /> 已浏览 {snapshot.viewCount} 次
            </span>
          )}
          <span>
            有效期至 {expiryDate}（{ttlText}）
          </span>
        </div>

        <p className="mt-3 text-center text-xs text-slate-500">{AGENT_DISCLAIMER}</p>
      </div>
    </div>
  );
}
