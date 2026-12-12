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
  title: "项目经历怎么写：突出你的贡献与可验证结果",
  description:
    "简历项目经历怎么写？本文讲清项目经历与工作经历的取舍、「你做了什么」而非「团队做了什么」的写法、开源/个人项目如何量化（stars/下载量/用户），适合应届生与技术岗。",
  path: "/guides/project-experience",
  ogDescription: "项目经历怎么写？写清「你独立完成了什么」+ 可验证结果，应届与技术岗适用。",
  keywords: ["项目经历怎么写", "简历项目经历", "应届生简历项目", "开源项目简历", "个人项目"],
  type: "article",
});

export default function ProjectExperienceGuidePage() {
  const updated = getStaticRouteLastModified("/guides/project-experience");
  return (
    <div>
      <ContentHero
        badge="写作指南"
        title="项目经历怎么写：写出「你」的那部分"
        desc="对应届生、转行者与技术岗来说，项目经历往往最能直接证明工程与落地能力。"
        back={{ href: "/guides", label: "返回指南中心" }}
      />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <Byline updated={updated} method="写法与体检引擎的成果证据规则一致" article={{ title: "项目经历怎么写：写出「你」的那部分", path: "/guides/project-experience" }} />

        <Tldr>
          项目条目 = 项目是什么 + 你做了什么 + 可验证的结果。关键是写清「你独立完成了什么」，
          别把团队成果当成你的；开源/个人项目用 stars、下载量、用户数证明影响力。
        </Tldr>

        <section className="space-y-4">
          <SectionTitle>项目 vs 工作：什么时候写项目</SectionTitle>
          <ul className="space-y-2 text-foreground/90">
            {[
              "应届生 / 实习生：项目是主要战场，放显眼位置",
              "转行 / 转岗：用「转型项目」证明新技能不是纸上谈兵",
              "技术岗：开源项目 / 个人作品能直接展示工程能力",
              "工作 5 年以上：项目让位于工作经历，只留最有分量的 1–2 个",
            ].map((s) => (
              <li key={s} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                {s}
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-4">
          <SectionTitle>项目经历的三段式</SectionTitle>
          <Prose>
            <p>一个好项目条目 = 项目是什么 + 你做了什么 + 可验证的结果：</p>
          </Prose>
          <div className="rounded-xl border border-border bg-card p-5">
            <p className="font-semibold">开源可视化组件库 <span className="font-normal text-muted-foreground">· 作者 / 维护者</span></p>
            <ul className="mt-3 space-y-1.5 text-sm text-foreground/90">
              <li className="flex gap-2"><span className="mt-2 size-1 shrink-0 rounded-full bg-foreground/40" />设计可插拔渲染架构，支持 Canvas / SVG 双端渲染</li>
              <li className="flex gap-2"><span className="mt-2 size-1 shrink-0 rounded-full bg-foreground/40" />GitHub 2.3k stars，被 30+ 企业项目采用，周均下载量 4k+</li>
            </ul>
            <p className="mt-3 border-t border-border pt-2.5 text-xs text-muted-foreground">
              💡 第一条讲「你做的技术决策」，第二条给「可验证的影响力」（stars / 被采用数 / 下载量）。
            </p>
          </div>
        </section>

        <section className="space-y-4">
          <SectionTitle>最常犯的错：把团队成果当成你的</SectionTitle>
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-card p-5">
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <XCircle className="mt-0.5 size-4 shrink-0 text-red-400" />
                <s className="decoration-red-400/60">我们的电商系统采用了微服务架构，支撑了千万级用户。</s>
              </p>
              <p className="mt-2 flex items-start gap-2 text-sm font-medium text-foreground">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                负责电商系统的订单服务，用消息队列削峰，支撑日均 12 万订单零超卖。
              </p>
              <p className="mt-2.5 border-t border-border pt-2.5 text-xs text-muted-foreground">
                💡 「我们的系统很厉害」不等于「你很厉害」。写你负责的模块 + 你解决的难题 + 量化结果。
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <XCircle className="mt-0.5 size-4 shrink-0 text-red-400" />
                <s className="decoration-red-400/60">毕业设计做了一个图书管理系统，用了很多新技术。</s>
              </p>
              <p className="mt-2 flex items-start gap-2 text-sm font-medium text-foreground">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                独立完成图书管理系统前后端，支持借阅/归还/检索全流程，覆盖 3000+ 藏书数据。
              </p>
              <p className="mt-2.5 border-t border-border pt-2.5 text-xs text-muted-foreground">
                💡 「用了很多新技术」是空话；「独立完成 + 完整流程 + 数据规模」才有说服力。
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-3 rounded-xl border border-border bg-muted/40 p-5">
          <SubTitle>
            <span className="inline-flex items-center gap-2">
              <FolderGit2 className="size-4 text-primary" /> 链接要不要放？
            </span>
          </SubTitle>
          <p className="text-sm text-muted-foreground">
            GitHub / 作品集 / 线上 Demo 链接值得放——它是「可验证结果」的一部分。
            Easy Resume 的项目条目支持加链接与自定义显示文字，招聘方能直接点开看。
          </p>
        </section>

        <ContentCta
          title="把你的项目写成加分项"
          desc="用 Easy Resume 的项目模块，链接、量化、显隐都能调，写完先体检再导出。"
        />

        <RelatedLinks
          links={[
            { href: "/guides/work-experience", label: "工作经历怎么写" },
            { href: "/guides/quantify-achievements", label: "如何量化你的工作成果" },
            { href: "/guides", label: "查看全部简历指南" },
            { href: "/resume-examples", label: "完整简历示例库" },
            { href: "/resume-builder", label: "免费在线简历制作器" },
          ]}
        />
      </div>
    </div>
  );
}
