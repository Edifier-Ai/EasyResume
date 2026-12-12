import { ArrowRight, CheckCircle2, XCircle } from "lucide-react";
import { Byline, ContentCta, ContentHero, Prose, RelatedLinks, SectionTitle, SubTitle, Tldr } from "@/components/content/ContentPage";
import { seoPage } from "@/lib/seo";
import { getStaticRouteLastModified } from "@/lib/site";

const TITLE = "转行简历怎么写？";

export const metadata = seoPage({
  title: `${TITLE}｜可迁移能力、项目证据与内容取舍`,
  description: "转行简历写作方法：拆解目标岗位、识别可迁移能力、重排旧经历、补充转型项目，并用真实证据回答为什么你能胜任。",
  path: "/guides/career-change-resume",
  ogDescription: "转行不是抹掉过去，而是把旧经历里与目标岗位相关的能力重新组织。",
  keywords: ["转行简历怎么写", "跨行业简历", "转岗简历", "零经验转行", "可迁移能力"],
  type: "article",
});

export default function CareerChangeResumeGuidePage() {
  const updated = getStaticRouteLastModified("/guides/career-change-resume");
  return <div>
    <ContentHero badge="转行指南" title={TITLE} desc="跨行业投递最大的阻力是招聘方的不确定性。好的转行简历不是抹掉过去，而是把旧经历翻译成目标岗位看得懂的证据。" back={{ href: "/guides", label: "返回指南中心" }} />
    <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
      <Byline updated={updated} method="用目标 JD—可迁移能力—项目证据三步映射" article={{ title: TITLE, path: "/guides/career-change-resume" }} />
      <Tldr>先从 3–5 份同类 JD 提取共同职责，再把旧经历中的可迁移能力和新领域项目逐项对应。保留能证明目标岗位能力的内容，压缩无关细节；不要通过改职位名或补造项目掩盖转行。</Tldr>

      <section className="space-y-4">
        <SectionTitle>第一步：拆目标岗位，不凭印象转行</SectionTitle>
        <Prose><p>找 3–5 份级别相近的真实 JD，把要求分成三栏。只出现一次的公司内部表述先放一边，重复出现的要求才是优先级线索。</p></Prose>
        <div className="grid gap-3 sm:grid-cols-3">
          {[['必须会', '入职即要使用的工具、方法与核心职责'], ['可迁移', '沟通、分析、推进、客户理解、项目协作'], ['需补证', '你正在学习但尚未在真实任务中证明的能力']].map(([title, desc]) => <div key={title} className="rounded-xl border border-border bg-card p-4"><strong>{title}</strong><p className="mt-1 text-sm text-muted-foreground">{desc}</p></div>)}
        </div>
      </section>

      <section className="space-y-4">
        <SectionTitle>第二步：把旧经历翻译成目标岗位语言</SectionTitle>
        <div className="rounded-xl border border-border bg-card p-5 text-sm">
          <p className="flex gap-2 text-muted-foreground"><XCircle className="mt-0.5 size-4 shrink-0 text-red-400" /><s>负责门店日常运营和客户接待。</s></p>
          <p className="mt-3 flex gap-2 font-medium"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />整理 6 类高频咨询与流失原因，协同销售调整接待话术和跟进表单，将需求记录从口头交接改为可追踪流程。</p>
        </div>
        <Prose><p>如果目标是用户运营，这条经历可以证明用户洞察、流程设计和跨角色协作。重点不是强行塞进“增长”等热门词，而是用目标岗位能理解的方式呈现真实行动。</p></Prose>
      </section>

      <section className="space-y-4">
        <SectionTitle>第三步：用转型项目补上直接证据</SectionTitle>
        <ul className="space-y-3 text-foreground/90">
          {["项目要模拟目标岗位的真实任务，而不只是上完一门课。", "写明问题、输入、你的决策、交付物和验证方式。", "作品链接、研究文档、代码仓库或可访问 Demo 比“熟悉”二字更可信。", "说明项目边界：个人练习就写个人练习，不冒充商业项目。"].map(item => <li key={item} className="flex gap-2"><CheckCircle2 className="mt-1 size-4 shrink-0 text-success" />{item}</li>)}
        </ul>
      </section>

      <section className="space-y-3 rounded-xl border border-border bg-muted/40 p-5">
        <SubTitle>内容排序：先回答“为什么是你”</SubTitle>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><span>求职目标</span><ArrowRight className="size-4" /><span>相关项目 / 相关经历</span><ArrowRight className="size-4" /><span>技能证据</span><ArrowRight className="size-4" /><span>其余履历</span></div>
        <p className="text-sm leading-relaxed text-muted-foreground">工作年限较长时无需隐藏完整时间线，但可以把无关岗位压缩成公司、职位、时间和 1 条可迁移成果。</p>
      </section>

      <ContentCta title="按目标 JD 重排你的转行简历" desc="Easy Resume 支持 JD 关键词匹配与可审阅改写；建议只有在你确认真实后才写回原文。" />
      <RelatedLinks links={[{ href: "/guides/ats-keywords", label: "从 JD 提取 ATS 关键词" }, { href: "/guides/project-experience", label: "转型项目怎么写" }, { href: "/guides/work-experience", label: "工作经历怎么改写" }, { href: "/guides/one-page-resume", label: "无关经历如何取舍" }]} />
    </div>
  </div>;
}
