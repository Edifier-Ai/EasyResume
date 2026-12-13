import { CheckCircle2, Search, XCircle } from "lucide-react";
import {
  Byline,
  ContentCta,
  ContentHero,
  Prose,
  RelatedLinks,
  SectionTitle,
  SubTitle,
  Tldr,
} from "@/components/content/ContentPage";
import { seoPage } from "@/lib/seo";
import { getStaticRouteLastModified } from "@/lib/site";

const H1_TITLE = "简历关键词怎么匹配 JD：网申提词与自然写法";

export const metadata = seoPage({
  title: "简历关键词怎么匹配 JD：ATS 提词与写法",
  description:
    "简历关键词怎么对齐岗位描述（JD）？本文讲解简历自动筛选系统（ATS）如何检索技能、职责与业务场景词，如何把关键词自然融进真实经历，以及导出 PDF 后的纯文本检查步骤。",
  path: "/guides/ats-keywords",
  ogDescription: "从岗位 JD 提取核心关键词、写进真实工作与项目经历，避免堆砌被判无效。",
  keywords: ["简历关键词怎么写", "简历匹配 JD", "ATS 简历关键词", "网申关键词筛选", "JD 关键词提取"],
  type: "article",
});

export default function AtsKeywordsGuidePage() {
  const updated = getStaticRouteLastModified("/guides/ats-keywords");
  return (
    <div>
      <ContentHero
        badge="ATS 指南"
        title={H1_TITLE}
        back={{ href: "/guides", label: "返回指南中心" }}
      />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <Byline
          updated={updated}
          method="结合岗位 JD 词类拆解与网申纯文本检索逻辑整理"
          article={{ title: H1_TITLE, path: "/guides/ats-keywords" }}
        />

        <Tldr>
          企业官网网申常用的简历自动筛选系统（ATS）会提取 PDF 纯文本，并与岗位描述（JD）中的硬性工具、职责动作及业务场景词核对重合度。提词时标出 JD 里重复出现的硬技能与核心业务词，写进对应的工作或项目经历句子中，并在「专业技能」模块集中列出；全程保留通用模块标题与可复制文字，切忌隐藏白字或罗列未实际用过的工具。
        </Tldr>

        <section className="space-y-4">
          <SectionTitle>从岗位 JD 拆出四类核心词</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              ["硬技能与软件工具", "SQL、Excel 透视表、Figma、Python、React 等明确工具与资格证"],
              ["具体职责动作", "用户访谈、漏斗分析、活动策划、需求评审、接口压测、成本核算"],
              ["所属业务场景", "跨境电商、B 端 SaaS、校园社群、私域复购、供应链履约"],
              ["考核结果指标", "留存率、线索转化率、获客成本、核销率、按期交付率"],
            ].map(([title, desc]) => (
              <div key={title} className="rounded-xl border border-border bg-card p-4">
                <strong>{title}</strong>
                <p className="mt-1 text-sm text-muted-foreground">{desc}</p>
              </div>
            ))}
          </div>
          <Prose>
            <p>
              优先圈出 JD 中带有「必须、熟练、具备……经验」字样的词，并核对中英文常见写法（例如同时出现「客户关系管理（CRM）」）。自己没接触过的工具不要因为高频就塞进简历，一旦进入一面被追问实操细节会立刻露怯。
            </p>
          </Prose>
        </section>

        <section className="space-y-4">
          <SectionTitle>四处关键摆放位置</SectionTitle>
          <ol className="space-y-3 text-foreground/90">
            {[
              "工作与项目经历正文（权重最高）：把工具词和场景词放进「用什么方法解决了什么问题」的完整句子里，既满足网申检索，也方便 HR 看懂上下文",
              "职位名与项目角色：使用行业通用叫法（如「用户运营」「前端开发工程师」），少用外人看不懂的原公司内部花名或代号",
              "专业技能模块：集中列出能在面试中讲清使用场景的工具与方法，按「熟练 / 掌握 / 了解」如实分级",
              "求职意向栏：一份定制版简历只写一个明确目标岗位名，同投多个跨度较大的岗位时建议复制多份简历分别调整",
            ].map((item, index) => (
              <li key={item} className="flex gap-3">
                <span className="font-mono text-sm text-primary">0{index + 1}</span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="space-y-4">
          <SectionTitle>融进经历句子，避免干瘪堆词</SectionTitle>
          <div className="rounded-xl border border-border bg-card p-5 text-sm">
            <p className="flex gap-2 text-muted-foreground">
              <XCircle className="mt-0.5 size-4 shrink-0 text-red-400" />
              <s>熟悉 SQL、数据分析、漏斗分析、用户增长、留存分析、报表搭建、Excel、Python。</s>
            </p>
            <p className="mt-3 flex gap-2 font-medium">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
              使用 SQL 与 Excel 拆解新用户「注册至首单」转化漏斗，定位实名认证环节流失率偏高问题，协同产品简化表单后首周转化率提升 11%。
            </p>
          </div>
          <Prose>
            <p>
              第二句自然覆盖了「SQL、Excel、转化漏斗、首周转化率」四个高频检索词，同时交代了排查结论与业务结果。如果在校生仅在课堂用过 SQL，就在课程项目中如实写明分析的数据集规模与产出报告。
            </p>
          </Prose>
        </section>

        <section className="space-y-3 rounded-xl border border-border bg-muted/40 p-5">
          <SubTitle>
            <span className="inline-flex items-center gap-2">
              <Search className="size-4 text-primary" /> 投递前 4 项自查清单
            </span>
          </SubTitle>
          <ul className="space-y-2 text-sm text-muted-foreground">
            {[
              "打开导出的 PDF 全选复制粘贴到记事本，确认姓名、模块标题、起止月份与经历句子顺序无错乱",
              "核对 JD 前三项核心要求词是否已在工作或项目经历正文里出现，避免只孤立写在末尾技能栏",
              "使用「工作经历 / 项目经历 / 教育经历 / 专业技能 / 证书与荣誉」等通用模块标题，不用图片承载关键文字",
              "导出的文件名统一命名为「姓名-应聘岗位-工作年限或届别.pdf」，避免出现「简历最终版(2).pdf」",
            ].map((item) => (
              <li key={item} className="flex gap-2">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                {item}
              </li>
            ))}
          </ul>
        </section>

        <ContentCta title="粘贴岗位 JD，在线核对简历关键词覆盖率" />

        <RelatedLinks
          links={[
            { href: "/ats-resume-check", label: "ATS 简历检查：网申解析原理与避坑" },
            { href: "/guides/work-experience", label: "简历工作经历怎么写" },
            { href: "/guides/career-change-resume", label: "转行简历怎么写：对齐新岗位要求" },
            { href: "/resume-templates", label: "12 套免费简历模板与 ATS 风险分级" },
          ]}
        />
      </div>
    </div>
  );
}
