import Link from "next/link";
import { ArrowRight, CheckCircle2, ExternalLink, HeartHandshake, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  BYOK_FREE_QUOTA_GUIDES,
  KEY_REQUIRED_FEATURES,
  PREVIEW_MODE_LABEL,
  SPONSOR_INFO,
} from "@/lib/copy";

const BEGINNER_GUIDES = BYOK_FREE_QUOTA_GUIDES.filter((g) => g.recommendedForBeginners);
const KEY_FEATURE_NAMES = KEY_REQUIRED_FEATURES.map((f) => f.name).join("、");

export function FreePromise() {
  return (
    <section id="free-promise" className="scroll-mt-16 overflow-x-clip border-t border-border/80">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold tracking-wider text-primary">
            永久免费 · 无水印 · 费用透明
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
            核心功能永久免费，AI 按需自备密钥
          </h2>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          {/* 永久免费承诺与开源赞助 */}
          <div className="flex min-w-0 flex-col rounded-2xl border border-emerald-500/30 bg-card p-6 shadow-xs sm:p-7">
            <div className="flex min-w-0 items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                  <HeartHandshake className="size-5" aria-hidden />
                </span>
                <h3 className="min-w-0 text-lg font-semibold">{SPONSOR_INFO.freePromiseTitle}</h3>
              </div>
              <span className="shrink-0 rounded-full bg-emerald-500/12 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                ¥0 永久
              </span>
            </div>

            <p className="mt-3.5 text-xs leading-relaxed text-muted-foreground">
              {SPONSOR_INFO.freePromiseDescription}
            </p>

            <ul className="mt-5 min-w-0 flex-1 space-y-3 text-sm leading-relaxed text-foreground/90">
              {SPONSOR_INFO.freeCapabilities.map((item) => (
                <li key={item} className="flex min-w-0 items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-hidden
                  />
                  <span className="min-w-0 break-words">{item}</span>
                </li>
              ))}
              <li className="flex min-w-0 items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-hidden
                />
                <span className="min-w-0 break-words">
                  无个人 API 密钥时，可使用本地体检、{PREVIEW_MODE_LABEL}与一键复制提示词
                </span>
              </li>
            </ul>

            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-border/80 pt-5">
              <Button size="default" asChild className="rounded-xl">
                <Link href="/dashboard">
                  免费开始制作 <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button size="default" variant="outline" asChild className="rounded-xl">
                <a
                  href={SPONSOR_INFO.projectStoryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  开源说明与赞助支持 <ExternalLink className="size-3.5" />
                </a>
              </Button>
            </div>
          </div>

          {/* 个人 API 密钥免费额度指南 */}
          <div className="flex min-w-0 flex-col rounded-2xl border border-border/80 bg-card p-6 shadow-xs sm:p-7">
            <div className="flex min-w-0 items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
                  <KeyRound className="size-5" aria-hidden />
                </span>
                <h3 className="min-w-0 text-lg font-semibold">个人 API 密钥免费额度指南</h3>
              </div>
              <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                按需解锁
              </span>
            </div>

            <p className="mt-3.5 text-xs leading-relaxed text-muted-foreground">
              需要个人 API 密钥的 5 项功能：{KEY_FEATURE_NAMES}。
            </p>

            <ul className="mt-5 min-w-0 flex-1 space-y-2.5">
              {BEGINNER_GUIDES.map((g) => (
                <li
                  key={g.provider}
                  className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-border/80 bg-background/70 px-4 py-3 transition-colors hover:border-primary/40"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">{g.name}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {g.freeQuotaSummary}
                    </p>
                  </div>
                  <a
                    href={g.docsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-primary/10 px-2.5 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-primary/15"
                  >
                    领取密钥 <ExternalLink className="size-3" />
                  </a>
                </li>
              ))}
            </ul>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border/80 pt-5 text-xs">
              <span className="min-w-0 text-muted-foreground">
                支持全部 {BYOK_FREE_QUOTA_GUIDES.length} 家服务商与本机 Ollama
              </span>
              <Link
                href="/settings"
                prefetch={false}
                className="inline-flex shrink-0 items-center gap-1 font-medium text-primary hover:underline"
              >
                前往设置配置 <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
