import { cache } from "react";
import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { CheckCircle2, XCircle, Clock, Sparkles, ArrowRight } from "lucide-react";
import { AGENTS, AGENT_DISCLAIMER } from "@/lib/agents";
import { HrAvatar } from "@/components/screening/HrAvatar";
import { lookupShare } from "@/lib/share-store";
import type { ShareSnapshot } from "@/lib/types";
import { BRAND_ICON_SRC } from "@/lib/brand-assets";
import {
  checkShareReadRateLimit,
  isStoredShareCode,
  shouldLookupShareMetadata,
} from "@/lib/share-request-security";

export const dynamic = "force-dynamic";

/** 同一次 SSR 请求中 generateMetadata 与页面正文共享一次 SQLite 查询 */
const cachedLookupShare = cache((code: string) => lookupShare(code));

const BASE_ROBOTS = {
  index: false,
  follow: true,
  googleBot: { index: false, follow: true },
} as const;

function genericShareMetadata(): Metadata {
  const title = "简历 AI 模拟首筛报告";
  const description =
    "Easy Resume 六秒首筛：5 种招聘视角的 AI 模拟点评。你的简历能过几关？本地优先，无需注册。";
  return {
    title,
    description,
    robots: BASE_ROBOTS,
    openGraph: {
      title: `${title} · Easy Resume`,
      description,
      type: "website",
      locale: "zh_CN",
    },
  };
}

/**
 * 分享页策略（P0 §分享页策略）：
 * - 搜索层：一律 noindex（临时报告、含个人结果，不应入索引）。
 * - 社交层：动态生成「不含 PII」的标题与描述——只放通过数/总数与品类，
 *   绝不放姓名、公司、岗位等可识别信息（resumeName 刻意不进 metadata）。
 * - 过期页：返回过期态页面 + metadata 标 unavailable_after，配合 noindex，
 *   不作为 200 软失效页长期滞留（见 ExpiredShare 与下方分支）。
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  // Legacy codes are low entropy. Metadata remains generic and never touches
  // SQLite, so the body render below is the request's only legacy read charge.
  if (!shouldLookupShareMetadata(code)) return genericShareMetadata();

  const lookup = cachedLookupShare(code);

  // 不存在：noindex 兜底（页面本体 notFound）
  if (lookup.status === "missing") {
    return { title: "分享报告", robots: BASE_ROBOTS };
  }

  if (lookup.status === "expired") {
    const title = "这份简历首筛报告已过期";
    const description =
      "该分享快照已按发布时的 30 天承诺自动删除。Easy Resume：5 种招聘视角的 AI 模拟首筛，欢迎免费体验。";
    return {
      title,
      description,
      robots: {
        ...BASE_ROBOTS,
        unavailable_after: lookup.expiredAt,
      },
      openGraph: {
        title: `${title} · Easy Resume`,
        description,
        type: "website",
        locale: "zh_CN",
      },
    };
  }

  const snapshot = lookup.snapshot;
  const title = `一份简历的 AI 模拟首筛：${snapshot.passCount}/${snapshot.total} 个视角通过`;
  const description =
    "Easy Resume 六秒首筛：5 种招聘视角的 AI 模拟点评。你的简历能过几关？本地优先，无需注册。";

  return {
    title,
    description,
    robots: BASE_ROBOTS,
    openGraph: {
      title: `${title} · Easy Resume`,
      description,
      type: "website",
      locale: "zh_CN",
    },
  };
}

export default async function SharePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  if (!isStoredShareCode(code)) notFound();

  const requestHeaders = new Headers(await headers());
  const readLimit = checkShareReadRateLimit(requestHeaders, code);
  if (!readLimit.allowed) {
    return (
      <RateLimitedShare
        code={code}
        retryAfterSeconds={readLimit.retryAfterSeconds}
      />
    );
  }

  // F9-1：只有「不存在」才 404；过期态内联渲染承接回流流量
  const lookup = cachedLookupShare(code);
  if (lookup.status === "missing") notFound();
  if (lookup.status === "expired") return <ExpiredShare />;
  return <ShareView snapshot={lookup.snapshot} />;
}

/** 旧短码匿名读取过快时不触碰存储，也不泄露链接是否存在。 */
function RateLimitedShare({
  code,
  retryAfterSeconds,
}: {
  code: string;
  retryAfterSeconds: number;
}) {
  return (
    <div className="dark min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 text-slate-100">
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-white/5 ring-1 ring-white/10">
          <Clock className="size-6 text-slate-400" />
        </div>
        <h1 className="text-2xl font-bold">访问有点快，请稍后再试</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-400">
          为保护历史分享链接，请约 {retryAfterSeconds} 秒后重新打开本页。
          这不会影响新版高强度分享链接。
        </p>
        <Link
          href={`/r/${code}`}
          prefetch={false}
          className="mt-6 inline-flex rounded-xl bg-primary px-6 py-3 font-semibold text-white shadow-lg transition-transform hover:scale-[1.02]"
        >
          重新尝试
        </Link>
        <Link
          href="/dashboard"
          className="mt-4 block text-sm text-slate-400 underline-offset-4 hover:text-slate-200 hover:underline"
        >
          返回 Easy Resume
        </Link>
      </div>
    </div>
  );
}

