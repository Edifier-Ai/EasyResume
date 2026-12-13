import { CheckCircle2, Search, XCircle } from "lucide-react";
import { Byline, ContentCta, ContentHero, Prose, RelatedLinks, SectionTitle, SubTitle, Tldr } from "@/components/content/ContentPage";
import { seoPage } from "@/lib/seo";
import { getStaticRouteLastModified } from "@/lib/site";

const TITLE = "ATS 简历关键词怎么写？";

export const metadata = seoPage({
  title: `${TITLE}｜从 JD 提取、放置与检查`,
  description: "ATS 简历关键词实用指南：从职位描述提取技能、职责、行业和工具词，放进真实经历与技能区，避免关键词堆砌，并完成投递前文本检查。",
  path: "/guides/ats-keywords",
  ogDescription: "从 JD 提取关键词，自然写入真实经历，并用可复制文本检查简历。",
  keywords: ["ATS 简历关键词", "简历关键词怎么写", "ATS 优化", "JD 关键词", "简历机器筛选"],
  type: "article",
});

export default function AtsKeywordsGuidePage() {
  const updated = getStaticRouteLastModified("/guides/ats-keywords");
  return <div>
    <ContentHero badge="ATS 指南" title={TITLE} desc="关键词不是机械堆出来的通关密码，它的意义是帮招聘系统与 HR 快速确认你的真实经历覆盖了岗位核心要求。" back={{ href: "/guides", label: "返回指南中心" }} />
    <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
      <Byline updated={updated} method="按 JD 词类提取并结合文本可读性检查" article={{ title: TITLE, path: "/guides/ats-keywords" }} />
      <Tldr>从 JD 中提取反复出现的技能、工具、职责和业务场景词，优先写进对应的真实经历，其次放进技能区。保持职位名、日期和章节标题清晰，并从导出的 PDF 复制文本检查顺序；不要隐藏或机械堆砌关键词。</Tldr>

      <section className="space-y-4">
        <SectionTitle>先把 JD 分成四类词</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2">
          {[['技能与工具', 'React、SQL、Figma、Excel 等明确名词'], ['职责动作', '分析、设计、搭建、运营、交付、协同'], ['业务场景', '电商、供应链、内容社区、B 端 SaaS'], ['结果要求', '效率、转化、稳定性、成本、客户满意度']].map(([title, desc]) => <div key={title} className="rounded-xl border border-border bg-card p-4"><strong>{title}</strong><p className="mt-1 text-sm text-muted-foreground">{desc}</p></div>)}
        </div>
        <Prose><p>先标记“必须”与“优先”要求，再看同类 JD 是否重复出现。你没有用过的工具不能因为高频就写进简历；可以在求职准备清单里补学，但不要冒充经验。</p></Prose>
      </section>

      <section className="space-y-4">
        <SectionTitle>关键词应该放在哪里？</SectionTitle>
        <ol className="space-y-3 text-foreground/90">
          {["经历正文：最优先。把关键词放进真实动作与结果中，说明你怎样使用它。", "项目名称与角色：保持常见、准确的叫法，不自创只有内部人员懂的缩写。", "技能区：用于集中列出能在面试中解释的工具与方法，按熟练程度谨慎表述。", "求职目标：只写一个明确岗位方向，避免同一份简历同时投完全不同的职位。"].map((item, index) => <li key={item} className="flex gap-3"><span className="font-mono text-sm text-primary">0{index + 1}</span>{item}</li>)}
        </ol>
      </section>

      <section className="space-y-4">
        <SectionTitle>自然匹配，不要关键词堆砌</SectionTitle>
        <div className="rounded-xl border border-border bg-card p-5 text-sm">
          <p className="flex gap-2 text-muted-foreground"><XCircle className="mt-0.5 size-4 shrink-0 text-red-400" /><s>熟悉 SQL、数据分析、用户分析、增长分析、报表、指标、Excel、Python。</s></p>
          <p className="mt-3 flex gap-2 font-medium"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />使用 SQL 整理注册—激活漏斗，按渠道和用户类型拆分流失节点；在周报中持续跟踪激活率与异常样本。</p>
        </div>
        <Prose><p>第二句同时出现方法、场景和交付物，招聘方也能据此继续追问。若你只学过 SQL 课程，应写课程项目或技能等级，不要改写成业务经历。</p></Prose>
      </section>

      <section className="space-y-3 rounded-xl border border-border bg-muted/40 p-5">
        <SubTitle><span className="inline-flex items-center gap-2"><Search className="size-4 text-primary" />投递前做一次文本检查</span></SubTitle>
        <ul className="space-y-2 text-sm text-muted-foreground">
          {["从 PDF 中全选复制到纯文本，确认姓名、标题、日期和经历顺序没有错乱。", "检查核心关键词是否出现在有证据的句子里，而不只存在于技能列表。", "使用常见模块标题和真实文字层；图片里的文字可能无法被解析。", "文件名使用「姓名-目标岗位-简历」，避免使用「最终版2」或乱码。"].map(item => <li key={item} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />{item}</li>)}
        </ul>
      </section>

      <ContentCta title="用目标 JD 检查关键词覆盖" desc="Easy Resume 可以做关键词匹配和 PDF 文字层导出，但不会承诺任何 ATS 或招聘结果。" />
      <RelatedLinks links={[{ href: "/ats-resume-check", label: "ATS 简历检查功能" }, { href: "/guides/work-experience", label: "把关键词写进工作经历" }, { href: "/guides/career-change-resume", label: "转行简历如何对齐 JD" }, { href: "/methodology/resume-checkup", label: "查看体检规则与边界" }]} />
    </div>
  </div>;
}
