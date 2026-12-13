import Link from "next/link";
import { AlertTriangle, CheckCircle2, MinusCircle } from "lucide-react";
import { seoPage } from "@/lib/seo";
import { JsonLd, itemListJsonLd } from "@/lib/jsonld";
import {
  ContentHero,
  SectionTitle,
  Prose,
  Byline,
  Tldr,
  ContentCta,
  RelatedLinks,
} from "@/components/content/ContentPage";
import { PublicTemplatePreview } from "@/components/content/PublicTemplatePreview";
import { ATS_RISK_BADGE, TEMPLATE_LIST, type AtsRisk } from "@/lib/content/templates";
import { getStaticRouteLastModified } from "@/lib/site";

export const metadata = seoPage({
  title: "免费简历模板：12 套校招社招单双栏在线套用",
  description:
    "Easy Resume 12 套免费在线简历模板：经典单栏（应届生与官网网申首选）、现代双栏、极简、典雅、页眉、侧边栏、时间线、紧凑商务与卡片模块。逐套标注简历自动筛选系统（ATS）解析风险，支持一键套用无水印导出。",
  path: "/resume-templates",
  ogDescription:
    "12 套免费简历模板，逐套标注网申 ATS 解析风险等级（低风险·推荐 / 中风险 / 高风险），在线一键套用。",
  keywords: ["免费简历模板", "简历模板", "单栏简历模板", "双栏简历模板", "校招简历模板", "ATS 简历模板"],
});

