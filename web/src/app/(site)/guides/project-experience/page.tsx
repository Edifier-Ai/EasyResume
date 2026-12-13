import { CheckCircle2, XCircle, FolderGit2 } from "lucide-react";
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
import { getStaticRouteLastModified } from "@/lib/site";

export const metadata = seoPage({
  title: "简历项目经历怎么写：分清个人职责与实际成果",
  description:
    "简历项目经历怎么写？本文给出项目经历三要素（项目目标、个人独立分工、可核对产出），附校招活动运营、课程毕设与技术项目的正反改写对比，适合应届生、运营产品与研发岗。",
  path: "/guides/project-experience",
  ogDescription: "简历项目经历写法：拆出你个人承担的工作与实际产出，覆盖校招、运营产品与技术岗案例。",
  keywords: ["简历项目经历怎么写", "项目经历怎么写", "应届生项目经历", "课程项目写进简历", "运营项目经历"],
  type: "article",
});

export default function ProjectExperienceGuidePage() {
  const updated = getStaticRouteLastModified("/guides/project-experience");
  return (
    <div>
      <ContentHero
        badge="写作指南"
        title="简历项目经历怎么写：分清个人职责与实际成果"
        back={{ href: "/guides", label: "返回指南中心" }}
      />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <Byline
          updated={updated}
          method="检测标准与本地七维体检的成果数据规则一致"
          article={{
            title: "简历项目经历怎么写：分清个人职责与实际成果",
            path: "/guides/project-experience",
          }}
        />

        <Tldr>
          每段项目经历写清三件事：项目解决什么问题、你个人独立承担哪一部分、最终产出了什么可核对结果（每段控制在 2–3 条要点）。多人合作项目必须把个人分工从团队总业绩中拆出来；应届生与转行求职者建议精选 2–3 个贴近目标岗位的项目重点展开。
        </Tldr>

        <section className="space-y-4">
          <SectionTitle>哪些情况需要重点写项目经历</SectionTitle>
          <ul className="space-y-2 text-foreground/90">
            {[
              "应届生与在校实习生：缺少全职履历时，课程课题、毕业设计、竞赛或社团活动专案就是核心支撑材料",
              "跨行与转岗求职者：用 1–2 个针对新岗位的调研、运营或开发实战项目证明已具备上手能力",
              "运营、产品与市场岗：把单次大型营销活动、专项改版或用户调研拆出来，集中呈现从策划到复盘的完整产出",
              "工作 5 年以上的社招求职者：重心放在工作经历，项目模块只保留 1–2 个最具代表性的攻坚专项即可",
            ].map((s) => (
              <li key={s} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                {s}
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-4">
          <SectionTitle>项目经历三要素与跨岗位示范</SectionTitle>
          <Prose>
            <p>无论是校园活动、运营策划还是软件开发，清晰的项目条目都由「项目定位 + 个人动作 + 实际结果」构成：</p>
          </Prose>
          <div className="space-y-3">
            <div className="rounded-xl border border-border bg-card p-5">
              <p className="font-semibold">
                校园秋招求职讲座与社群运营 <span className="font-normal text-muted-foreground">· 活动统筹（校招 / 运营通用示例）</span>
              </p>
              <ul className="mt-3 space-y-1.5 text-sm text-foreground/90">
                <li className="flex gap-2">
                  <span className="mt-2 size-1 shrink-0 rounded-full bg-foreground/40" />
                  统筹 3 场行业嘉宾分享会，设计海报报名裂变与企微进群路径，累计吸引 1200+ 本校学生报名，活动到场率达 78%
                </li>
                <li className="flex gap-2">
                  <span className="mt-2 size-1 shrink-0 rounded-full bg-foreground/40" />
                  整理场地报批、物料核对与会后干货纪要模板，社群 7 日互动留存率保持在 65%，流程清单被社团换届沿用
                </li>
              </ul>
            </div>

            <div className="rounded-xl border border-border bg-card p-5">
              <p className="font-semibold">
                开源图表可视化组件库 <span className="font-normal text-muted-foreground">· 独立作者（研发 / 技术示例）</span>
              </p>
              <ul className="mt-3 space-y-1.5 text-sm text-foreground/90">
                <li className="flex gap-2">
                  <span className="mt-2 size-1 shrink-0 rounded-full bg-foreground/40" />
                  独立实现折线图、柱状图等 12 类常用数据图表与按需加载配置，核心包压缩体积控制在 45KB 以内
                </li>
                <li className="flex gap-2">
                  <span className="mt-2 size-1 shrink-0 rounded-full bg-foreground/40" />
                  编写在线交互文档与 40+ 自动化测试用例，累计获 GitHub 2.3k stars，被 30+ 企业后台项目接入
                </li>
              </ul>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <SectionTitle>高频失分点：把团队大盘当成个人业绩</SectionTitle>
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-card p-5">
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <XCircle className="mt-0.5 size-4 shrink-0 text-red-400" />
                <s className="decoration-red-400/60">参与公司双十一大促项目，全店总销售额突破两千万元。</s>
              </p>
              <p className="mt-2 flex items-start gap-2 text-sm font-medium text-foreground">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                负责双十一老客复购专场，针对近 90 天未下单会员配置阶梯满减券与短信触达，带来回流订单 4300+ 笔、专场成交额 68 万元。
              </p>
              <p className="mt-2.5 border-t border-border pt-2.5 text-xs text-muted-foreground">
                改写思路：全店两千万是整个公司的盘子，面试官无从判断你的贡献；聚焦到你亲手操盘的子会场、目标人群与回流单量才经得起追问。
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-5">
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <XCircle className="mt-0.5 size-4 shrink-0 text-red-400" />
                <s className="decoration-red-400/60">毕业课题做了大学生消费习惯调研，熟练运用了多种统计分析工具。</s>
              </p>
              <p className="mt-2 flex items-start gap-2 text-sm font-medium text-foreground">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                独立设计问卷并回收 420 份有效样本，用 Excel 与 SPSS 做交叉分析，拆出 3 类高频冲动消费场景并输出 1.2 万字调研报告（获院级优秀毕设）。
              </p>
              <p className="mt-2.5 border-t border-border pt-2.5 text-xs text-muted-foreground">
                改写思路：删掉「运用了多种工具」这类空话，直接列出有效样本数、使用的方法和最终交付的报告成果。
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-3 rounded-xl border border-border bg-muted/40 p-5">
          <SubTitle>
            <span className="inline-flex items-center gap-2">
              <FolderGit2 className="size-4 text-primary" /> 作品链接与附件建议
            </span>
          </SubTitle>
          <p className="text-sm text-muted-foreground">
            活动复盘文档、公众号文章、设计作品集、数据分析报告或 GitHub 仓库链接都可以附在项目标题旁，让招聘方点开就能核对实物。投递前请用无痕窗口确认链接无需登录权限即可正常打开。
          </p>
        </section>

        <ContentCta title="在线整理项目经历，自动排查空话与缺数据条目" />

        <RelatedLinks
          links={[
            { href: "/guides/work-experience", label: "简历工作经历怎么写" },
            { href: "/guides/quantify-achievements", label: "简历没有数据怎么写：6 种量化写法" },
            { href: "/guides/fresh-graduate-resume", label: "应届生没实习简历怎么写" },
            { href: "/resume-examples", label: "各岗位完整简历范文参考" },
          ]}
        />
      </div>
    </div>
  );
}
