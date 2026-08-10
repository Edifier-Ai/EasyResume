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

export const metadata = seoPage({
  title: "完整简历示例库（前端 / 产品 / 运营 / 应届 / 转行）",
  description:
    "可直接参考的完整简历示例：前端工程师、产品经理、运营、应届生、转行/转岗。每份含自我评价、量化工作/项目经历与写法要点，演示「动作 + 量化结果」的正确表达。",
  path: "/resume-examples",
  ogDescription:
    "前端/产品/运营/应届/转行的完整简历示例，每条经历都用「动作 + 量化结果」，可直接参考。",
  keywords: ["简历示例", "简历范文", "前端简历", "产品经理简历", "应届生简历", "转行简历"],
});

export default function ResumeExamplesPage() {
  return (
    <div className="min-h-screen">
      <ContentHero
        badge="简历示例"
        title="完整简历示例：看懂一份好简历长什么样"
        desc="不是「简历怎么写」的空谈，而是五份完整、可直接参考的范例。每条经历都演示「动作 + 量化结果」的正确表达，并标注写法要点。"
      />
      <div className="mx-auto max-w-4xl space-y-10 px-4 py-12">
        <Byline updated="2026-08-09" method="示例为虚构但写法规整，量化方法见 /guides/quantify-achievements" article={{ title: "完整简历示例：看懂一份好简历长什么样", path: "/resume-examples" }} />

        <Tldr>
          示例库覆盖五个高频场景：前端、产品经理、运营、应届生、转行/转岗。
          每份都演示「动作 + 量化结果」的正确表达并标注要点——照它的写法把数字补进
          你的经历，再进编辑器改姓名与细节即可。
        </Tldr>

        <Prose>
          <p>
            看一份完整的范例，比读十篇「技巧」更有用。下面五份示例覆盖最常见的求职场景，
            每份都给出自我评价、量化经历与这份简历「为什么好」的拆解。
          </p>
        </Prose>

        <div className="grid gap-4 sm:grid-cols-2">
          {RESUME_EXAMPLES.map((e) => (
            <Link
              key={e.slug}
              href={`/resume-examples/${e.slug}`}
              className="group flex flex-col rounded-2xl border border-border bg-card p-6 transition-all hover:border-primary/50 hover:shadow-md"
            >
              <h2 className="text-xl font-bold group-hover:text-primary">{e.title}</h2>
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
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary">
                看完整示例 <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>

        <ContentCta
          title="参考示例，免费做你自己的简历"
          desc="无需注册，数据只存本地。写完先体检，再用 5种招聘视角的 AI 模拟首筛挑刺。"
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
