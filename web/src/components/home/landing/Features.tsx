"use client";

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
import {
  AnimatedBar,
  FadeIn,
  ScoreRing,
  scoreTextColor,
} from "@/components/shared/Animated";
import { AGENTS } from "@/lib/agents";
import { DIMENSION_LABELS } from "@/lib/checkup/engine";
import type { CheckupDimensionId } from "@/lib/types";
import { HrAvatar } from "@/components/screening/HrAvatar";

/* ------------------------------------------------------------------ */
/* 图形一：体检报告卡片（原创 mock，数据仅用于展示）                      */
/* ------------------------------------------------------------------ */

const DEMO_SCORES: Record<CheckupDimensionId, number> = {
  aiTaste: 78,
  quantification: 88,
  completeness: 80,
  readability: 85,
  ats: 92,
  timeline: 74,
  length: 81,
};
/** 与真实引擎一致：按 config.json 的 7 个维度权重加权后四舍五入。 */
const DEMO_TOTAL = 83;
const DIMENSION_ORDER: CheckupDimensionId[] = [
  "aiTaste",
  "quantification",
  "completeness",
  "readability",
  "ats",
  "timeline",
  "length",
];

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
          停笔即出分，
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
          <span className="text-sm font-semibold">5种招聘视角的 AI 模拟首筛</span>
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
              <HrAvatar agentId={a.id} size={28} className="shrink-0" />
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
            不只免费：语法检查、AI 润色一应俱全。我们还把互联网、外企、体制内等
            五种典型招聘视角做成 AI 模拟首筛，助你在投递前看清简历的真实表现，
            赢在起跑线。
          </p>
        </FadeIn>

        <div className="mt-14 space-y-20">
          <FeaturePanel
            label="本地引擎 · AI 驱动"
            title="实时体检，七维拆解"
            desc="边写边体检，停笔即出分。0–100 总分之外，用七个可解释维度拆开表达、证据、完整度、阅读效率与投递兼容性。"
            points={[
              {
                icon: <Gauge className="size-4" />,
                title: "七个维度，逐项打分",
                desc: "表达可信度 / 成果证据 / 信息完整度 / 阅读效率 / ATS / 时间线 / 篇幅，权重公开透明。",
              },
              {
                icon: <MapPin className="size-4" />,
                title: "定位、预览、再采纳",
                desc: "每条建议关联原文；安全格式项可直接修复，内容改写先预览再写回。",
              },
            ]}
            graphic={<CheckupGraphic />}
          />

          <FeaturePanel
            reverse
            label="多人格 · AI 首筛"
            title="5种招聘视角，六秒定去留"
            desc="一键触发 5 个风格迥异的 AI 招聘视角并行首筛：有人盯数据，有人数「我」和「我们」，有人逐月核对时间线。每个视角给出六秒记住的关键词、第一印象分、过或不过，外加一句犀利点评和一条能落地的建议。它们不是真人，而是模拟不同招聘方关注点的 Agent。"
            points={[
              {
                icon: <Users className="size-4" />,
                title: "五种视角，各有所盯",
                desc: "宇宙厂看数据、企鹅厂看协作、福报厂看业务、外企看深度、体制内看稳定。",
              },
              {
                icon: <Crosshair className="size-4" />,
                title: "犀利但能落地",
                desc: "每一句点评都配一条可操作建议，指到具体段落。",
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
                title: "只存在你的设备里",
                desc: "简历默认只保存在你的浏览器；主动运行真实 AI 时，会发送完成任务所需的简历内容。",
              },
              {
                icon: <ServerOff className="size-4" />,
                title: "AI 用完即走",
                desc: "真实 AI 可能需要完整简历；预设模型经无状态代理，自定义接口浏览器直连。",
              },
              {
                icon: <KeyRound className="size-4" />,
                title: "极客模式 BYOK",
                desc: "配置自己的 API：预设模型无状态转发，自定义兼容接口浏览器直连。",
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
              <HardDrive className="size-3.5" /> 服务端不留简历（分享快照 30 天删除）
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
