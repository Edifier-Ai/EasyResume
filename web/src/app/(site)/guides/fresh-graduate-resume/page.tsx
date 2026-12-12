import { CheckCircle2, XCircle } from "lucide-react";
import { Byline, ContentCta, ContentHero, Prose, RelatedLinks, SectionTitle, SubTitle, Tldr } from "@/components/content/ContentPage";
import { seoPage } from "@/lib/seo";
import { getStaticRouteLastModified } from "@/lib/site";

const TITLE = "应届生没有实习经历，简历怎么写？";

export const metadata = seoPage({
  title: `${TITLE}｜课程项目与校园经历写法`,
  description: "应届生没有实习经历也能写好简历：用课程项目、毕业设计、社团职责、竞赛和个人作品证明能力，附内容排序、改写示例与投递前检查清单。",
  path: "/guides/fresh-graduate-resume",
  ogDescription: "没有实习经历时，用真实项目、校园职责和作品证明岗位需要的能力。",
  keywords: ["应届生简历怎么写", "没有实习经历简历", "大学生简历", "校招简历", "毕业生简历"],
  type: "article",
});

export default function FreshGraduateResumeGuidePage() {
  const updated = getStaticRouteLastModified("/guides/fresh-graduate-resume");
  return <div>
    <ContentHero badge="校招指南" title={TITLE} desc="招聘方看校招简历时并不只认实习盖章，他们真正关心的是：你有没有做过贴近目标岗位的事、怎么推进、交付了什么。" back={{ href: "/guides", label: "返回指南中心" }} />
    <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
      <Byline updated={updated} method="按岗位相关性、个人行动与证据三项整理" article={{ title: TITLE, path: "/guides/fresh-graduate-resume" }} />
      <Tldr>没有实习时，把简历重点放在 2–3 个与目标岗位相关的课程项目、毕业设计、社团职责或个人作品上。每条写清任务、你的行动和结果；数字只写能够解释和验证的事实。</Tldr>

      <section className="space-y-4">
        <SectionTitle>先把“经历”重新盘一遍</SectionTitle>
        <Prose><p>不要只搜索“实习”两个字。打开一张空表，把做过的事情按下面四类列出，再用目标 JD 筛选：</p></Prose>
        <ul className="grid gap-3 sm:grid-cols-2">
          {[
            ["课程与毕业项目", "报告、系统、实验、调研、设计作品"],
            ["校园职责", "社团、学生组织、志愿活动中的明确任务"],
            ["竞赛与证书", "只保留与岗位相关且能说明过程的内容"],
            ["个人作品", "GitHub、作品集、公众号、数据分析或运营项目"],
          ].map(([name, desc]) => <li key={name} className="rounded-xl border border-border bg-card p-4"><strong>{name}</strong><p className="mt-1 text-sm text-muted-foreground">{desc}</p></li>)}
        </ul>
      </section>

      <section className="space-y-4">
        <SectionTitle>用“任务—行动—证据”写项目</SectionTitle>
        <div className="rounded-xl border border-border bg-card p-5 text-sm">
          <p className="flex gap-2 text-muted-foreground"><XCircle className="mt-0.5 size-4 shrink-0 text-red-400" /><s>参加校园二手交易平台项目，负责前端开发。</s></p>
          <p className="mt-3 flex gap-2 font-medium"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />独立实现商品发布、搜索与收藏 3 个核心流程；根据 8 名同学的可用性测试记录，修复表单中断和筛选状态丢失问题。</p>
          <p className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">示例中的人数与范围仅演示结构，必须替换成你真实完成且能说明测试方法的事实。</p>
        </div>
        <Prose><p>“参加、负责”只描述身份。更有效的句子会说明你交付了哪些部分、使用了什么方法、怎样确认结果。如果没有业务增长数据，可以写功能范围、样本数量、交付频次、性能对比或实际采用情况。</p></Prose>
      </section>

      <section className="space-y-4">
        <SectionTitle>应届生简历的推荐顺序</SectionTitle>
        <ol className="space-y-3 text-foreground/90">
          {["基本信息与求职目标：岗位名称要明确，不写泛泛的“寻求发展平台”。", "教育背景：学校、专业、时间；课程只留与岗位强相关的 3–5 门。", "相关项目或实践：把最能证明岗位能力的内容提前。", "技能与作品链接：技能要能在项目中找到证据，链接确保可访问。", "奖励与校园经历：只保留能补充能力证据的条目。"].map((item, index) => <li key={item} className="flex gap-3"><span className="font-mono text-sm text-primary">0{index + 1}</span><span>{item}</span></li>)}
        </ol>
      </section>

      <section className="space-y-3 rounded-xl border border-border bg-muted/40 p-5">
        <SubTitle>不要用“学生口吻”降低信息密度</SubTitle>
        <p className="text-sm leading-relaxed text-muted-foreground">少写“认真学习、性格开朗、希望获得机会”，多写已完成的行动与产物。招聘方可以接受经验少，但无法从空泛自我评价里判断能力。</p>
      </section>

      <ContentCta title="把课程与项目整理成一份校招简历" desc="先录入真实内容，再用本地体检检查弱动词、信息完整度与 JD 关键词。" />
      <RelatedLinks links={[{ href: "/guides/project-experience", label: "项目经历怎么写" }, { href: "/guides/quantify-achievements", label: "没有增长数据如何量化" }, { href: "/resume-examples", label: "查看完整简历示例" }, { href: "/guides/ats-keywords", label: "ATS 关键词怎么写" }]} />
    </div>
  </div>;
}
