"use client";

import Link from "next/link";
import {
  Activity,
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
          <span className="text-sm font-semibold">本地七维体检报告</span>
        </div>
        <Badge variant="secondary" className="font-mono">实时</Badge>
      </div>
      <div className="mt-4 flex items-center gap-5">
        <ScoreRing score={DEMO_TOTAL} />
        <p className="text-xs leading-relaxed text-muted-foreground">
          停笔即出分，
          <br />
          问题可一键定位到具体段落。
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
/* 图形二：5 种招聘视角首筛结果卡片（原创 mock）                         */
/* ------------------------------------------------------------------ */

function ScreeningGraphic() {
  return (
    <div className="w-full rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <ScanLine className="size-4 text-primary" />
          <span className="text-sm font-semibold">5 种招聘视角首筛</span>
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
            串联旧简历导入、排版编辑、本地七维体检与 JD 匹配。配置个人 API 密钥后，还可叠加 5 种招聘视角首筛与追问。
          </p>
        </FadeIn>

        <div className="mt-14 space-y-20">
          <FeaturePanel
            label="永久免费 · 本地规则引擎"
            title="本地七维体检与 JD 关键词匹配"
            desc="停笔即出分。除 0–100 总分外，按七个公开权重维度拆解表达、证据、完整度、阅读效率与投递兼容性，并支持对照目标岗位 JD 检查关键词覆盖。"
            points={[
              {
                icon: <Gauge className="size-4" />,
                title: "七个公开维度逐项打分",
                desc: "表达可信度、成果证据、信息完整度、阅读效率、ATS 兼容、时间线与篇幅，权重与规则全部公开。",
              },
              {
                icon: <MapPin className="size-4" />,
                title: "问题定位到段落，先对比再写回",
                desc: "每条问题都能直达对应段落。改写前后展示清晰对比，确认后再写回并支持撤销。",
              },
            ]}
            graphic={<CheckupGraphic />}
          />

          <FeaturePanel
            reverse
            label="个人 API 密钥 · 多视角陪练"
            title="5 种招聘视角首筛与二/三轮追问"
            desc="配置个人 API 密钥后，5 种典型招聘视角并行扫读简历，给出首筛印象分、通过结果与具体建议。首筛后支持发起二/三轮追问；未配置密钥时展示效果预览（未调用模型）。"
            points={[
              {
                icon: <Users className="size-4" />,
                title: "5 种招聘视角各有侧重",
                desc: "宇宙厂看数据、企鹅厂看协作、福报厂看业务、外企看深度、体制内看稳定（虚构模拟角色，与真实公司无关）。",
              },
              {
                icon: <Crosshair className="size-4" />,
                title: "追问补充事实，直接落回正文",
                desc: "每条点评定位到具体段落。二/三轮追问补充真实细节后，可转入 AI 简历陪练写回简历。",
              },
            ]}
            graphic={<ScreeningGraphic />}
          />
        </div>

        {/* 核心辅助能力 */}
        <FadeIn className="mt-16 grid gap-4 sm:grid-cols-3">
          {[
            {
              icon: <FileUp className="size-4" />,
              badge: "永久免费",
              title: "多格式导入与无水印导出",
              desc: "支持 PDF（文字提取与扫描件本地识别）、纯文本、JSON Resume 与 LinkedIn 导入；免费导出 PDF、Word（DOCX）、JSON 与 Markdown。",
            },
            {
              icon: <SearchCheck className="size-4" />,
              badge: "永久免费",
              title: "JD 匹配、多版本与投递看板",
              desc: "粘贴岗位描述核对关键词与命中来源。支持按目标 JD 派生版本、对比差异，并在本地投递看板追踪投递进度。",
            },
            {
              icon: <MessageSquareMore className="size-4" />,
              badge: "需个人 API 密钥",
              title: "深度体检、对话改写与配套文案",
              desc: "支持深度体检、对话改写、JD 语义分析，以及求职配套文案与中英双语翻译。无密钥时可一键复制提示词。",
            },
          ].map((item) => (
            <div key={item.title} className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  {item.icon}
                </span>
                <Badge variant="outline" className="text-[11px] font-normal">
                  {item.badge}
                </Badge>
              </div>
              <p className="mt-3 text-sm font-semibold">{item.title}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.desc}</p>
            </div>
          ))}
        </FadeIn>
      </div>

      {/* 隐私区：本页唯一一处完整隐私与数据边界说明 */}
      <div className="border-t border-border">
        <div className="mx-auto max-w-5xl px-4 py-16">
          <FadeIn className="mx-auto max-w-2xl text-center">
            <Badge variant="secondary">隐私优先 · 本地保存</Badge>
            <h2 className="mt-3 text-3xl font-bold tracking-tight">
              简历默认只保存在当前设备
            </h2>
            <p className="mt-3 text-muted-foreground">
              无需注册账号，不建云端简历库。数据流向全程公开可查：
            </p>
          </FadeIn>
          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {[
              {
                icon: <Lock className="size-4" />,
                title: "简历内容默认存本机",
                desc: "简历、体检记录、撤销历史与投递看板仅保存在当前浏览器。编辑、换模板与本地体检完全不上传内容。",
              },
              {
                icon: <ShieldCheck className="size-4" />,
                title: "发给模型前自动脱敏",
                desc: "仅在主动调用大模型时发送任务所需正文。外发前自动剥离隐藏项与联系方式，预设中转通道不留存数据。",
              },
              {
                icon: <KeyRound className="size-4" />,
                title: "自备密钥与可关闭纯计数统计",
                desc: "支持 10 家模型服务商与自定义接口。工作台仅记录可随时关闭的匿名纯计数事件（不含正文与个人信息），全程可核对。",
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
              <HardDrive className="size-3.5" /> 主动发布的脱敏分享支持 7/30/90 天到期自动删除
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileDown className="size-3.5" /> PDF / DOCX / JSON / Markdown 免费无水印导出
            </span>
            <Link href="/privacy" className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline">
              <ScanLine className="size-3.5" /> 打开隐私页与网络请求检查器 →
            </Link>
          </FadeIn>
        </div>
      </div>
    </section>
  );
}
