"use client";

import { motion } from "motion/react";
import {
  Activity,
  Crosshair,
  FileDown,
  Gauge,
  HardDrive,
  KeyRound,
  Lock,
  MapPin,
  ScanLine,
  ServerOff,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AnimatedBar, AnimatedNumber, FadeIn, scoreHex } from "@/components/shared/Animated";
import { AGENTS } from "@/lib/agents";
import { DIMENSION_LABELS } from "@/lib/checkup/engine";
import type { CheckupDimensionId } from "@/lib/types";

/** 分数作「文字色」时用对比度过 AA 的主题变量（scoreHex 只用于图形填充） */
function scoreTextColor(score: number): string {
  if (score >= 80) return "--score-text-high";
  if (score >= 60) return "--score-text-good";
  if (score >= 40) return "--score-text-mid";
  return "--score-text-bad";
}

/* ------------------------------------------------------------------ */
/* 图形一：体检报告卡片（原创 mock，数据仅用于展示）                      */
/* ------------------------------------------------------------------ */

const DEMO_SCORES: Record<CheckupDimensionId, number> = {
  aiTaste: 78,
  quantification: 88,
  ats: 92,
  timeline: 74,
  length: 81,
};
/** 与真实引擎一致：按 config.json 权重加权后四舍五入（78/88/92/74/81 → 83.15 → 83） */
const DEMO_TOTAL = 83;
const DIMENSION_ORDER: CheckupDimensionId[] = [
  "aiTaste",
  "quantification",
  "ats",
  "timeline",
  "length",
];

function ScoreRing({ score }: { score: number }) {
  const r = 34;
  const circ = 2 * Math.PI * r;
  return (
    <div className="relative h-20 w-20 shrink-0">
      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90">
        <circle cx="40" cy="40" r={r} fill="none" strokeWidth="7" className="stroke-muted" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          stroke={scoreHex(score)}
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - score / 100)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <AnimatedNumber value={score} className="font-mono text-xl font-bold" />
        <span className="text-[10px] text-muted-foreground">总分</span>
      </div>
    </div>
  );
}

