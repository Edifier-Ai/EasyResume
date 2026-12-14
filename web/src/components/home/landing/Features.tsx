"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  CheckCircle2,
  Crosshair,
  FileDown,
  FileUp,
  Gauge,
  HardDrive,
  KeyRound,
  Lock,
  MapPin,
  MessageSquareMore,
  ScanLine,
  SearchCheck,
  ShieldCheck,
  Target,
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
import { PREVIEW_MODE_LABEL } from "@/lib/copy";
import type { CheckupDimensionId } from "@/lib/types";
import { HrAvatar } from "@/components/screening/HrAvatar";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* 图形一：本地七维体检 + 岗位 JD 匹配交互演示                           */
/* ------------------------------------------------------------------ */

const DEMO_SCORES: Record<CheckupDimensionId, number> = {
  aiTaste: 92,
  quantification: 94,
  completeness: 96,
  readability: 89,
  ats: 100,
  timeline: 95,
  length: 90,
};
const DEMO_TOTAL = 94;
const DIMENSION_ORDER: CheckupDimensionId[] = [
  "aiTaste",
  "quantification",
  "completeness",
  "readability",
  "ats",
  "timeline",
  "length",
];

const JD_DEMO_KEYWORDS = [
  { term: "React / TypeScript", hit: true, where: "工作经历 · 专业技能" },
  { term: "首屏性能优化", hit: true, where: "工作经历（3.2s→1.05s）" },
  { term: "组件库建设", hit: true, where: "工作经历（48 组件）" },
  { term: "Monorepo / CI/CD", hit: true, where: "工作经历 · 技能" },
  { term: "Node.js BFF", hit: false, where: "待补充项目证据" },
  { term: "国际化多语言", hit: false, where: "待补充场景描述" },
] as const;

