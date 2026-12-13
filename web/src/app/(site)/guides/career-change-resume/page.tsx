import { ArrowRight, CheckCircle2, XCircle } from "lucide-react";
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

const H1_TITLE = "转行简历怎么写：跨行改写旧经历与补项目方法";

export const metadata = seoPage({
  title: "转行简历怎么写：跨行改写旧经历与补项目方法",
  description:
    "转行或跨岗简历怎么写？本文说明如何对照目标岗位 JD 拆出硬性技能、通用经验与待补项目，改写旧工作经历并补充实战作品，减少跨行筛选顾虑。",
  path: "/guides/career-change-resume",
  ogDescription: "转行简历写法：提炼旧工作里的通用经验，结合近期实战项目回应新岗位要求。",
  keywords: ["转行简历怎么写", "跨行业简历", "转岗简历", "零经验转行简历", "转行项目经历"],
  type: "article",
});

export default function CareerChangeResumeGuidePage() {
  const updated = getStaticRouteLastModified("/guides/career-change-resume");
  return (
    <div>
      <ContentHero
        badge="转行指南"
        title={H1_TITLE}
        back={{ href: "/guides", label: "返回指南中心" }}
      />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <Byline
          updated={updated}
          method="按岗位要求拆解、旧经历改写与实战项目补齐整理"
          article={{ title: H1_TITLE, path: "/guides/career-change-resume" }}
        />

        <Tldr>
          跨行业或跨岗位投递时，收集 3–5 份目标岗位招聘要求（JD）提取共性门槛，保留旧工作中与新方向相通的通用经验（如数据分析、用户访谈、跨部门推进），把无关日常杂务压缩为一行，并在项目经历模块补上 1–2 个针对新岗位的实战作品。切忌虚构原职位名称或把个人练习包装成商业项目。
        </Tldr>

        <section className="space-y-4">
          <SectionTitle>对照 3–5 份招聘要求拆出能力缺口</SectionTitle>
          <Prose>
            <p>
              找 3–5 份职级相近的目标岗位 JD，过滤掉只在某一家公司出现的内部术语，把高频重复出现的要求归进下面三栏：
            </p>
          </Prose>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              ["硬性技能", "入职即需上手的软件工具、分析方法与核心交付物"],
              ["通用经验", "需求调研、数据复盘、客户沟通、流程梳理与跨团队推进"],
              ["待补项目", "正在自学、尚无过往工作实绩支撑的新岗位核心任务"],
            ].map(([title, desc]) => (
              <div key={title} className="rounded-xl border border-border bg-card p-4">
                <strong>{title}</strong>
                <p className="mt-1 text-sm text-muted-foreground">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <SectionTitle>挑出旧工作里的相通经验重新表述</SectionTitle>
          <div className="rounded-xl border border-border bg-card p-5 text-sm">
            <p className="flex gap-2 text-muted-foreground">
              <XCircle className="mt-0.5 size-4 shrink-0 text-red-400" />
              <s>负责线下门店日常排班、商品陈列和到店顾客接待。</s>
            </p>
            <p className="mt-3 flex gap-2 font-medium">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
              统计 300+ 到店未成交顾客的 6 类高频顾虑，协同店长改版试用引导话术与企业微信回访跟进表，月度复购客户占比提升 14%。
            </p>
          </div>
          <Prose>
            <p>
              若目标岗位是用户运营或客户成功，改写后的句子直接展示了用户痛点归类、话术迭代与私域跟进能力。无需硬塞陌生的互联网黑话，把你实际做过的调研、分析与改进结果讲清楚即可。
            </p>
          </Prose>
        </section>

        <section className="space-y-4">
          <SectionTitle>补做 1–2 个贴近新岗位的实战项目</SectionTitle>
          <ul className="space-y-3 text-foreground/90">
            {[
              "针对目标岗位的典型日常任务做完整产出（如竞品体验拆解报告、真实账号运营实测、可运行的功能原型），避免只写「看完了某某网课」",
              "条目内交代清楚问题背景、输入材料、你的操作步骤与实测反馈",
              "附上公开可访问的报告链接、作品集、账号主页或代码仓库，让筛选方点开即可验证",
              "如实标注「个人实战项目」或「转岗作品」，不冒充前东家的商业上线项目",
            ].map((item) => (
              <li key={item} className="flex gap-2">
                <CheckCircle2 className="mt-1 size-4 shrink-0 text-success" />
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-3 rounded-xl border border-border bg-muted/40 p-5">
          <SubTitle>转行简历推荐模块排序</SubTitle>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>明确新求职意向与两句话转型说明</span>
            <ArrowRight className="size-4" />
            <span>新方向实战项目</span>
            <ArrowRight className="size-4" />
            <span>提炼通用经验后的工作经历</span>
            <ArrowRight className="size-4" />
            <span>专业技能与教育背景</span>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            过往工作年限较长时，保留完整起止时间线避免出现断档，但把早年与新方向无关的岗位压缩为「公司 + 职位 + 起止年月 + 1 条通用成果」，把版面留给相关项目与近期经历。
          </p>
        </section>

        <ContentCta title="对照目标岗位要求，在线改写转行简历" />

        <RelatedLinks
          links={[
            { href: "/resume-examples/career-switch", label: "查看转行 / 转岗完整简历范文" },
            { href: "/guides/ats-keywords", label: "简历关键词怎么匹配 JD" },
            { href: "/guides/project-experience", label: "简历项目经历怎么写" },
            { href: "/guides/one-page-resume", label: "简历超出一页怎么办：无关经历删减" },
          ]}
        />
      </div>
    </div>
  );
}
