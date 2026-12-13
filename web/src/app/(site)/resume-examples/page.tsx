import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { seoPage } from "@/lib/seo";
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
  title: "完整简历示例库（前端 / 产品 / 运营 / 应届 / 转行）",
  description:
    "可直接参考的完整简历示例：前端工程师、产品经理、运营、应届生、转行/转岗。每份含自我评价、量化工作/项目经历与写法要点，支持一键带入编辑器改写。",
  path: "/resume-examples",
  ogDescription:
    "前端/产品/运营/应届/转行的完整简历示例，每条经历都用「动作 + 量化结果」，支持一键套用改写。",
  keywords: ["简历示例", "简历范文", "前端简历", "产品经理简历", "应届生简历", "转行简历"],
});

export default function ResumeExamplesPage() {
  const updated = getStaticRouteLastModified("/resume-examples");
  return (
    <div>
      <ContentHero
        badge="简历范文"
        title="完整简历示例：看懂一份好简历长什么样"
        desc="读十篇技巧不如拆一份完整范文。挑选与你最接近的岗位，一键带入编辑器替换成自己的真实经历。"
      />
      <div className="mx-auto max-w-4xl space-y-10 px-4 py-12">
        <Byline
          updated={updated}
          method={
            <>
              示例为虚构范文，量化写法见{" "}
              <Link href="/guides/quantify-achievements" className="text-primary hover:underline">
                成果量化指南
              </Link>
            </>
          }
          article={{ title: "完整简历示例：看懂一份好简历长什么样", path: "/resume-examples" }}
        />

        <Tldr>
          范文库覆盖前端、产品经理、运营、应届生、转行/转岗 5 个高频场景，每份均按「动作 + 量化结果」组织并标注写法要点；
          点击任意范文可直接带入编辑器作为草稿骨架。
        </Tldr>

        <Prose>
          <p>
            浏览范文时重点关注三个地方：开头自我评价如何浓缩卖点、经历句子如何避开「负责/参与」并用数字收尾，以及技能词如何在正文里有对应证据。
          </p>
        </Prose>

        <div className="grid gap-4 sm:grid-cols-2">
          {RESUME_EXAMPLES.map((e) => (
            <div
              key={e.slug}
              className="group flex flex-col rounded-2xl border border-border bg-card p-6 transition-all hover:border-primary/50 hover:shadow-md"
            >
              <Link href={`/resume-examples/${e.slug}`}>
                <h2 className="text-xl font-bold group-hover:text-primary">{e.title}</h2>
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
                  带入编辑器改写 <ArrowRight className="size-3.5" />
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

        <ContentCta
          title="参考范文，免费做你自己的简历"
          desc="编辑、12 套模板与本地七维体检永久免费；配置个人 API 密钥（API Key）后可开启 5 种招聘视角首筛。"
        />

        <RelatedLinks
          links={[
            { href: "/guides/quantify-achievements", label: "如何量化你的工作成果" },
            { href: "/guides/work-experience", label: "工作经历怎么写" },
            { href: "/guides/project-experience", label: "项目经历怎么写" },
            { href: "/resume-templates", label: "12 套简历模板" },
          ]}
        />
      </div>
    </div>
  );
}
