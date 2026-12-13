import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { seoPage } from "@/lib/seo";
import { JsonLd, itemListJsonLd } from "@/lib/jsonld";
import {
  ContentHero,
  Prose,
  Byline,
  Tldr,
  ContentCta,
  RelatedLinks,
} from "@/components/content/ContentPage";
import { RESUME_EXAMPLES } from "@/lib/content/examples";
import { getStaticRouteLastModified } from "@/lib/site";

export const metadata = seoPage({
  title: "简历范文参考：应届生、前端、产品、运营与转行",
  description:
    "各岗位完整简历范文参考：应届生校招、前端工程师、产品经理、运营与转行求职。每份范文含自我评价、量化工作与项目经历及写法要点，支持一键载入在线编辑器改写。",
  path: "/resume-examples",
  ogDescription:
    "应届生、前端、产品、运营、转行 5 份完整简历范文，带量化经历与写法拆解，支持一键载入改写。",
  keywords: ["简历范文", "简历参考", "应届生简历范文", "产品经理简历范文", "前端简历范文", "转行简历范文"],
});

export default function ResumeExamplesPage() {
  const updated = getStaticRouteLastModified("/resume-examples");
  return (
    <div>
      <JsonLd
        data={itemListJsonLd({
          name: "各岗位完整简历范文参考",
          items: RESUME_EXAMPLES.map((e) => ({
            name: `${e.title}简历范文`,
            path: `/resume-examples/${e.slug}`,
            description: e.tagline,
          })),
        })}
      />
      <ContentHero
        badge="简历范文"
        title="各岗位完整简历范文与写法拆解"
        desc="挑选相近岗位，一键载入改写"
      />
      <div className="mx-auto max-w-4xl space-y-10 px-4 py-12">
        <Byline
          updated={updated}
          method={
            <>
              范文均为虚构教学样本，量化写法详见{" "}
              <Link href="/guides/quantify-achievements" className="text-primary hover:underline">
                工作成果量化指南
              </Link>
            </>
          }
          article={{
            title: "各岗位完整简历范文与写法拆解",
            path: "/resume-examples",
          }}
        />

        <Tldr>
          本页汇总应届生、前端工程师、产品经理、运营与转行求职 5 份完整简历范文。每份范文包含自我评价、带前后对比数据的经历条目与岗位写法要点，点击即可载入在线编辑器替换为你自己的真实经历。
        </Tldr>

        <Prose>
          <p>
            阅读范文时重点对照三处写法：开头自我评价如何在两三句话内交代年限与代表产出、每条经历如何用具体动作加数值结果代替空泛的「负责日常工作」，以及列出的技能词如何在上文项目里找到对应实证。
          </p>
        </Prose>

        <div className="grid gap-4 sm:grid-cols-2">
          {RESUME_EXAMPLES.map((e) => (
            <div
              key={e.slug}
              className="group flex flex-col rounded-2xl border border-border bg-card p-6 transition-all hover:border-primary/50 hover:shadow-md"
            >
              <Link href={`/resume-examples/${e.slug}`}>
                <h2 className="text-xl font-bold group-hover:text-primary">{e.title}简历范文</h2>
              </Link>
              <p className="mt-1 text-sm text-muted-foreground">{e.tagline}</p>
              <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-foreground/80">
                {e.summary}
              </p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {e.skills.slice(0, 4).map((s) => (
                  <span key={s} className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                    {s}
                  </span>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-4 text-sm font-medium">
                <Link
                  href={`/dashboard?example=${e.slug}`}
                  className="inline-flex items-center gap-1 text-primary hover:underline"
                >
                  套用这份范文改写 <ArrowRight className="size-3.5" />
                </Link>
                <Link
                  href={`/resume-examples/${e.slug}`}
                  className="text-muted-foreground hover:text-foreground"
                >
                  查看完整范文
                </Link>
              </div>
            </div>
          ))}
        </div>

        <ContentCta title="挑一份相近范文，改出你自己的简历" />

        <RelatedLinks
          links={[
            { href: "/guides/quantify-achievements", label: "简历没有数据怎么写：6 种量化方法" },
            { href: "/guides/work-experience", label: "简历工作经历怎么写" },
            { href: "/guides/project-experience", label: "简历项目经历怎么写" },
            { href: "/resume-templates", label: "12 套免费简历模板" },
          ]}
        />
      </div>
    </div>
  );
}
