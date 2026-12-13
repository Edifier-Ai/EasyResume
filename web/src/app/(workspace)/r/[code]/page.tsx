import Link from "next/link";
import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowRight, Clock } from "lucide-react";
import { AGENTS, AGENT_DISCLAIMER } from "@/lib/agents";
import { HrAvatar } from "@/components/screening/HrAvatar";
import { lookupShareForClient } from "@/lib/share-store";
import {
  checkShareReadRateLimit,
  isStoredShareCode,
  shouldLookupShareMetadata,
  unlockCookieName,
} from "@/lib/share-request-security";
import { SharePasswordGate } from "./SharePasswordGate";
import { ShareReportView } from "./ShareReportView";

export const dynamic = "force-dynamic";

const BASE_ROBOTS = {
  index: false,
  follow: true,
  googleBot: { index: false, follow: true },
} as const;

function genericShareMetadata(): Metadata {
  const title = "简历体检与 5 种招聘视角首筛报告";
  const description =
    "Easy Resume：本地优先简历制作、七维体检与 5 种招聘视角首筛。欢迎免费体检你的简历。";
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
 * 分享页元数据策略：
 * - 一律 noindex；
 * - 绝不累加浏览量（countView: false）；
 * - 密码保护链接绝不在 metadata 泄露分数或评语。
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  if (!shouldLookupShareMetadata(code)) return genericShareMetadata();

  const cookieStore = await cookies();
  const unlockToken = cookieStore.get(unlockCookieName(code))?.value;
  const lookup = lookupShareForClient(code, { unlockToken, countView: false });

  if (lookup.status === "missing") {
    return { title: "分享报告", robots: BASE_ROBOTS };
  }

  if (lookup.status === "expired") {
    const title = "这份简历报告已过期";
    const description =
      "该分享快照已按约定有效期自动删除。Easy Resume：免费本地七维体检与 5 种招聘视角首筛。";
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

  if (lookup.status === "locked") {
    const title = "受密码保护的简历评估报告";
    const description = "该分享报告已启用访问密码保护，输入密码后即可查看脱敏报告。";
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

  const snapshot = lookup.snapshot;
  const isPreview = Boolean(snapshot.isPreview || snapshot.isDemo);
  const previewSuffix = isPreview ? "（效果预览 · 示例）" : "";
  const title =
    snapshot.shareKind === "checkup" && snapshot.checkupSummary
      ? `简历本地七维体检报告：${snapshot.checkupSummary.total} 分${previewSuffix}`
      : `简历 5 种招聘视角首筛：${snapshot.passCount}/${snapshot.total} 个视角通过${previewSuffix}`;
  const description =
    "Easy Resume：本地优先简历制作、七维体检与 5 种招聘视角首筛。免费体检我的简历，无需注册。";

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

  const cookieStore = await cookies();
  const unlockToken = cookieStore.get(unlockCookieName(code))?.value;
  // 仅在真正渲染正文时原子累加浏览次数（加密锁态不累加）
  const lookup = lookupShareForClient(code, { unlockToken, countView: true });

  if (lookup.status === "missing") notFound();
  if (lookup.status === "expired") return <ExpiredShare />;
  if (lookup.status === "locked") return <SharePasswordGate meta={lookup.meta} />;
  return <ShareReportView snapshot={lookup.snapshot} />;
}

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

function ExpiredShare() {
  return (
    <div className="dark min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 text-slate-100">
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-white/5 ring-1 ring-white/10">
          <Clock className="size-6 text-slate-400" />
        </div>
        <h1 className="text-2xl font-bold">这份分享报告已到期并自动删除</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-400">
          报告快照已按发布时设定的有效期自动清理，服务端不再保留任何内容。
        </p>

        <div className="mt-8 flex justify-center -space-x-2">
          {AGENTS.map((a) => (
            <span key={a.id} title={a.displayName} className="rounded-full ring-2 ring-slate-900">
              <HrAvatar agentId={a.id} size={44} />
            </span>
          ))}
        </div>
        <p className="mt-4 text-sm text-slate-300">
          本地七维体检开箱免费，5 种招聘视角首筛随时体验。
        </p>

        <Link
          href="/#try-checkup"
          className="mt-6 block rounded-xl bg-primary py-4 text-lg font-semibold text-white shadow-lg transition-transform hover:scale-[1.02]"
        >
          免费体检我的简历 →
        </Link>

        <Link
          href="/dashboard"
          className="group mt-4 flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] px-4 py-3 text-left text-sm ring-1 ring-white/10 transition-colors hover:bg-white/[0.08]"
        >
          <span className="text-slate-400">
            由 <span className="font-medium text-slate-200">Easy Resume</span> 提供
            <span className="mx-1.5 text-slate-600">·</span>
            免费在线简历制作 + 本地七维体检 + 5 种招聘视角首筛
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-medium text-sky-300">
            进入工作台
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>

        <p className="mt-6 text-xs text-slate-500">{AGENT_DISCLAIMER}</p>
      </div>
    </div>
  );
}
