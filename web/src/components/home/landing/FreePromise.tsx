import Link from "next/link";
import { ArrowRight, CheckCircle2, ExternalLink, HeartHandshake, KeyRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
    <section id="free-promise" className="scroll-mt-16 overflow-x-clip border-t border-border">
      <div className="mx-auto max-w-5xl px-4 py-16 sm:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="secondary">永久免费 · 无水印 · 透明成本</Badge>
          <h2 className="mt-3 text-3xl font-bold tracking-tight">
            永久免费承诺与个人 API 密钥指南
          </h2>
          <p className="mt-3 text-foreground/80">
            核心制作、体检与全格式导出永久免费开放。仅启用 5 项大模型功能时，按需自备个人 API 密钥。
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          {/* 永久免费承诺与开源赞助 */}
          <div className="flex min-w-0 flex-col rounded-xl border border-border bg-card p-6 shadow-sm">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-success/10 text-success">
                <HeartHandshake className="size-4" />
              </span>
              <h3 className="min-w-0 text-lg font-semibold">{SPONSOR_INFO.freePromiseTitle}</h3>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-foreground/80">
              {SPONSOR_INFO.freePromiseDescription}
            </p>
            <ul className="mt-4 min-w-0 flex-1 space-y-2.5 text-sm leading-relaxed text-foreground/85">
              {SPONSOR_INFO.freeCapabilities.map((item) => (
                <li key={item} className="flex min-w-0 items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                  <span className="min-w-0 break-words">{item}</span>
                </li>
              ))}
              <li className="flex min-w-0 items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                <span className="min-w-0 break-words">
                  无个人 API 密钥时，可使用本地体检、{PREVIEW_MODE_LABEL}分享与一键复制提示词到外部 AI 工具
                </span>
              </li>
            </ul>
            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-border pt-4">
              <Button size="sm" asChild>
                <Link href="/dashboard">
                  免费开始制作 <ArrowRight className="size-3.5" />
                </Link>
              </Button>
              <Button size="sm" variant="outline" asChild>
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
          <div className="flex min-w-0 flex-col rounded-xl border border-border bg-card p-6 shadow-sm">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <KeyRound className="size-4" />
              </span>
              <h3 className="min-w-0 text-lg font-semibold">个人 API 密钥免费额度领取指南</h3>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-foreground/80">
              需要个人 API 密钥的 5 项功能：{KEY_FEATURE_NAMES}。
            </p>
            <ul className="mt-4 min-w-0 flex-1 space-y-2.5">
              {BEGINNER_GUIDES.map((g) => (
                <li
                  key={g.provider}
                  className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-border bg-background px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{g.name}</p>
                    <p className="truncate text-xs text-foreground/75">
                      {g.freeQuotaSummary}
                    </p>
                  </div>
                  <a
                    href={g.docsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    领取密钥 <ExternalLink className="size-3" />
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs">
              <span className="min-w-0 text-foreground/75">
                共支持全部 {BYOK_FREE_QUOTA_GUIDES.length} 家服务商（含火山方舟与本机模型）
              </span>
              <Link
                href="/settings"
                className="inline-flex shrink-0 items-center gap-1 font-medium text-primary hover:underline"
              >
                前往设置配置 <ArrowRight className="size-3" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