function CheckupGraphic() {
  return (
    <div className="w-full rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Activity className="size-4 text-primary" />
          <span className="text-sm font-semibold">简历体检报告</span>
        </div>
        <Badge variant="secondary" className="font-mono">实时</Badge>
      </div>
      <div className="mt-4 flex items-center gap-5">
        <ScoreRing score={DEMO_TOTAL} />
        <p className="text-xs leading-relaxed text-muted-foreground">
          停笔 800ms 即出分，
          <br />
          问题可一键定位到段落。
        </p>
      </div>
      <div className="mt-4 space-y-2.5">
        {DIMENSION_ORDER.map((d) => (
          <div key={d} className="grid grid-cols-[76px_1fr_28px] items-center gap-2 text-xs">
            <span className="text-muted-foreground">{DIMENSION_LABELS[d]}</span>
            <AnimatedBar value={DEMO_SCORES[d]} />
            <span className="text-right font-mono tabular-nums">{DEMO_SCORES[d]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 图形二：5 位 HR 首筛结果卡片（原创 mock）                             */
/* ------------------------------------------------------------------ */

function ScreeningGraphic() {
  return (
    <div className="w-full rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <ScanLine className="size-4 text-primary" />
          <span className="text-sm font-semibold">5 位大厂 HR 的六秒首筛</span>
        </div>
        <Badge variant="secondary" className="font-mono">4/5 通过</Badge>
      </div>
      <div className="mt-4 space-y-2.5">
        {AGENTS.map((a, i) => {
          const passed = i !== 3;
          const score = [86, 79, 82, 54, 88][i];
          return (
            <div
              key={a.id}
              className="flex items-center gap-3 rounded-lg border border-border bg-background px-3 py-2"
            >
              <span
                className="flex size-7 shrink-0 items-center justify-center rounded-full text-sm"
                style={{ backgroundColor: `${a.accentColor}26` }}
              >
                {a.avatar}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium">{a.displayName}</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {passed ? "六秒记住：性能优化 · 组件库" : "只有技能清单，看不出深度"}
                </p>
              </div>
              <span
                className="font-mono text-xs font-semibold tabular-nums"
                style={{ color: `var(${scoreTextColor(score)})` }}
              >
                {score}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 面板骨架                                                            */
/* ------------------------------------------------------------------ */

function FeaturePanel({
  label,
  title,
  desc,
  points,
  graphic,
  reverse = false,
}: {
  label: string;
  title: string;
  desc: string;
  points: { icon: React.ReactNode; title: string; desc: string }[];
  graphic: React.ReactNode;
  reverse?: boolean;
}) {
  return (
    <FadeIn className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
      <div className={reverse ? "lg:order-2" : ""}>
        <Badge variant="secondary">{label}</Badge>
        <h3 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">{title}</h3>
        <p className="mt-3 leading-relaxed text-muted-foreground">{desc}</p>
        <div className="mt-6 space-y-4">
          {points.map((p) => (
            <div key={p.title} className="flex gap-3">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                {p.icon}
              </span>
              <div>
                <p className="text-sm font-semibold">{p.title}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">{p.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className={reverse ? "lg:order-1" : ""}>{graphic}</div>
    </FadeIn>
  );
}

/* ------------------------------------------------------------------ */
/* 汇总：特性区                                                         */
/* ------------------------------------------------------------------ */

export function Features() {
  return (
    <section id="features" className="border-t border-border bg-muted/30">
      <div className="mx-auto max-w-5xl px-4 py-16 sm:py-20">
        {/* 引言 */}
        <FadeIn className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight">
            为什么用 Easy Resume 写简历？
          </h2>
          <p className="mt-3 text-muted-foreground">
            我们不做「AI 帮你美化简历」，我们做「AI
            帮你挨打」——在投递之前，让你看清简历在真实筛选里的样子。
          </p>
        </FadeIn>

        <div className="mt-14 space-y-20">
          <FeaturePanel
            label="本地引擎 · AI 驱动"
            title="实时体检，五维打分"
            desc="边写边体检，停笔即出分。0–100 总分之外，还有五个维度逐项拆解：哪里 AI 味太重、哪里缺数字、ATS 能不能读懂，全都看得见。"
            points={[
              {
                icon: <Gauge className="size-4" />,
                title: "五个维度，逐项打分",
                desc: "AI味 / 量化密度 / ATS 兼容 / 时间线 / 篇幅，权重公开透明。",
              },
              {
                icon: <MapPin className="size-4" />,
                title: "问题一键定位",
                desc: "每条建议都关联到具体段落，点一下就跳到要改的地方。",
              },
            ]}
            graphic={<CheckupGraphic />}
          />

          <FeaturePanel
            reverse
            label="多人格 · AI 首筛"
            title="5 位「大厂 HR」，六秒定去留"
            desc="一键触发 5 个风格迥异的 HR 人格并行首筛：有人盯数据，有人数「我」和「我们」，有人逐月核对时间线。每人给出六秒记住的关键词、第一印象分、过或不过，外加一句毒舌和一条能落地的建议。"
            points={[
              {
                icon: <Users className="size-4" />,
                title: "五种口味，各有所盯",
                desc: "宇宙厂看数据、企鹅厂看协作、福报厂看业务、外企看深度、体制内看稳定。",
              },
              {
                icon: <Crosshair className="size-4" />,
                title: "毒舌但能落地",
                desc: "每一句批评都配一条可操作建议，指到具体段落。",
              },
            ]}
            graphic={<ScreeningGraphic />}
          />
        </div>
      </div>

      {/* 隐私区：三句话 */}
      <div className="border-t border-border">
        <div className="mx-auto max-w-5xl px-4 py-16">
          <FadeIn className="mx-auto max-w-2xl text-center">
            <Badge variant="secondary">隐私优先 · Local First</Badge>
            <h2 className="mt-3 text-3xl font-bold tracking-tight">
              你的简历，只存在你的设备里
            </h2>
            <p className="mt-3 text-muted-foreground">
              没有账号，没有云端数据库。三句话说清楚我们的边界：
            </p>
          </FadeIn>
          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {[
              {
                icon: <Lock className="size-4" />,
                title: "数据不出浏览器",
                desc: "简历存在你设备的 IndexedDB 里，除非你主动导出或分享，永不离开。",
              },
              {
                icon: <ServerOff className="size-4" />,
                title: "AI 是临时工",
                desc: "每次 AI 评估只发送必要片段，无状态调用，服务器不保存任何内容。",
              },
              {
                icon: <KeyRound className="size-4" />,
                title: "极客模式 BYOK",
                desc: "用自己的 API Key 直连模型商，请求不经我们手，且不限次数。",
              },
            ].map((c) => (
              <FadeIn key={c.title} className="rounded-xl border border-border bg-card p-5">
                <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  {c.icon}
                </span>
                <p className="mt-3 text-sm font-semibold">{c.title}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{c.desc}</p>
              </FadeIn>
            ))}
          </div>
          <FadeIn delay={0.1} className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <HardDrive className="size-3.5" /> 服务端不留简历（分享快照 30 天过期）
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileDown className="size-3.5" /> PDF / JSON / Markdown 导出
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ScanLine className="size-3.5" /> 内置网络请求检查器，可自行审计
            </span>
          </FadeIn>
        </div>
      </div>
    </section>
  );
}
