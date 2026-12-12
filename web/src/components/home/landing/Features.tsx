"use client";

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
          <span className="text-sm font-semibold">5 种招聘视角的 AI 模拟首筛</span>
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
            把「旧简历导入 → 排版编辑 → 本地七维体检与 JD 匹配 → 5 种招聘视角首筛与追问」串成一条完整链路，
            帮你在投递前先发现硬伤与盲区。
          </p>
        </FadeIn>

        <div className="mt-14 space-y-20">
          <FeaturePanel
            label="开箱免费 · 本地引擎"
            title="实时体检，七维拆解 + JD 关键词匹配"
            desc="边写边体检，停笔即出分。除 0–100 总分外，用七个权重公开的维度拆开表达、证据、完整度、阅读效率与投递兼容性，并支持对照目标岗位 JD 检查关键词覆盖。"
            points={[
              {
                icon: <Gauge className="size-4" />,
                title: "七个维度，逐项打分",
                desc: "表达可信度 / 成果证据 / 信息完整度 / 阅读效率 / ATS / 时间线 / 篇幅，规则与权重全部公开。",
              },
              {
                icon: <MapPin className="size-4" />,
                title: "定位到段落，先预览再采纳",
                desc: "每条问题都能直接跳到对应段落；改写建议展示前后差异，确认后再写回，并支持一键撤销。",
              },
            ]}
            graphic={<CheckupGraphic />}
          />

          <FeaturePanel
            reverse
            label="配置个人 API 密钥 · 多视角陪练"
            title="5 种招聘视角首筛 + 二/三轮追问"
            desc="配置个人 API 密钥后，可一键让 5 种典型招聘视角并行扫读：有人盯数据，有人看协作，有人逐月核对时间线。除首筛印象分、过/不过与可落地建议外，还能进入二/三轮面试式追问与对话改写。无密钥时提供明确标注的效果预览。"
            points={[
              {
                icon: <Users className="size-4" />,
                title: "5 种招聘视角，各有所盯",
                desc: "宇宙厂看数据、企鹅厂看协作、福报厂看业务、外企看深度、体制内看稳定（非真人，不代表真实公司）。",
              },
              {
                icon: <Crosshair className="size-4" />,
                title: "犀利点评 + 可落地改写闭环",
                desc: "每条点评指到具体段落，二/三轮追问后可直接转入 AI 陪练把补充事实写回简历。",
              },
            ]}
            graphic={<ScreeningGraphic />}
          />
        </div>

        {/* 已上线高效能力条（M1.5 能力展示） */}
        <FadeIn className="mt-16 grid gap-4 sm:grid-cols-3">
          {[
            {
              icon: <FileUp className="size-4" />,
              badge: "开箱免费",
              title: "旧简历 PDF / OCR / 文本导入",
              desc: "支持拖拽 PDF（文本直提 + 扫描件本地 OCR 兜底）、粘贴纯文本与 JSON 备份恢复，导入前可预览微调。",
            },
            {
              icon: <SearchCheck className="size-4" />,
              badge: "开箱免费",
              title: "JD 关键词匹配与同义词识别",
              desc: "粘贴目标岗位描述，自动提取技能与职责词，中英文按词边界和同义词归一化匹配，改完正文实时更新。",
            },
            {
              icon: <MessageSquareMore className="size-4" />,
              badge: "配密钥可用",
              title: "深度体检、对话改写与追问留档",
              desc: "围绕薄弱经历多轮对话打磨，对比词级修改差异；追问与陪练记录自动保存在本地，关窗不丢失。",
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

      {/* 隐私区：三张互不重复的边界说明 */}
      <div className="border-t border-border">
        <div className="mx-auto max-w-5xl px-4 py-16">
          <FadeIn className="mx-auto max-w-2xl text-center">
            <Badge variant="secondary">隐私优先 · 本地保存</Badge>
            <h2 className="mt-3 text-3xl font-bold tracking-tight">
              你的简历，只存在你的设备里
            </h2>
            <p className="mt-3 text-muted-foreground">
              没有账号，没有云端简历库。三条边界说清楚：
            </p>
          </FadeIn>
          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {[
              {
                icon: <Lock className="size-4" />,
                title: "默认只存当前浏览器",
                desc: "简历、体检历史与界面偏好默认全部保存在你本机浏览器里；编辑、换模板与本地体检完全不上传服务器。",
              },
              {
                icon: <ShieldCheck className="size-4" />,
                title: "发给模型前自动脱敏",
                desc: "只有主动调用真实 AI 时才发送任务所需正文；外发前会自动剥离隐藏项与联系方式，预设通道仅临时中转不留存。",
              },
              {
                icon: <KeyRound className="size-4" />,
                title: "自备密钥，请求全程可核对",
                desc: "支持 DeepSeek、OpenAI、Gemini、阿里云百炼等 10 种主流预设及自定义接口，内置网络请求检查器随时自查外发记录。",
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
              <HardDrive className="size-3.5" /> 服务端不留简历（主动分享的脱敏快照 30 天自动删除）
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileDown className="size-3.5" /> PDF / JSON / Markdown 免费导出
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ScanLine className="size-3.5" /> 内置网络请求检查器，可自行核对
            </span>
          </FadeIn>
        </div>
      </div>
    </section>
  );
}
