import { Scale, FileCode2, AlertTriangle, GitBranch } from "lucide-react";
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
  title: "简历体检方法论：七维评分、权重、规则与误判说明",
  description:
    "Easy Resume 简历体检的完整方法论：表达可信度、成果证据、信息完整度、阅读效率、ATS兼容、时间线与篇幅七个维度的公开权重、判断规则、阈值、误判边界与版本说明。",
  path: "/methodology/resume-checkup",
  ogDescription:
    "简历体检方法论：七维权重全公开、判断规则透明、误判案例如实说明。评分可当校准器，不当裁判。",
  keywords: ["简历体检规则", "简历评分方法", "AI 体检原理", "体检权重", "评分透明度"],
});

const WEIGHTS = config.weights as Record<string, number>;
const PCT = (k: string) => Math.round((WEIGHTS[k] ?? 0) * 100);

export default function CheckupMethodologyPage() {
  return (
    <div className="min-h-screen">
      <ContentHero
        badge="方法论 · 体检"
        title="简历体检方法论：每一分都查得到来源"
        desc="体检不是黑盒。本页公开七个维度的权重、判断规则与阈值，说明它是怎么算出来的，也如实列出它会误判的地方。权重外置在配置文件中，与产品行为一致。"
      />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <Byline
          updated="2026-08-11"
          method="权重与阈值直接取自产品外置配置 config.json"
          article={{ title: "简历体检方法论：每一分都查得到来源", path: "/methodology/resume-checkup" }}
        />

        <Tldr>
          体检总分 = 表达可信度、成果证据、信息完整度、阅读效率、ATS 兼容、时间线、篇幅七维各 0–100 分后的加权和。
          当前规则版本为 {config.methodologyVersion}，权重全公开、外置在配置文件。它评的是「写法与结构」而非你的能力，当校准器用。
        </Tldr>

        {/* 总分与权重 */}
        <section className="space-y-4">
          <SectionTitle>
            <span className="inline-flex items-center gap-2">
              <Scale className="size-5 text-primary" /> 总分 = 七维加权和
            </span>
          </SectionTitle>
          <Prose>
            <p>
              每个维度先独立打 0–100 分，再按下表权重加权求和得到总分。
              权重不写死在代码里，而是外置配置，完全公开：
            </p>
          </Prose>
          <div className="overflow-hidden rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left">
                  <th className="px-4 py-2.5 font-semibold">维度</th>
                  <th className="px-4 py-2.5 font-semibold">权重</th>
                  <th className="px-4 py-2.5 font-semibold">它在检查什么</th>
                </tr>
              </thead>
              <tbody>
                {([
                  ["aiTaste", "检查表达是否具体可信：句式机械对仗、空泛形容词堆叠会降低可读性"],
                  ["quantification", `检查工作与项目是否给出可核对的结果证据；数字、交付物、上线范围、问题闭环都可作为证据`],
                  ["completeness", "只检查投递所需的客观字段与核心条目结构；不要求生日、性别、照片、婚育等敏感信息"],
                  ["readability", "检查字号、行高、留白、标题层级与段落密度是否便于快速扫描"],
                  ["ats", "检查模板结构与文本能否被 ATS 稳定解析"],
                  ["timeline", "逐月核对时间线，标出未解释空窗与重叠"],
                  ["length", `评估篇幅是否落在理想区间（约 ${config.length.idealPages} 页）`],
                ] as const).map(([k, desc]) => (
                  <tr key={k} className="border-b border-border last:border-0">
                    <td className="px-4 py-2.5 font-medium">{DIMENSION_LABELS[k as keyof typeof DIMENSION_LABELS]}</td>
                    <td className="px-4 py-2.5 font-mono text-primary">{PCT(k)}%</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            首筛软门槛：总分低于 {config.screeningGate.minTotal} 分或存在 error 级问题时，
            会建议先修复再做首筛（软提示，不硬拦截）。
          </p>
        </section>

        {/* 关键阈值 */}
        <section className="space-y-4">
          <SectionTitle>
            <span className="inline-flex items-center gap-2">
              <FileCode2 className="size-5 text-primary" /> 关键判断阈值（同样公开）
            </span>
          </SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-sm font-semibold">篇幅</p>
              <p className="mt-1 text-sm text-muted-foreground">
                理想约 {config.length.idealPages} 页（约 {config.length.charsPerPage} 字），
                超过约 {config.length.warnPages} 页开始提示重点被稀释。
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-sm font-semibold">时间线空窗</p>
              <p className="mt-1 text-sm text-muted-foreground">
                相邻经历间隔超过约 {Math.round(config.timeline.maxGapDays / 30)} 个月（{config.timeline.maxGapDays} 天）
                且未说明，记为待解释空窗。
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-sm font-semibold">成果证据</p>
              <p className="mt-1 text-sm text-muted-foreground">
                期望有可核对成果证据的工作/项目条目占比达 {Math.round(config.quantification.minNumericRatio * 100)}% 以上；
                数字不是唯一答案，明确的交付物、覆盖范围、上线结果和问题闭环同样有效。
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-sm font-semibold">表达可信度</p>
              <p className="mt-1 text-sm text-muted-foreground">
                提示连续 {config.aiTaste.symmetryWindow} 句内长度高度一致
                （容差 {Math.round(config.aiTaste.symmetryLengthTolerance * 100)}%）的机械对仗，以及缺少具体对象的空泛表述。
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-sm font-semibold">信息完整度</p>
              <p className="mt-1 text-sm text-muted-foreground">
                基本信息 {Math.round(config.completeness.basicWeight * 100)}%、核心模块 {Math.round(config.completeness.coreWeight * 100)}%、
                条目字段 {Math.round(config.completeness.itemWeight * 100)}%；至少保留一种可见联系方式。
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-sm font-semibold">阅读效率</p>
              <p className="mt-1 text-sm text-muted-foreground">
                正文建议不低于 {config.readability.minFontSize}px、行高不低于 {config.readability.minLineHeight}；
                单段超过 {config.readability.warnLineChars} 字开始提示拆分，超过 {config.readability.errorLineChars} 字升级为明显问题。
              </p>
            </div>
          </div>
        </section>

        {/* 误判说明 */}
        <section className="space-y-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-5">
          <SubTitle>
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="size-4 text-amber-500" /> 已知的误判与边界
            </span>
          </SubTitle>
          <ul className="space-y-2 text-sm text-foreground/90">
            <li>· 「表达可信度」是启发式判断：亲笔但句式工整的内容也可能被提示，不能据此判断内容由 AI 生成。</li>
            <li>· 「成果证据」不要求强行编数字；没有可靠数据时，应补充交付物、范围、验证方式或可复现结果。</li>
            <li>· 「信息完整度」不把生日、性别、年龄、照片、婚育等敏感或非必要字段计入分数。</li>
            <li>· 「阅读效率」根据当前版式与文本密度估算；PDF 渲染、字体回退或特殊模板可能造成轻微偏差。</li>
            <li>· 规则基于常见互联网/企业招聘场景，对学术 CV、创意作品集等特殊性覆盖有限。</li>
            <li>· 时间线只核对到「月」，按月内的精确日期差异不在判定范围内。</li>
            <li>· 体检评的是「写法与结构」，不是「你这个人的能力」。分数是校准器，不是裁判。</li>
          </ul>
        </section>

        {/* 版本说明 */}
        <section className="space-y-3 rounded-xl border border-border bg-muted/40 p-5">
          <SubTitle>
            <span className="inline-flex items-center gap-2">
              <GitBranch className="size-4 text-primary" /> 规则会变，但会留痕
            </span>
          </SubTitle>
          <p className="text-sm text-muted-foreground">
            体检规则会随反馈迭代，权重与阈值以外置配置版本化管理，每次调整都会更新本页
            「更新于」日期。同一份简历在不同规则版本下得分可能不同——这是预期行为，
            目的是让评分持续贴近真实筛选标准，而非追求一个永恒不变的数字。
          </p>
        </section>

        <ContentCta
          title="用透明的规则，免费测你的简历"
          desc="无需注册，数据只存本地。每条问题都标维度、扣分与具体段落。"
        />

        <RelatedLinks
          links={[
            { href: "/ai-resume-review", label: "AI 简历体检：适用范围与局限" },
            { href: "/methodology/six-second-screening", label: "六秒首筛方法论" },
            { href: "/ats-resume-check", label: "ATS 检查原理" },
            { href: "/guides/quantify-achievements", label: "如何量化工作成果" },
          ]}
        />
      </div>
    </div>
  );
}
