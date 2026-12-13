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
          边写边算分，
          <br />
          点击问题直达对应段落。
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
            写简历、查毛病、对岗位，一页搞定
          </h2>
        </FadeIn>

        <div className="mt-14 space-y-20">
          <FeaturePanel
            label="永久免费 · 本地实时检测"
            title="本地七维体检与岗位 JD 匹配"
            desc="写完立刻给出 0–100 总分与 7 项明细得分；粘贴目标岗位招聘要求，还能核对核心技能词有没有漏写。"
            points={[
              {
                icon: <Gauge className="size-4" />,
                title: "七项评分标准全公开",
                desc: "表达可信度、成果证据、信息完整度、阅读效率、简历自动筛选系统（ATS）兼容、时间线与篇幅，权重公开可查。",
              },
              {
                icon: <MapPin className="size-4" />,
                title: "问题定位到句，对比后再替换",
                desc: "点击扣分项直达原句，修改前后并排对比，不满意随时撤销。",
              },
            ]}
            graphic={<CheckupGraphic />}
          />

          <FeaturePanel
            reverse
            label="个人 API 密钥 · 多视角审阅"
            title="5 种招聘视角首筛与面试追问"
            desc="填入个人 API 密钥后，5 类常见招聘视角同时审阅简历，给出第一印象分、过筛判断与修改建议，并支持二、三轮面试追问。未填密钥时展示效果预览（未调用模型）。"
            points={[
              {
                icon: <Users className="size-4" />,
                title: "5 类审阅偏好各有侧重",
                desc: "宇宙厂看数据、企鹅厂看协作、福报厂看业务、外企看深度、体制内看稳定（均为 AI 模拟角色，与真实企业无关）。",
              },
              {
                icon: <Crosshair className="size-4" />,
                title: "追问补齐细节，整理成改写稿",
                desc: "针对薄弱经历继续追问，把补充的真实工作细节整理成可直接替换的简历句子。",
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
              title: "旧简历导入与无水印导出",
              desc: "支持文字版或扫描版 PDF、纯文本、JSON Resume 与 LinkedIn 导入；免费无水印导出 PDF、Word（DOCX）、JSON 与 Markdown。",
            },
            {
              icon: <SearchCheck className="size-4" />,
              badge: "永久免费",
              title: "岗位定制版与投递看板",
              desc: "投不同岗位可一键复制专属版本、对比改动差异，并在本地看板跟进每家公司的投递进度。",
            },
            {
              icon: <MessageSquareMore className="size-4" />,
              badge: "需个人 API 密钥",
              title: "深度体检、对话改写与双语翻译",
              desc: "支持逐句深度体检、一问一答改写、岗位匹配分析、求职配套文案与中英双语简历。无密钥可一键复制提示词。",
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
              简历默认只保存在当前浏览器
            </h2>
          </FadeIn>
          <div className="mt-10 grid gap-4 sm:grid-cols-3">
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
                desc: "支持 10 家模型服务商与本机 Ollama。仅统计新建、导出等基础功能使用次数（不含任何简历内容与个人信息），可随时关闭。",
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
              <HardDrive className="size-3.5" /> 公开分享报告支持 7 / 30 / 90 天到期自动删除
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileDown className="size-3.5" /> PDF / Word / JSON / Markdown 免费无水印导出
            </span>
            <Link href="/privacy" prefetch={false} className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline">
              <ScanLine className="size-3.5" /> 查看隐私政策与网络请求检查器 →
            </Link>
          </FadeIn>
        </div>
      </div>
    </section>
  );
}
