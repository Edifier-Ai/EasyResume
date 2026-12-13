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
  title: "简历体检评分标准：七维权重与 ATS 实测",
  description:
    "Easy Resume 本地简历体检的完整评分标准：成果数据、表达可信度、信息完整度、阅读效率、简历自动筛选系统（ATS）兼容、时间线与篇幅七项公开权重、扣分阈值、12 套模板 PDF 文本提取实测与适用边界。",
  path: "/methodology/resume-checkup",
  ogDescription:
    "简历体检评分标准：七项权重与扣分阈值公开，附 12 套模板 PDF 纯文本提取实测分级。",
  keywords: ["简历体检评分标准", "简历评分规则", "ATS 文本提取实测", "简历体检权重", "双栏简历解析"],
});

const WEIGHTS = config.weights as Record<string, number>;
const PCT = (k: string) => Math.round((WEIGHTS[k] ?? 0) * 100);

export default function CheckupMethodologyPage() {
  const updated = getStaticRouteLastModified("/methodology/resume-checkup");
  return (
    <div>
      <ContentHero
        badge="评分标准 · 体检"
        title="简历体检评分标准：七维权重与模板实测"
      />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <Byline
          updated={updated}
          method="页面权重与阈值直接读取站内公开规则配置"
          article={{
            title: "简历体检评分标准：七维权重与模板实测",
            path: "/methodology/resume-checkup",
          }}
        />

        <Tldr>
          Easy Resume 本地简历体检按 7 项公开权重加权计算 0–100 总分（当前规则版本 {config.methodologyVersion}）：成果数据 {PCT("quantification")}%、表达可信度 {PCT("aiTaste")}%、信息完整度 {PCT("completeness")}%、阅读效率 {PCT("readability")}%、简历自动筛选系统（ATS）兼容 {PCT("ats")}%、时间线 {PCT("timeline")}%、篇幅 {PCT("length")}%。检测全程在当前浏览器本地运行，不上传简历；已隐藏的模块与条目不计入扣分与页数估算。
        </Tldr>

        <section className="space-y-4">
          <SectionTitle>
            <span className="inline-flex items-center gap-2">
              <Scale className="size-5 text-primary" /> 七项评分权重与检查内容
            </span>
          </SectionTitle>
          <Prose>
            <p>
              每项独立按 0–100 分评定，再按下表权重折算汇总为总分。所有参数统一维护在公开配置文件中，与编辑器右侧实时体检面板完全同步：
            </p>
          </Prose>
          <div className="overflow-hidden rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left">
                  <th scope="col" className="px-4 py-2.5 font-semibold">评分项</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">权重</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">检查内容</th>
                </tr>
              </thead>
              <tbody>
                {([
                  [
                    "aiTaste",
                    "扫描自我评价与经历正文中的空泛套话堆叠、连续等长排比句式（专业技术名词已做白名单保护）",
                  ],
                  [
                    "quantification",
                    "核对工作、项目与实践经历是否包含数值变化、交付产出或服务规模，兼容中英文常见计量单位",
                  ],
                  [
                    "completeness",
                    "检查姓名、求职意向、可见联系方式与核心经历字段是否齐全；不要求生日、性别、照片、婚育等隐私项",
                  ],
                  [
                    "readability",
                    "检查正文字号、行高、页边留白、标题层级与单段字数，评估页面是否便于快速扫读",
                  ],
                  [
                    "ats",
                    "识别现代双栏、左侧边栏、右侧边栏 3 套双栏模板在网申解析器中的左右栏文字串行风险",
                  ],
                  [
                    "timeline",
                    "按月核对起止时间倒挂、未来入职月份与未说明的长期职业空窗（兼容在读预计毕业月份并自动扣除全日制就读时段）",
                  ],
                  [
                    "length",
                    `按可见字数与排版参数折算页数，评估篇幅是否贴近建议值（约 ${config.length.idealPages} 页）`,
                  ],
                ] as const).map(([k, desc]) => (
                  <tr key={k} className="border-b border-border last:border-0">
                    <td className="px-4 py-2.5 font-medium">
                      {DIMENSION_LABELS[k as keyof typeof DIMENSION_LABELS]}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-primary">{PCT(k)}%</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            首筛前提醒阈值：体检总分低于 {config.screeningGate.minTotal} 分或仍有明显格式硬伤时，界面会提示优先修完基础问题再运行 5 种招聘视角首筛（仅提示，不强制拦截）。
          </p>
        </section>

        <section className="space-y-4">
          <SectionTitle>
            <span className="inline-flex items-center gap-2">
              <FileCode2 className="size-5 text-primary" /> 核心扣分阈值明细
            </span>
          </SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-sm font-semibold">篇幅折算</p>
              <p className="mt-1 text-sm text-muted-foreground">
                建议约 {config.length.idealPages} 页（折算基准约 {config.length.charsPerPage} 字），超出约{" "}
                {config.length.warnPages} 页时提醒精简次要内容。
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-sm font-semibold">时间线空窗</p>
              <p className="mt-1 text-sm text-muted-foreground">
                合并时间重叠的多段履历并扣除全日制读书时段后，相邻工作间隔超过约{" "}
                {Math.round(config.timeline.maxGapDays / 30)} 个月（{config.timeline.maxGapDays} 天）且未补充说明时给出提醒。
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-sm font-semibold">成果数据占比</p>
              <p className="mt-1 text-sm text-muted-foreground">
                工作与项目条目中含有具体结果数据或交付实证的比例达到{" "}
                {Math.round(config.quantification.minNumericRatio * 100)}% 及以上可获满分，同时识别中英文常见单位（%、k / M / B、元等）。
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-sm font-semibold">表达可信度</p>
              <p className="mt-1 text-sm text-muted-foreground">
                当连续 {config.aiTaste.symmetryWindow} 句字数相差不足{" "}
                {Math.round(config.aiTaste.symmetryLengthTolerance * 100)}% 且呈现工整排比，或密集出现无具体指代对象的套话时触发提醒。
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-sm font-semibold">信息完整度</p>
              <p className="mt-1 text-sm text-muted-foreground">
                内部由基础信息（{Math.round(config.completeness.basicWeight * 100)}%）、核心经历模块（
                {Math.round(config.completeness.coreWeight * 100)}%）与条目必填字段（
                {Math.round(config.completeness.itemWeight * 100)}%）三部分合成，至少需保留一种可见联系方式。
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-sm font-semibold">阅读效率</p>
              <p className="mt-1 text-sm text-muted-foreground">
                正文字号建议不低于 {config.readability.minFontSize}px、行高不低于{" "}
                {config.readability.minLineHeight}；单段超过 {config.readability.warnLineChars} 字提示拆短，超过{" "}
                {config.readability.errorLineChars} 字记为明显拥挤。
              </p>
            </div>
          </div>
        </section>

        <section id="ats-testing" className="scroll-mt-20 space-y-4">
          <SectionTitle>
            <span className="inline-flex items-center gap-2">
              <ScanLine className="size-5 text-primary" /> 12 套模板 PDF 文本提取实测
            </span>
          </SectionTitle>
          <Prose>
            <p>
              站内 12 套模板标注的「低风险·推荐 / 中风险 / 高风险」均通过以下三步对导出 PDF 做纯文本提取实测得出：
            </p>
          </Prose>
          <ol className="space-y-2.5 text-sm text-foreground/90">
            <li className="rounded-xl border border-border bg-card p-4">
              <strong>1. 同一基准样本逐套导出：</strong>
              使用同一份含基础信息、工作经历、项目经历、教育背景与专业技能的中文样本简历，依次套用 12 套模板导出标准 A4 PDF 文件。
            </li>
            <li className="rounded-xl border border-border bg-card p-4">
              <strong>2. 纯文本读取顺序比对：</strong>
              分别通过 PDF 文本提取工具及系统阅读器全选复制为纯文本，逐行核对文字流是否保持「姓名与联系方式 → 模块标题 → 公司、职位与起止月份 → 经历要点」的自然顺序。
            </li>
            <li className="rounded-xl border border-border bg-card p-4">
              <strong>3. 风险分级结果：</strong>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
                <li>
                  <strong>低风险·推荐（8 套单栏模板）</strong>：经典单栏（应届生与官网网申首选）、极简、典雅、弧形页眉、平直页眉、深色页眉、紧凑商务、卡片模块。提取出的纯文本与视觉阅读顺序一致。
                </li>
                <li>
                  <strong>中风险（2 套）</strong>：现代双栏（左右分栏在按水平行扫描的解析器中会出现左右文字串行，已在体检中自动提示）；时间线（单栏布局，左侧独立日期列与圆点在少数解析器中可能与职位标题错行）。
                </li>
                <li>
                  <strong>高风险（2 套）</strong>：左侧边栏、右侧边栏。通高彩色边栏与主经历栏并列，按水平高度提取时极易把技能词混入经历句子，已在体检中自动预警。
                </li>
              </ul>
            </li>
          </ol>
          <p className="text-xs text-muted-foreground">
            补充说明：体检面板中的 ATS 兼容项主要针对 3 套双栏模板（现代双栏、左侧边栏、右侧边栏）自动扣分提醒；联系方式缺失、月份倒挂、字号过密等同样影响网申解析的问题由其余对应评分项分别把关。
          </p>
        </section>

        <section className="space-y-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-5">
          <SubTitle>
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="size-4 text-amber-500" /> 适用范围与误报说明
            </span>
          </SubTitle>
          <ul className="space-y-2 text-sm text-foreground/90">
            <li>· 「表达可信度」按词表与句长比例匹配，亲笔书写但排比工整的句子偶尔也会收到提示；该项仅用于排查空话，不用于判定文字是否由 AI 撰写。</li>
            <li>· 「成果数据」不鼓励凑数；确实没有百分比指标的岗位，写明经办规模、交付实物或耗时对比同样计为有效实证。</li>
            <li>· 「信息完整度」不把生日、性别、年龄、证件照、婚育等非必要个人信息纳入计分。</li>
            <li>· 「阅读效率」与「篇幅」基于当前字数与版式参数估算，最终分页效果请以导出 PDF 预览为准。</li>
            <li>· 整套评分面向校招与社招通用简历，不适用于学术多页履历（CV）或纯视觉作品集。</li>
            <li>· 时间线校验精度为「月」，同月内的具体起止日不作区分。</li>
          </ul>
        </section>

        <section className="space-y-3 rounded-xl border border-border bg-muted/40 p-5">
          <SubTitle>
            <span className="inline-flex items-center gap-2">
              <GitBranch className="size-4 text-primary" /> 规则版本更新记录
            </span>
          </SubTitle>
          <p className="text-sm text-muted-foreground">
            权重与扣分阈值会随招聘实测反馈调整，每次变更同步递增规则版本号并更新页头日期；规则升级后，同一份本地简历的得分可能随新阈值小幅浮动。
          </p>
        </section>

        <ContentCta title="按公开评分标准，免费自查你的简历" />

        <RelatedLinks
          links={[
            { href: "/ai-resume-review", label: "免费简历体检：功能与适用场景" },
            { href: "/methodology/six-second-screening", label: "5 种招聘视角首筛原理" },
            { href: "/ats-resume-check", label: "ATS 简历检查：网申系统避坑" },
            { href: "/guides/quantify-achievements", label: "简历没有数据怎么写：6 种量化写法" },
          ]}
        />
      </div>
    </div>
  );
}
