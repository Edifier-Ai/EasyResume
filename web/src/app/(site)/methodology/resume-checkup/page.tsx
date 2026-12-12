import { Scale, FileCode2, AlertTriangle, GitBranch, ScanLine } from "lucide-react";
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
import { getStaticRouteLastModified } from "@/lib/site";

export const metadata = seoPage({
  title: "简历体检方法论：七维评分、权重、规则与 ATS 实测方法",
  description:
    "Easy Resume 简历体检的完整方法论：表达可信度、成果证据、信息完整度、阅读效率、ATS 兼容、时间线与篇幅七个维度的公开权重、判断规则、ATS 文本提取实测方法与误判边界。",
  path: "/methodology/resume-checkup",
  ogDescription:
    "简历体检方法论：七维权重全公开、ATS 文本提取实测方法透明、误判案例如实说明。",
  keywords: ["简历体检规则", "简历评分方法", "ATS 文本提取实测", "体检权重", "评分透明度"],
});

const WEIGHTS = config.weights as Record<string, number>;
const PCT = (k: string) => Math.round((WEIGHTS[k] ?? 0) * 100);

export default function CheckupMethodologyPage() {
  const updated = getStaticRouteLastModified("/methodology/resume-checkup");
  return (
    <div>
      <ContentHero
        badge="方法论 · 体检"
        title="简历体检方法论：每一分都查得到来源"
        desc="所有权重与阈值均外置在配置文件中与代码保持同步，本页公开计算方式、ATS 文本提取实测方法与已知误判边界。"
      />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <Byline
          updated={updated}
          method="权重与阈值直接取自产品外置配置 config.json"
          article={{ title: "简历体检方法论：每一分都查得到来源", path: "/methodology/resume-checkup" }}
        />

        <Tldr>
          体检总分 = 七个维度各自 0–100 分后的加权和（当前规则版本 {config.methodologyVersion}）。
          它只在你浏览器本地运行，评的是「写法、结构与可解析性」而非你的个人能力——请当作校准器使用。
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
                  ["aiTaste", "检查表达是否具体可信：句式机械对仗、空泛形容词堆叠会降低可读性（含自我评价与经历正文）"],
                  ["quantification", "检查工作、项目与实践型自定义模块是否给出可核对的结果证据；数字、交付物、上线范围与问题闭环都算有效证据"],
                  ["completeness", "只检查投递所需的客观字段与核心条目结构；不要求生日、性别、照片、婚育等敏感信息"],
                  ["readability", "检查字号、行高、留白、标题层级与中英文段落密度是否便于快速扫描"],
                  ["ats", "自动识别 3 套双栏模板（现代双栏、左侧边栏、右侧边栏）的文本交错提取风险"],
                  ["timeline", "逐月核对起止时间倒挂、未来入职时间与未解释职业空窗（允许在读学生预计毕业时间，并用区间合并过滤在校读书期）"],
                  ["length", `评估可见内容的估算篇幅是否落在理想区间（约 ${config.length.idealPages} 页）`],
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
            会建议先修复再做首筛（软提示，不硬拦截）。已隐藏的模块和条目不参与任何维度扣分与页数估算。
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
                合并重叠任职区间并扣除全日制读书阶段后，相邻经历间隔超过约 {Math.round(config.timeline.maxGapDays / 30)} 个月（{config.timeline.maxGapDays} 天）
                且未说明，记为待解释空窗。
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-sm font-semibold">成果证据</p>
              <p className="mt-1 text-sm text-muted-foreground">
                期望有可核对成果证据的工作/项目条目占比达 {Math.round(config.quantification.minNumericRatio * 100)}% 以上；
                同时识别中文与英文动作/量化单位（%、k/M/B、$ 等）。
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-sm font-semibold">表达可信度</p>
              <p className="mt-1 text-sm text-muted-foreground">
                提示连续 {config.aiTaste.symmetryWindow} 句内长度高度一致
                （容差 {Math.round(config.aiTaste.symmetryLengthTolerance * 100)}%）的机械对仗，以及缺少具体对象的空泛套话（对技术复合词做了白名单保护）。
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
                单段超过 {config.readability.warnLineChars} 字（英文按单词折算）开始提示拆分，超过 {config.readability.errorLineChars} 字升级为明显问题。
              </p>
            </div>
          </div>
        </section>

        {/* ATS 文本提取实测方法 */}
        <section id="ats-testing" className="scroll-mt-20 space-y-4">
          <SectionTitle>
            <span className="inline-flex items-center gap-2">
              <ScanLine className="size-5 text-primary" /> ATS 文本提取实测方法
            </span>
          </SectionTitle>
          <Prose>
            <p>
              站内 12 套模板的「ATS 低 / 中 / 高风险」标签并非凭主观感受标注，而是通过以下步骤对导出 PDF 做文本层提取实测得出：
            </p>
          </Prose>
          <ol className="space-y-2.5 text-sm text-foreground/90">
            <li className="rounded-xl border border-border bg-card p-4">
              <strong>1. 统一基准样本导出：</strong>
              使用同一份包含基本信息、工作经历、项目经历、教育背景与技能的中文样本简历，分别套用 12 套模板并通过站内 PDF 引擎导出标准 A4 文件。
            </li>
            <li className="rounded-xl border border-border bg-card p-4">
              <strong>2. 文本层顺序提取核对：</strong>
              使用 PDF 文本层解析器（pdfjs 文本坐标提取）以及系统 PDF 阅读器全选复制为纯文本，逐行比对提取出的顺序是否保持「姓名/联系方式 → 分区标题 → 公司/职位/日期 → 正文要点」。
            </li>
            <li className="rounded-xl border border-border bg-card p-4">
              <strong>3. 三级风险分级与引擎规则对应：</strong>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
                <li><strong>低风险（8 套单栏模板）</strong>：经典单栏、极简、典雅、弧形/平直/深色页眉、紧凑商务、卡片分区——纯文本提取与人类阅读顺序一致。</li>
                <li><strong>中风险（2 套）</strong>：现代双栏（左右两栏在按行扫描解析器中存在交错风险，已纳入引擎自动提醒）；时间线（单栏线性结构但日期列装饰在部分解析器中可能与正文错行）。</li>
                <li><strong>高风险（2 套）</strong>：左侧边栏、右侧边栏——重色侧栏与主栏并行，按水平行提取时最易将技能词拼入经历行，已纳入引擎自动预警。</li>
              </ul>
            </li>
          </ol>
          <p className="text-xs text-muted-foreground">
            说明：实时体检引擎的 ATS 维度当前针对 3 套双栏模板（现代双栏、左侧边栏、右侧边栏）自动扣分提醒；其他影响解析的因素（字段完整性、时间线、阅读密度）由对应独立维度负责检查。
          </p>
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
          desc="无需注册，本地规则引擎实时运行，数据不出浏览器。每条问题都标明维度、扣分与具体段落。"
        />

        <RelatedLinks
          links={[
            { href: "/ai-resume-review", label: "简历体检：适用范围与局限" },
            { href: "/methodology/six-second-screening", label: "六秒首筛方法论" },
            { href: "/ats-resume-check", label: "ATS 检查原理与常见失败" },
            { href: "/guides/quantify-achievements", label: "如何量化工作成果" },
          ]}
        />
      </div>
    </div>
  );
}
