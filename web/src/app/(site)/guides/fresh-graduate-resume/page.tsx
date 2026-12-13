import { CheckCircle2, XCircle } from "lucide-react";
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

const H1_TITLE = "应届生没实习简历怎么写：课程项目与校园经历";

export const metadata = seoPage({
  title: "应届生没实习简历怎么写：课程项目与校园经历",
  description:
    "应届生没有实习经历怎么写简历？本文说明如何把课程大作业、毕业设计、社团活动、竞赛与个人作品整理成匹配目标岗位的简历模块，附校招模块排序与改写对比。",
  path: "/guides/fresh-graduate-resume",
  ogDescription: "应届生没有实习经历时，如何用课程项目、毕业设计与校园活动写出一页校招简历。",
  keywords: ["应届生没实习简历怎么写", "应届生简历怎么写", "没有实习经历简历", "大学生校招简历", "毕业生简历"],
  type: "article",
});

export default function FreshGraduateResumeGuidePage() {
  const updated = getStaticRouteLastModified("/guides/fresh-graduate-resume");
  return (
    <div>
      <ContentHero
        badge="校招指南"
        title={H1_TITLE}
        back={{ href: "/guides", label: "返回指南中心" }}
      />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <Byline
          updated={updated}
          method="结合校招简历常见筛选维度与项目改写规范整理"
          article={{ title: H1_TITLE, path: "/guides/fresh-graduate-resume" }}
        />

        <Tldr>
          没有企业实习经历的应届生，应将教育背景置顶（注明 GPA、专业排名与 3–5 门对口专业课），并从课程课题、毕业设计、社团活动或个人作品中挑出 2–3 段贴近目标岗位的经历展开。每段写清任务背景、你独立完成的工作和实际产出（如样本份数、报名人数或在线链接），整份校招简历控制在一页纸内。
        </Tldr>

        <section className="space-y-4">
          <SectionTitle>盘点四类可替代实习的在校经历</SectionTitle>
          <Prose>
            <p>
              校招筛选关注你是否动手做过接近目标岗位的具体事务。列一张清单，把大学期间做过的事按下面四类归拢，挑出与目标岗位招聘要求（JD）最贴近的 2–3 项：
            </p>
          </Prose>
          <ul className="grid gap-3 sm:grid-cols-2">
            {[
              ["课程课题与毕业设计", "市场调研报告、课程实验、数据分析作业、软件或硬件作品"],
              ["社团与校园活动", "招新宣传、讲座统筹、外联拉赞助、志愿服务中的具体分工"],
              ["学科竞赛与专业考证", "保留与投递方向相关、能讲清个人参赛分工与名次的经历"],
              ["自建账号与个人作品", "公众号或小红书运营记录、设计作品集、独立网站或开源代码"],
            ].map(([name, desc]) => (
              <li key={name} className="rounded-xl border border-border bg-card p-4">
                <strong>{name}</strong>
                <p className="mt-1 text-sm text-muted-foreground">{desc}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-4">
          <SectionTitle>把课程作业与校园活动写成项目条目</SectionTitle>
          <div className="rounded-xl border border-border bg-card p-5 text-sm">
            <p className="flex gap-2 text-muted-foreground">
              <XCircle className="mt-0.5 size-4 shrink-0 text-red-400" />
              <s>参加学院秋招经验分享会筹备，负责前期宣传和现场协助。</s>
            </p>
            <p className="mt-3 flex gap-2 font-medium">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
              统筹学院 3 场秋招经验分享会宣传与报名，撰写 4 篇公众号预告推文并联动班级群转发，累计吸引 560 名同学报名，现场签到率达 82%。
            </p>
            <p className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">
              注：上方数字仅演示句式结构，动笔时请替换为你实际统计并能在面试中讲清细节的真实记录。
            </p>
          </div>
          <Prose>
            <p>
              只写「参加、协助」看不出个人作用。有效的校招描述会交代你独立交付了什么内容、用了什么工具或方法、覆盖了多少样本或人群。课程与调研项目同样可以写问卷回收份数、访谈人数、报告字数或功能模块数量。
            </p>
          </Prose>
        </section>

        <section className="space-y-4">
          <SectionTitle>无实习校招简历模块顺序</SectionTitle>
          <ol className="space-y-3 text-foreground/90">
            {[
              "姓名、联系方式与明确求职意向：直接写具体岗位名（如「用户运营实习生 / 校招」），不写「寻求发展平台」",
              "教育背景：学校、专业、起止年月；若 GPA 或专业排名靠前直接标明，附上 3–5 门对口高分课程",
              "项目与实践经历：把课程大作业、毕业设计、个人作品或重点社团专案放在全页视觉中心",
              "专业技能与作品链接：列出的软件或工具需与上方项目呼应，作品链接确认免登录即可打开",
              "证书与荣誉：保留英语四六级、专业资格证、奖学金与对口竞赛奖项",
            ].map((item, index) => (
              <li key={item} className="flex gap-3">
                <span className="font-mono text-sm text-primary">0{index + 1}</span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="space-y-3 rounded-xl border border-border bg-muted/40 p-5">
          <SubTitle>少写学生腔自我评价，多摆做完的事实</SubTitle>
          <p className="text-sm leading-relaxed text-muted-foreground">
            删掉「吃苦耐劳、性格开朗、渴望学习机会、希望贵公司给个平台」这类空泛表态。校招面试官默认应届生经验尚浅，需要从你写出的作业报告、活动执行记录或代码作品里看到动手解决具体问题的过程。
          </p>
        </section>

        <ContentCta title="把课程与校园经历整理成一页校招简历" />

        <RelatedLinks
          links={[
            { href: "/guides/project-experience", label: "简历项目经历怎么写" },
            { href: "/guides/quantify-achievements", label: "简历没有数据怎么写：6 种量化写法" },
            { href: "/resume-examples/fresh-graduate", label: "查看应届生完整简历范文" },
            { href: "/guides/ats-keywords", label: "简历关键词怎么匹配 JD" },
          ]}
        />
      </div>
    </div>
  );
}