/**
 * F9-1：过期态（完整快照已删除，仅由最小过期墓碑承接）。
 * 分享链接常留微信群，过期后是最高意向回流流量——沿用深色视觉，
 * 讲清「已按 30 天承诺删除」+ 转化钩子 + 五位 HR 头像预览。
 * 根节点挂 `dark` 类：本页视觉恒为深色，语义 token（--success 等）
 * 需固定取深色变体，不跟随访客的系统/站点主题。
 */
function ExpiredShare() {
  return (
    <div className="dark min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 text-slate-100">
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-white/5 ring-1 ring-white/10">
          <Clock className="size-6 text-slate-400" />
        </div>
        <h1 className="text-2xl font-bold">这份战报，已完成它的 30 天使命</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-400">
          报告快照已按发布时的 30 天承诺自动删除——说删就删，绝不拖堂。
        </p>

        {/* 五位 HR 徽章预览 */}
        <div className="mt-8 flex justify-center -space-x-2">
          {AGENTS.map((a) => (
            <span key={a.id} title={a.displayName} className="ring-2 ring-slate-900 rounded-full">
              <HrAvatar agentId={a.id} size={44} />
            </span>
          ))}
        </div>
        <p className="mt-4 text-sm text-slate-300">
          5 种招聘视角已就位，就等你的简历来试试。
        </p>

        <Link
          href="/dashboard"
          className="mt-6 block rounded-xl bg-primary py-4 text-lg font-semibold text-white shadow-lg transition-transform hover:scale-[1.02]"
        >
          现场做一个：免费体验简历体检与模拟首筛 →
        </Link>

        {/* 回流钩子：来历说明 + 首页入口（与正常分享页同款，不抢主 CTA） */}
        <Link
          href="/"
          className="group mt-4 flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] px-4 py-3 text-left text-sm ring-1 ring-white/10 transition-colors hover:bg-white/[0.08]"
        >
          <span className="text-slate-400">
            这份简历是用 <span className="font-medium text-slate-200">Easy Resume</span> 做的
            <span className="mx-1.5 text-slate-600">·</span>
            免费在线简历制作 + 本地七维体检 + 5 种招聘视角首筛
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-medium text-sky-300">
            我也要做一份
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>

        <p className="mt-6 text-xs text-slate-500">{AGENT_DISCLAIMER}</p>
      </div>
    </div>
  );
}

function ShareView({ snapshot }: { snapshot: ShareSnapshot }) {
  const pass = snapshot.passCount;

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
          <h1 className="text-2xl font-bold">这份简历，被 5 种招聘视角犀利点评了</h1>
          <p className="mt-2 text-sm text-slate-400">Easy Resume · 六秒首筛</p>
          {/* S3-2：演示态角标——演示结果不能以「真实 HR 点评」面貌传播 */}
          {snapshot.isDemo && (
            <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-400/10 px-3 py-1 text-xs font-medium text-amber-300 ring-1 ring-amber-400/30">
              <Sparkles className="size-3.5" /> 演示结果 · 虚构人格仅供娱乐
            </span>
          )}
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
                  <HrAvatar agentId={agent.id} size={40} className="shrink-0" />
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
                      <span className="inline-flex items-center gap-1 text-xs text-success">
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

        {/* 回流钩子：不动声色的来历说明 + 首页入口，不抢简历主体 */}
        <Link
          href="/"
          className="group mt-4 flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] px-4 py-3 text-sm ring-1 ring-white/10 transition-colors hover:bg-white/[0.08]"
        >
          <span className="text-slate-400">
            这份简历是用 <span className="font-medium text-slate-200">Easy Resume</span> 做的
            <span className="mx-1.5 text-slate-600">·</span>
            免费在线简历制作 + AI 体检 + 5 位 HR 首筛
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-medium text-sky-300">
            我也要做一份
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>

        <p className="mt-6 text-center text-xs text-slate-500">{AGENT_DISCLAIMER}</p>
        <p className="mt-2 text-center text-xs text-slate-600">
          快照将于 {new Date(snapshot.expiresAt).toLocaleDateString("zh-CN")} 自动删除
        </p>
      </div>
    </div>
  );
}