function RiskBadge({ risk }: { risk: AtsRisk }) {
  const map = {
    低: {
      icon: CheckCircle2,
      cls: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300",
    },
    中: {
      icon: MinusCircle,
      cls: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300",
    },
    高: {
      icon: AlertTriangle,
      cls: "border-red-200 bg-red-50 text-red-700 dark:border-red-800/60 dark:bg-red-950/60 dark:text-red-300",
    },
  } as const;
  const m = map[risk];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${m.cls}`}>
      <m.icon className="size-3.5" /> {ATS_RISK_BADGE[risk].label}
    </span>
  );
}

const QUICK_TABLE_ROWS = [
  {
    channel: "企业官网网申 / 应届校招",
    templates: "经典单栏（首选）、极简、紧凑商务",
    structure: "自上而下单栏",
    risk: "低风险·推荐",
  },
  {
    channel: "国企 / 事业单位 / 高校",
    templates: "典雅",
    structure: "单栏宋体居中",
    risk: "低风险·推荐",
  },
  {
    channel: "兼顾版面层次与网申通用",
    templates: "弧形页眉、平直页眉、深色页眉、卡片模块",
    structure: "页眉或圆角分块 + 单栏正文",
    risk: "低风险·推荐",
  },
  {
    channel: "直接发 HR 邮箱 / 现场面试",
    templates: "时间线、现代双栏、左侧边栏、右侧边栏",
    structure: "圆点时间轴 / 左右双栏",
    risk: "中风险 / 高风险",
  },
];

export default function ResumeTemplatesPage() {
  const updated = getStaticRouteLastModified("/resume-templates");
  return (
    <div>
      <JsonLd
        data={itemListJsonLd({
          name: "12 套免费在线简历模板",
          items: TEMPLATE_LIST.map((t) => ({
            name: `${t.label}简历模板`,
            path: `/resume-templates/${t.id}`,
            description: `${t.columns} · ${t.layout}`,
          })),
        })}
      />
      <ContentHero
        badge="简历模板"
        title="12 套免费简历模板：按投递渠道选对单双栏"
        desc="在线直接套用，换模板不丢字"
      />
      <div className="mx-auto max-w-4xl space-y-10 px-4 py-12">
        <Byline
          updated={updated}
          method={
            <>
              解析风险来自 12 套模板 PDF 文本提取实测，详见{" "}
              <Link href="/methodology/resume-checkup#ats-testing" className="text-primary hover:underline">
                模板文本提取实测
              </Link>
            </>
          }
          article={{
            title: "12 套免费简历模板：按投递渠道选对单双栏",
            path: "/resume-templates",
          }}
        />

        <Tldr>
          Easy Resume 提供 12 套免费在线简历模板，逐套标注简历自动筛选系统（ATS）实测解析风险。企业官网网申与应届校招建议选「经典单栏」（低风险·推荐）；国企、事业单位与高校投递适合「典雅」（宋体居中）；直接发给 HR 邮箱或打印带去面试可选「现代双栏」「侧边栏」或「时间线」。其中「极简」为纯黑白排版，其余 11 套均支持一键更换主题色。
        </Tldr>

        <Prose>
          <p>
            下方 12 套模板按网申解析风险由低到高排列，每张卡片附实景版式预览。点击「直接套用」即可携带所选模板进入在线编辑器填写内容，编辑中途可随时切换其他模板。
          </p>
        </Prose>

        <div className="grid gap-5 sm:grid-cols-2">
          {TEMPLATE_LIST.map((t) => (
            <div
              key={t.id}
              className={`group flex flex-col rounded-2xl border bg-card p-4 transition-all hover:border-primary/50 hover:shadow-md ${
                t.recommendedBadge
                  ? "border-emerald-300/80 ring-1 ring-emerald-200/70 dark:border-emerald-800/60 dark:ring-emerald-900/50"
                  : "border-border"
              }`}
            >
              <div className="flex gap-4">
                <Link
                  href={`/resume-templates/${t.id}`}
                  prefetch={false}
                  aria-label={`查看 ${t.label} 模板详情`}
                  className="w-24 shrink-0 sm:w-28"
                >
                  <PublicTemplatePreview templateId={t.id} />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link href={`/resume-templates/${t.id}`} prefetch={false}>
                        <h2 className="text-base font-bold group-hover:text-primary">{t.label}</h2>
                      </Link>
                      {t.recommendedBadge && (
                        <span className="rounded bg-primary px-1.5 py-0.5 text-[11px] font-medium text-primary-foreground">
                          {t.recommendedBadge}
                        </span>
                      )}
                    </div>
                    <RiskBadge risk={t.atsRisk} />
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {t.columns} · {t.shortDesc}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{t.layout}</p>
                  <p className="mt-1.5 text-xs text-foreground/80">
                    适用：{t.bestFor.join("、")}
                  </p>
                  <div className="mt-auto flex flex-wrap items-center gap-3 pt-3 text-xs font-medium">
                    <Link
                      href={`/dashboard?template=${t.id}`}
                      prefetch={false}
                      className="text-primary hover:underline"
                    >
                      直接套用 →
                    </Link>
                    <Link
                      href={`/resume-templates/${t.id}`}
                      prefetch={false}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      版式详情与实测
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <section className="space-y-4">
          <SectionTitle>按投递渠道选模板速查表</SectionTitle>
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">投递渠道</th>
                  <th scope="col" className="px-4 py-3 font-semibold">推荐模板</th>
                  <th scope="col" className="px-4 py-3 font-semibold">版式结构</th>
                  <th scope="col" className="px-4 py-3 font-semibold">网申解析风险</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {QUICK_TABLE_ROWS.map((row) => (
                  <tr key={row.channel}>
                    <td className="px-4 py-3 font-medium text-foreground">{row.channel}</td>
                    <td className="px-4 py-3 text-foreground/90">{row.templates}</td>
                    <td className="px-4 py-3 text-muted-foreground">{row.structure}</td>
                    <td className="px-4 py-3 text-muted-foreground">{row.risk}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <ContentCta title="挑选一套模板，免费开始写简历" />

        <RelatedLinks
          links={[
            { href: "/ats-resume-check", label: "ATS 简历检查：网申系统避坑" },
            { href: "/resume-builder", label: "免费在线简历制作" },
            { href: "/resume-examples", label: "各岗位完整简历范文参考" },
            { href: "/guides/work-experience", label: "简历工作经历怎么写" },
          ]}
        />
      </div>
    </div>
  );
}
