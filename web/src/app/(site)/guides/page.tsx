import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  BriefcaseBusiness,
  FileCheck2,
  GraduationCap,
  ListChecks,
  RefreshCw,
  Ruler,
} from "lucide-react";
import { Byline, ContentCta, ContentHero, Tldr } from "@/components/content/ContentPage";
import { JsonLd, itemListJsonLd } from "@/lib/jsonld";
import { seoPage } from "@/lib/seo";
import { getStaticRouteLastModified } from "@/lib/site";

export const metadata = seoPage({
  title: "简历怎么写：应届校招、社招与转行写作指南",
  description:
    "Easy Resume 简历写作指南：覆盖应届生无实习简历、跨行转岗、网申 ATS 关键词匹配、一页纸内容删减、工作经历、项目经历与成果量化 7 个高频场景，附前后改写对比。",
  path: "/guides",
  ogDescription: "覆盖应届校招、转行、ATS 关键词与成果量化的 7 篇实操简历写作指南。",
  keywords: ["简历怎么写", "简历写作指南", "应届生简历怎么写", "转行简历怎么写", "ATS 简历关键词"],
});

const GUIDES = [
  {
    href: "/guides/fresh-graduate-resume",
    title: "应届生没实习简历怎么写？",
    desc: "把课程项目、毕业设计、社团分工与个人作品整理成贴合目标岗位的实证。",
    icon: GraduationCap,
    intent: "应届求职",
  },
  {
    href: "/guides/career-change-resume",
    title: "转行简历怎么写？",
    desc: "从过往工作提炼通用经验，配合近期实战作品回应新岗位硬性门槛。",
    icon: RefreshCw,
    intent: "转行求职",
  },
  {
    href: "/guides/ats-keywords",
    title: "简历关键词怎么匹配 JD？",
    desc: "拆解岗位描述中的技能、职责与业务场景词，自然写进真实经历段落。",
    icon: FileCheck2,
    intent: "ATS 匹配",
  },
  {
    href: "/guides/one-page-resume",
    title: "简历超出一页怎么办？",
    desc: "按岗位相关度删减冗余信息、合并同类职责，保持正文字号清晰可读。",
    icon: Ruler,
    intent: "一页纸删减",
  },
  {
    href: "/guides/work-experience",
    title: "简历工作经历怎么写？",
    desc: "用具体动作、服务规模与结果数据替代「负责、参与」式职责流水账。",
    icon: BriefcaseBusiness,
    intent: "工作经历",
  },
  {
    href: "/guides/project-experience",
    title: "简历项目经历怎么写？",
    desc: "交代项目背景、个人独立承担模块与实际产出，分清个人与团队成果。",
    icon: BookOpen,
    intent: "项目经历",
  },
  {
    href: "/guides/quantify-achievements",
    title: "简历没有数据怎么写？",
    desc: "缺少业务增长百分比时，改用服务规模、交付频次与前后耗时对比量化成果。",
    icon: ListChecks,
    intent: "成果量化",
  },
] as const;

export default function GuidesPage() {
  const updated = getStaticRouteLastModified("/guides");
  return (
    <div>
      <JsonLd
        data={itemListJsonLd({
          name: "简历写作指南：7 个高频难题实操拆解",
          items: GUIDES.map((g) => ({
            name: g.title,
            path: g.href,
            description: g.desc,
          })),
        })}
      />
      <ContentHero
        badge="写作指南"
        title="简历怎么写：7 个高频难题实操拆解"
      />
      <div className="mx-auto max-w-4xl space-y-10 px-4 py-12">
        <Byline
          updated={updated}
          method="结合校招、社招与网申筛选高频问题编写"
          article={{
            title: "简历怎么写：7 个高频难题实操拆解",
            path: "/guides",
          }}
        />

        <Tldr>
          写好一份求职简历抓住三项标准：模块按目标岗位相关性排先后（5 年内经验建议控制在 1 页、600–900 字）、每条经历用「具体动作 + 结果数据」替代职责流水账、官网网申投递对齐简历自动筛选系统（ATS）关键词并选用单栏模板。下方 7 篇指南分别针对无实习应届生、跨行转岗、无数据量化与超页删减提供可直接对照的改法。
        </Tldr>

        <div className="grid gap-4 sm:grid-cols-2">
          {GUIDES.map(({ href, title, desc, icon: Icon, intent }) => (
            <Link
              key={href}
              href={href}
              className="group rounded-2xl border border-border bg-card p-6 transition-colors hover:border-primary/40 hover:bg-muted/30"
            >
              <div className="flex items-start justify-between gap-4">
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-5" />
                </span>
                <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                  {intent}
                </span>
              </div>
              <h2 className="mt-5 text-lg font-semibold tracking-tight">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{desc}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary">
                阅读全文 <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          ))}
        </div>

        <aside className="rounded-xl border border-border bg-muted/40 p-5 text-sm leading-relaxed text-muted-foreground">
          <strong className="text-foreground">真实性底线：</strong>
          简历中的所有数字、职责分工与项目结果必须真实且能由本人清楚说明统计口径。面试追问通常会围绕简历上的具体数字展开，编造或夸大自己无法解释的数据会直接导致面试淘汰。
        </aside>

        <ContentCta title="边对照写作指南，边在线修改简历" />
      </div>
    </div>
  );
}