function CheckupGraphic() {
  const [mode, setMode] = useState<"checkup" | "jd">("checkup");

  return (
    <div className="w-full overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
      <div className="flex items-center justify-between gap-2 border-b border-border/80 bg-muted/35 px-4 py-3">
        <div className="inline-flex rounded-lg border border-border/80 bg-background/80 p-0.5">
          <button
            type="button"
            onClick={() => setMode("checkup")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              mode === "checkup"
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Activity className="size-3.5" aria-hidden />
            本地七维体检
          </button>
          <button
            type="button"
            onClick={() => setMode("jd")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              mode === "jd"
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Target className="size-3.5" aria-hidden />
            岗位 JD 匹配
          </button>
        </div>
        <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
          永久免费
        </span>
      </div>

      {mode === "checkup" ? (
        <div className="p-5">
          <div className="flex items-center gap-5">
            <ScoreRing score={DEMO_TOTAL} />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">边写边算分，点击扣分项直达原句</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                7 项权重公开可查，ATS 低风险校验实时生效，修改前后支持逐条对比。
              </p>
            </div>
          </div>
          <div className="mt-5 space-y-2.5">
            {DIMENSION_ORDER.map((d) => (
              <div key={d} className="grid grid-cols-[76px_1fr_32px] items-center gap-2.5 text-xs">
                <span className="text-muted-foreground">{DIMENSION_LABELS[d]}</span>
                <AnimatedBar value={DEMO_SCORES[d]} />
                <span className="text-right font-mono tabular-nums">{DEMO_SCORES[d]}</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="p-5">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-background/70 px-4 py-3">
            <div>
              <p className="text-xs text-muted-foreground">目标岗位关键词覆盖率</p>
              <p className="mt-0.5 text-sm font-semibold text-foreground">
                核心要求命中 4 / 6 项
              </p>
            </div>
            <span className="font-mono text-2xl font-bold tabular-nums text-primary">67%</span>
          </div>
          <div className="mt-4 space-y-2">
            {JD_DEMO_KEYWORDS.map((kw) => (
              <div
                key={kw.term}
                className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-background/60 px-3 py-2 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={cn(
                      "size-2 shrink-0 rounded-full",
                      kw.hit ? "bg-emerald-500" : "bg-amber-500"
                    )}
                    aria-hidden
                  />
                  <span className="truncate font-medium text-foreground">{kw.term}</span>
                </div>
                <span
                  className={cn(
                    "shrink-0 text-[11px]",
                    kw.hit ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"
                  )}
                >
                  {kw.where}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 图形二：5 种招聘视角首筛与二轮追问交互演示                             */
/* ------------------------------------------------------------------ */

const HR_SHOWCASE_ITEMS = [
  {
    agentId: "universe-factory",
    score: 91,
    passed: true,
    focus: "数据成果 40% · 成长速度 25%",
    roast: "首屏 3.2s→1.05s 与支付转化提升清晰，二轮追问会核实实验流量占比与大促峰值表现。",
  },
  {
    agentId: "penguin-factory",
    score: 86,
    passed: true,
    focus: "协作信号 30% · 稳定性 20%",
    roast: "跨 6 条业务线推行 48 个组件复用有说服力，建议补一句如何平衡定制诉求与版本升级。",
  },
  {
    agentId: "orange-factory",
    score: 88,
    passed: true,
    focus: "业务影响 35% · 数据成果 25%",
    roast: "技术改造直接锚定下单转化与客户续费，建议补充一次突发故障下的兜底决策。",
  },
  {
    agentId: "foreign-capital",
    score: 79,
    passed: true,
    focus: "技术深度 35% · 学历资质 15%",
    roast: "Canvas 2D 与 Web Worker 方案体现深度，补充性能压测方法与架构权衡会更完整。",
  },
  {
    agentId: "system-factory",
    score: 84,
    passed: true,
    focus: "稳定性 35% · 学历证书 35%",
    roast: "两段工作履历连续无空窗、每段均超过两年，学历与获奖记录交代规范。",
  },
] as const;

function ScreeningGraphic() {
  const [activeId, setActiveId] = useState<string>(HR_SHOWCASE_ITEMS[0].agentId);
  const current =
    HR_SHOWCASE_ITEMS.find((item) => item.agentId === activeId) ?? HR_SHOWCASE_ITEMS[0];

  return (
    <div className="w-full overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 bg-muted/35 px-4 py-3">
        <div className="flex items-center gap-2">
          <ScanLine className="size-4 text-primary" aria-hidden />
          <span className="text-xs font-semibold">5 种招聘视角首筛</span>
        </div>
        <span className="rounded-md border border-border bg-background/80 px-2 py-0.5 text-[11px] text-muted-foreground">
          {PREVIEW_MODE_LABEL}
        </span>
      </div>

      <div className="space-y-2 p-4 sm:p-5">
        {AGENTS.map((a) => {
          const item = HR_SHOWCASE_ITEMS.find((h) => h.agentId === a.id) ?? HR_SHOWCASE_ITEMS[0];
          const selected = a.id === current.agentId;
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => setActiveId(a.id)}
              aria-pressed={selected}
              className={cn(
                "w-full rounded-xl border px-3.5 py-2.5 text-left transition-all",
                selected
                  ? "border-primary/50 bg-primary/[0.06] shadow-2xs"
                  : "border-border/75 bg-background/70 hover:border-border hover:bg-muted/40"
              )}
            >
              <div className="flex items-center gap-3">
                <HrAvatar agentId={a.id} size={30} className="shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-semibold text-foreground">{a.displayName}</p>
                    <span
                      className="font-mono text-xs font-bold tabular-nums"
                      style={{ color: `var(${scoreTextColor(item.score)})` }}
                    >
                      {item.score}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{item.focus}</p>
                </div>
              </div>
              {selected && (
                <p className="mt-2.5 border-t border-border/60 pt-2 text-xs leading-relaxed text-foreground/85">
                  {item.roast}
                </p>
              )}
            </button>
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
    <FadeIn className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
      <div className={cn("lg:col-span-6", reverse && "lg:order-2")}>
        <Badge variant="secondary" className="rounded-full px-3 py-1 text-xs font-medium">
          {label}
        </Badge>
        <h3 className="mt-3.5 text-2xl font-bold tracking-tight sm:text-3xl">{title}</h3>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">{desc}</p>
        <div className="mt-6 space-y-4">
          {points.map((p) => (
            <div key={p.title} className="flex gap-3.5">
              <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                {p.icon}
              </span>
              <div>
                <p className="text-sm font-semibold text-foreground">{p.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{p.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className={cn("lg:col-span-6", reverse && "lg:order-1")}>{graphic}</div>
    </FadeIn>
  );
}

/* ------------------------------------------------------------------ */
/* 汇总：特性与隐私区                                                   */
/* ------------------------------------------------------------------ */

export function Features() {
  return (
    <section id="features" className="border-t border-border/80 bg-muted/25">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
        <FadeIn className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold tracking-wider text-primary">全链路简历打磨工作台</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
            写简历、查问题、对岗位，一页完成
          </h2>
        </FadeIn>

        <div className="mt-14 space-y-20">
          <FeaturePanel
            label="永久免费 · 本地实时检测"
            title="本地七维体检与岗位 JD 匹配"
            desc="编辑时实时输出 0–100 总分与 7 项明细得分；粘贴目标岗位招聘要求，立刻标出已命中与漏写的核心技能词。"
            points={[
              {
                icon: <Gauge className="size-4" />,
                title: "七项评分标准全公开",
                desc: "覆盖表达可信度、成果证据、信息完整度、阅读效率、简历自动筛选系统（ATS）兼容、时间线与篇幅，权重公开可查。",
              },
              {
                icon: <MapPin className="size-4" />,
                title: "问题定位到句，对比后再替换",
                desc: "点击扣分项直达原句，修改前后并排对比，随时可撤销回退。",
              },
            ]}
            graphic={<CheckupGraphic />}
          />

          <FeaturePanel
            reverse
            label="个人 API 密钥 · 多视角审阅"
            title="5 种招聘视角首筛与面试追问"
            desc="配置个人 API 密钥后，5 类常见招聘视角并发审阅简历，给出第一印象分、过筛结论与修改建议，并支持二、三轮面试追问。未填密钥时展示效果预览（未调用模型）。"
            points={[
              {
                icon: <Users className="size-4" />,
                title: "5 类审阅偏好各有侧重",
                desc: "宇宙厂看数据、企鹅厂看协作、福报厂看业务、外企看深度、体制内看稳定（均为 AI 模拟角色，与真实企业无关）。",
              },
              {
                icon: <Crosshair className="size-4" />,
                title: "追问补齐细节，整理成改写稿",
                desc: "针对薄弱经历连续深挖，把补充的真实工作细节整理成可直接替换的简历句子。",
              },
            ]}
            graphic={<ScreeningGraphic />}
          />
        </div>

        {/* 核心辅助能力 Bento 三联卡 */}
        <FadeIn className="mt-16 grid gap-5 sm:grid-cols-3">
          {[
            {
              icon: <FileUp className="size-4" />,
              badge: "永久免费",
              badgeTone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
              title: "旧简历导入与无水印导出",
              desc: "支持文字版或扫描版 PDF、纯文本、JSON Resume 与 LinkedIn 导入；免费无水印导出 PDF、Word（DOCX）、JSON 与 Markdown。",
            },
            {
              icon: <SearchCheck className="size-4" />,
              badge: "永久免费",
              badgeTone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
              title: "岗位定制版与投递看板",
              desc: "投不同岗位可一键复制专属版本、查看结构化改动差异，并在本地看板持续跟进每家公司的投递阶段。",
            },
            {
              icon: <MessageSquareMore className="size-4" />,
              badge: "需个人 API 密钥",
              badgeTone: "bg-primary/10 text-primary border-primary/25",
              title: "深度体检、对话改写与双语翻译",
              desc: "支持逐句深度体检、一问一答改写、岗位匹配分析、求职配套文案与中英双语简历。无密钥可一键复制提示词。",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="flex flex-col rounded-2xl border border-border/80 bg-card/95 p-6 shadow-xs transition-colors hover:border-primary/40"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex size-9 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                  {item.icon}
                </span>
                <span className={cn("rounded-full border px-2.5 py-0.5 text-[11px] font-medium", item.badgeTone)}>
                  {item.badge}
                </span>
              </div>
              <h3 className="mt-4 text-base font-semibold text-foreground">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.desc}</p>
            </div>
          ))}
        </FadeIn>
      </div>

      {/* 隐私架构带 */}
      <div className="border-t border-border/80 bg-background/70">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
          <FadeIn className="mx-auto max-w-2xl text-center">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-primary">
              <ShieldCheck className="size-3.5" aria-hidden />
              隐私优先 · 本地保存
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">
              简历默认只保存在当前浏览器
            </h2>
          </FadeIn>

          <div className="mt-10 grid gap-5 sm:grid-cols-3">
            {[
              {
                icon: <Lock className="size-4" />,
                title: "默认存本机，无需账号",
                desc: "简历、体检记录、撤销历史与投递看板仅保存在当前浏览器。日常编辑、换模板与本地体检全程不联网。",
              },
              {
                icon: <ShieldCheck className="size-4" />,
                title: "发给模型前自动隐去联系方式",
                desc: "点击运行 AI 功能时才会发送简历正文，自动剔除手机号、邮箱及已隐藏模块，官方中转通道不保存记录。",
              },
              {
                icon: <KeyRound className="size-4" />,
                title: "自备密钥，匿名统计可随时关闭",
                desc: "支持 10 家模型服务商与本机 Ollama。仅统计新建、导出等基础功能使用次数（不含简历内容与个人信息），可随时关闭。",
              },
            ].map((c) => (
              <FadeIn
                key={c.title}
                className="rounded-2xl border border-border/80 bg-card/90 p-6 shadow-xs"
              >
                <span className="flex size-9 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                  {c.icon}
                </span>
                <h3 className="mt-4 text-sm font-semibold text-foreground">{c.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{c.desc}</p>
              </FadeIn>
            ))}
          </div>

          <FadeIn
            delay={0.08}
            className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground"
          >
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden />
              公开分享报告支持 7 / 30 / 90 天到期自动删除
            </span>
            <span className="inline-flex items-center gap-1.5">
              <HardDrive className="size-3.5" aria-hidden />
              JSON 完整备份随时导出与恢复
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileDown className="size-3.5" aria-hidden />
              PDF / Word / JSON / Markdown 免费无水印导出
            </span>
            <Link
              href="/privacy"
              prefetch={false}
              className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
            >
              <ScanLine className="size-3.5" aria-hidden /> 查看隐私政策与网络请求检查器 →
            </Link>
          </FadeIn>
        </div>
      </div>
    </section>
  );
}
