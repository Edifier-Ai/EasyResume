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
  SectionTitle,
} from "@/components/content/ContentPage";
import { MobileHandoverBar } from "@/components/tools/MobileHandoverBar";
import { EXAMPLE_CATEGORIES, RESUME_EXAMPLES } from "@/lib/content/examples";
import { getStaticRouteLastModified } from "@/lib/site";

export const metadata = seoPage({
  title: `简历范文大全（${RESUME_EXAMPLES.length} 个高频岗位）：研发、产品、运营、职能与应届校招`,
  description:
    `收录 ${RESUME_EXAMPLES.length} 份完整岗位简历范文，涵盖前后端、算法、数分、产品、设计、运营、销售、人力财务、银行国企、考研转春招与暑期实习，含量化经历、ATS 关键词与一键载入改写。`,
  path: "/resume-examples",
  ogDescription:
    `${RESUME_EXAMPLES.length} 份全行业高频岗位简历范文，带量化数据与写法拆解，免注册一键载入在线改写。`,
  keywords: [
    "简历范文",
    "个人简历范文大全",
    "应届生简历范文",
    "Java 简历范文",
    "产品经理简历范文",
    "新媒体运营简历范文",
    "考研转春招简历",
    "国企简历范文",
  ],
});

export default function ResumeExamplesPage() {
  const updated = getStaticRouteLastModified("/resume-examples");
  return (
    <div>
      <JsonLd
        data={itemListJsonLd({
          name: `各岗位完整简历范文参考（共 ${RESUME_EXAMPLES.length} 份）`,
          items: RESUME_EXAMPLES.map((e) => ({
            name: `${e.title}简历范文`,
            path: `/resume-examples/${e.slug}`,
            description: e.tagline,
          })),
        })}
      />
      <ContentHero
        badge="简历范文库"
        title={`各岗位完整简历范文与写法拆解（${RESUME_EXAMPLES.length} 份）`}
      />
      <div className="mx-auto max-w-5xl space-y-10 px-4 py-12">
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
            title: `各岗位完整简历范文与写法拆解（${RESUME_EXAMPLES.length} 份）`,
            path: "/resume-examples",
          }}
        />

        <Tldr>
          本页按技术研发、产品设计、运营市场销售、职能金融与校招实习转行五大类，整理了 {RESUME_EXAMPLES.length} 份带前后对比数据的完整简历范文。每份范文均可免注册一键载入在线编辑器，替换为你的真实经历后免费无水印导出 PDF 或 Word。
        </Tldr>

        {/* 快速分类导航 */}
        <nav aria-label="范文分类跳转" className="flex flex-wrap gap-2">
          {EXAMPLE_CATEGORIES.map((cat) => {
            const count = RESUME_EXAMPLES.filter((e) => e.category === cat.id).length;
            return (
              <a
                key={cat.id}
                href={`#cat-${cat.id}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground/90 transition-colors hover:border-primary/50 hover:text-primary"
              >
                {cat.label}
                <span className="rounded-full bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                  {count}
                </span>
              </a>
            );
          })}
        </nav>

        <Prose>
          <p>
            参考范文时重点对照三处写法：开头自我评价如何在两三句话内交代年限与代表产出、每条经历如何用具体动作加数值结果代替空泛的「负责日常工作」，以及列出的技能关键词如何在上文项目中找到实证。
          </p>
        </Prose>

        <div className="space-y-12">
          {EXAMPLE_CATEGORIES.map((cat) => {
            const list = RESUME_EXAMPLES.filter((e) => e.category === cat.id);
            if (list.length === 0) return null;
            return (
              <section key={cat.id} id={`cat-${cat.id}`} className="scroll-mt-20 space-y-4">
                <div>
                  <SectionTitle>{cat.label}</SectionTitle>
                  <p className="mt-1 text-sm text-muted-foreground">{cat.desc}</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {list.map((e) => (
                    <div
                      key={e.slug}
                      className="group flex flex-col rounded-2xl border border-border bg-card p-5 transition-all hover:border-primary/50 hover:shadow-sm"
                    >
                      <Link href={`/resume-examples/${e.slug}`}>
                        <h3 className="text-lg font-bold group-hover:text-primary">
                          {e.title}简历范文
                        </h3>
                      </Link>
                      <p className="mt-1 text-xs text-muted-foreground">{e.tagline}</p>
                      <p className="mt-2.5 line-clamp-2 flex-1 text-sm leading-relaxed text-foreground/80">
                        {e.summary}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {e.skills.slice(0, 4).map((s) => (
                          <span
                            key={s}
                            className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                      <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-border/70 pt-3 text-xs font-medium">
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
              </section>
            );
          })}
        </div>

        <MobileHandoverBar path="/resume-examples" />

        <ContentCta title="挑一份相近范文，改出你自己的简历" />

        <RelatedLinks
          links={[
            { href: "/tools/jd-keyword-match", label: "免费简历与岗位 JD 关键词匹配工具" },
            { href: "/tools/resume-score", label: "免费在线简历体检与打分" },
            { href: "/guides/quantify-achievements", label: "简历没有数据怎么写：6 种量化方法" },
            { href: "/resume-templates", label: "12 套免费简历模板" },
          ]}
        />
      </div>
    </div>
  );
}
