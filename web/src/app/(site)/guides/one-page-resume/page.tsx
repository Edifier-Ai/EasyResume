import { CheckCircle2, Scissors, XCircle } from "lucide-react";
import { Byline, ContentCta, ContentHero, Prose, RelatedLinks, SectionTitle, SubTitle, Tldr } from "@/components/content/ContentPage";
import { seoPage } from "@/lib/seo";
import { getStaticRouteLastModified } from "@/lib/site";

const TITLE = "一页简历写不下怎么办？";

export const metadata = seoPage({
  title: `${TITLE}｜内容删减与排版优先级`,
  description: "一页简历写不下时怎么删？按岗位相关性、信息增量和证据强度排序，先删低价值内容，再精简表达，最后才调整字号和间距。",
  path: "/guides/one-page-resume",
  ogDescription: "一页简历的关键是内容取舍，不是无限缩小字体和间距。",
  keywords: ["一页简历", "简历写不下怎么办", "简历太长", "简历删减", "简历排版"],
  type: "article",
});

export default function OnePageResumeGuidePage() {
  const updated = getStaticRouteLastModified("/guides/one-page-resume");
  return <div>
    <ContentHero badge="排版指南" title={TITLE} desc="一页纸不是所有求职者的硬标准；真正决定篇幅的是每一行是否都在帮助目标岗位做录用判断。" back={{ href: "/guides", label: "返回指南中心" }} />
    <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
      <Byline updated={updated} method="按相关性、信息增量和证据强度三项排序" article={{ title: TITLE, path: "/guides/one-page-resume" }} />
      <Tldr>先删与目标岗位无关、重复或无法证明的内容，再把长句改成“动作 + 对象 + 结果”。最后微调字号、行高和间距；不要把正文缩到难读，也不要为了强行一页删掉关键项目。</Tldr>

      <section className="space-y-4">
        <SectionTitle>用三个问题判断每一条是否保留</SectionTitle>
        <ol className="space-y-3 text-foreground/90">
          {["相关性：这条是否回应目标岗位的一项明确要求？", "信息增量：它是否提供了前文没有的新能力或新证据？", "证据强度：它是否包含具体行动、范围、产物或可解释的结果？"].map((item, index) => <li key={item} className="flex gap-3 rounded-xl border border-border bg-card p-4"><span className="font-mono text-primary">0{index + 1}</span>{item}</li>)}
        </ol>
        <Prose><p>三项都弱的内容优先删除；只有相关性但证据不足的内容先改写；高相关且证据强的内容即使占两行也值得保留。</p></Prose>
      </section>

      <section className="space-y-4">
        <SectionTitle>推荐删减顺序</SectionTitle>
        <ul className="space-y-2 text-foreground/90">
          {["照片、籍贯、婚育等岗位不需要的信息。", "“认真负责、学习能力强”等没有证据的自我评价。", "与目标岗位无关且时间较早的课程、证书和校园活动。", "不同经历中重复表达的同一种职责。", "已经被成果句覆盖的岗位职责清单。"].map(item => <li key={item} className="flex gap-2"><Scissors className="mt-1 size-4 shrink-0 text-primary" />{item}</li>)}
        </ul>
      </section>

      <section className="space-y-4">
        <SectionTitle>把三行职责压成一行成果</SectionTitle>
        <div className="rounded-xl border border-border bg-card p-5 text-sm">
          <p className="flex gap-2 text-muted-foreground"><XCircle className="mt-0.5 size-4 shrink-0 text-red-400" /><s>负责活动策划。负责联系嘉宾。负责活动现场执行和后续复盘。</s></p>
          <p className="mt-3 flex gap-2 font-medium"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />统筹 4 场校园分享会，从嘉宾邀约、流程设计到现场执行闭环交付，并沉淀可复用的筹备清单。</p>
        </div>
        <Prose><p>合并重复主语，保留任务范围与产物。示例数字只用于展示句式，使用时必须替换为你的真实情况。</p></Prose>
      </section>

      <section className="space-y-3 rounded-xl border border-border bg-muted/40 p-5">
        <SubTitle>最后才调整版式</SubTitle>
        <ul className="space-y-2 text-sm text-muted-foreground">
          {["正文优先保持正常可读字号，不用 8px 字体换取一页。", "先减模块间距和重复留白，再轻微调整页边距与行高。", "导出 PDF 后在 100% 缩放下阅读，并检查是否出现孤行、截断和分页错位。", "两页简历应让第一页完整呈现最相关经历，第二页不要只剩一两行。"].map(item => <li key={item} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />{item}</li>)}
        </ul>
      </section>

      <ContentCta title="先做内容取舍，再自动压到一页" desc="Easy Resume 提供自动一页纸与细粒度排版调节；导出前仍建议人工确认可读性与分页。" />
      <RelatedLinks links={[{ href: "/guides/work-experience", label: "精简工作经历" }, { href: "/guides/quantify-achievements", label: "保留高证据成果" }, { href: "/resume-templates", label: "选择合适的简历模板" }, { href: "/resume-builder", label: "在线调整排版" }]} />
    </div>
  </div>;
}
