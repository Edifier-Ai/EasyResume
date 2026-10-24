import { Gauge, MapPin, Scale, AlertTriangle, CheckCircle2 } from "lucide-react";
import { seoPage } from "@/lib/seo";
import {
  ContentHero,
  SectionTitle,
  SubTitle,
  Prose,
  Byline,
  Tldr,
  ContentCta,
  RelatedLinks,
} from "@/components/content/ContentPage";
import { DIMENSION_LABELS } from "@/lib/checkup/engine";
import config from "@/lib/checkup/config.json";

export const metadata = seoPage({
  title: "AI 简历体检：七维打分、适用范围与局限",
  description:
    "Easy Resume 的 AI 简历体检：表达可信度、成果证据、信息完整度、阅读效率、ATS 兼容、时间线、篇幅七个维度 0–100 加权打分，问题一键定位到段落。本文说明它适合什么、不适合什么，以及权重与判断规则。",
  path: "/ai-resume-review",
  ogDescription:
    "AI 简历体检：七维 0–100 打分，问题一键定位。公开权重与判断规则，也说清它的局限。",
  keywords: ["AI 简历体检", "简历体检", "简历评分", "简历诊断", "ATS 兼容检查"],
});

const WEIGHTS = config.weights as Record<string, number>;
const ORDER = [
  "aiTaste",
  "quantification",
  "completeness",
  "readability",
  "ats",
  "timeline",
  "length",
] as const;

const DIM_DESC: Record<(typeof ORDER)[number], string> = {
  aiTaste: "检查表达是否具体可信：句式机械对仗、空泛形容词堆叠、缺乏具体信息都会扣分。",
  quantification: "检查经历是否给出可核对的结果证据；数字、交付物、上线范围、问题闭环都算，不只看数字。",
  completeness: "只检查投递所需的客观字段与核心条目结构，不要求生日、照片、婚育等敏感信息。",
  readability: "检查字号、行高、留白、标题层级与段落密度，看 HR 能否快速扫读。",
  ats: "检查模板与文本结构能否被 ATS 稳定解析：双栏交错、装饰元素、缺失关键字段等。",
  timeline: "逐月核对工作与教育时间线，标出未解释的空窗与重叠。",
  length: "评估篇幅是否落在理想区间（约一页），过短信息量不足、过长重点被稀释。",
};

export default function AiResumeReviewPage() {
  return (
    <div className="min-h-screen">
      <ContentHero
        badge="AI 简历体检"
        title="AI 简历体检：停笔即出分，问题指到段落"
        desc="不是玄学打分。体检引擎按公开的权重与规则，从七个维度给你的简历打 0–100 分，每条问题都能一键跳到要改的地方。本页讲清它怎么算、适合谁、以及它不擅长什么。"
      />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <Byline
          updated="2026-10-24"
          method="权重与阈值来自产品外置配置 config.json，规则见 /methodology/resume-checkup"
          article={{ title: "AI 简历体检：停笔即出分，问题指到段落", path: "/ai-resume-review" }}
        />

        <Tldr>
          AI 简历体检是跑在你浏览器里的本地规则引擎：从表达可信度、成果证据、信息完整度、
          阅读效率、ATS 兼容、时间线、篇幅七个维度打 0–100 分，每条问题标权重、扣分并可一键跳到要改的段落。
          它评的是写法与结构，不是你的能力——当校准器，不当裁判。
        </Tldr>

        <section className="space-y-4">
          <SectionTitle>七个维度，权重公开</SectionTitle>
          <Prose>
            <p>
              总分是七个维度的加权和（0–100）。权重不写死在代码里，而是外置在
              配置文件中，完全公开——你可以自己核对每一分是怎么来的。
            </p>
          </Prose>
          <div className="space-y-3">
            {ORDER.map((d) => (
              <div key={d} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center justify-between">
                  <p className="font-semibold">{DIMENSION_LABELS[d]}</p>
                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-mono font-semibold text-primary">
                    权重 {Math.round(WEIGHTS[d] * 100)}%
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-muted-foreground">{DIM_DESC[d]}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <SectionTitle>它适合什么</SectionTitle>
          <ul className="space-y-2">
            {[
              "投递前自查：快速发现「表达空泛」「缺成果证据」「ATS 读不懂」这类高频硬伤",
              "逐条修改：每条问题都关联具体段落，点一下就跳到要改的地方",
              "对比迭代：改完再测，看总分与各维度是否提升",
              "选模板：ATS 维度会提示双栏/侧边栏模板的解析风险",
            ].map((s) => (
              <li key={s} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                <span className="text-foreground/90">{s}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-5">
          <SubTitle>
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="size-4 text-amber-500" /> 它的局限（同样重要）
            </span>
          </SubTitle>
          <ul className="space-y-2 text-sm text-foreground/90">
            <li className="flex gap-2">
              <Scale className="mt-0.5 size-4 shrink-0 text-amber-500" />
              分数是「写法与结构」的体检，不是「你这个人能力」的评判。低分 ≠ 你不优秀。
            </li>
            <li className="flex gap-2">
              <Gauge className="mt-0.5 size-4 shrink-0 text-amber-500" />
              规则基于常见招聘场景的归纳，无法覆盖所有行业与岗位的特殊性（如学术 CV、创意作品集）。
            </li>
            <li className="flex gap-2">
              <MapPin className="mt-0.5 size-4 shrink-0 text-amber-500" />
              「表达可信度」是启发式判断，可能有误判——真正由你亲笔、但句式工整的内容也可能被标。最终以你的判断为准。
            </li>
          </ul>
          <p className="text-sm text-muted-foreground">
            把体检当「校准器」而不是「裁判」：它帮你发现盲区，但改不改、怎么改，决定权在你。
          </p>
        </section>

        <ContentCta
          title="给你的简历做一次免费体检"
          desc="无需注册，数据只存本地。体检后还能接 5种招聘视角的 AI 模拟首筛。"
        />

        <RelatedLinks
          links={[
            { href: "/methodology/resume-checkup", label: "体检方法论：完整规则与误判案例" },
            { href: "/ats-resume-check", label: "ATS 检查：原理与常见失败" },
            { href: "/guides/quantify-achievements", label: "如何量化你的工作成果" },
            { href: "/resume-builder", label: "免费在线简历制作器" },
          ]}
        />
      </div>
    </div>
  );
}
