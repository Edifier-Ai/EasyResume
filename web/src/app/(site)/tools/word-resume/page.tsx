import Link from "next/link";
import { ArrowRight, CheckCircle2, FileSpreadsheet } from "lucide-react";
import {
  Byline,
  ContentCta,
  ContentHero,
  RelatedLinks,
  SectionTitle,
  Tldr,
} from "@/components/content/ContentPage";
import { MobileHandoverBar } from "@/components/tools/MobileHandoverBar";
import { Button } from "@/components/ui/button";
import { ATS_RISK_BADGE, TEMPLATE_LIST } from "@/lib/content/templates";
import { JsonLd, faqPageJsonLd, howToJsonLd } from "@/lib/jsonld";
import { seoPage } from "@/lib/seo";
import { getStaticRouteLastModified } from "@/lib/site";

export const metadata = seoPage({
  title: "免费无水印 Word（DOCX）简历模板与在线导出工具",
  description:
    "找真正免费的 Word 简历模板？Easy Resume 提供 12 套在线模板，免注册在线编辑后永久免费无水印导出标准 Word（.docx）与可复制文字层 PDF，适合国企、事业单位与校招网申。",
  path: "/tools/word-resume",
  ogDescription:
    "12 套简历模板免注册在线编辑，永久免费无水印导出标准 Word（.docx）与 PDF，告别排版错位。",
  keywords: [
    "免费 Word 简历模板",
    "简历导出 Word 免费",
    "DOCX 简历模板无水印",
    "国企校招 Word 简历",
    "在线制作 Word 简历",
  ],
});

const FAQS = [
  {
    q: "导出的 Word（.docx）文件是否带水印或限制编辑？",
    a: "不带任何水印，不锁定文档密码，导出后可直接在 Microsoft Word、WPS 或 LibreOffice 中继续二次编辑文字、字号与段落间距。",
  },
  {
    q: "为什么在线编辑后再导出 Word 比直接下载静态 Word 模板更省事？",
    a: "传统静态 Word 模板往往依赖嵌套隐形表格，增删一行文字容易导致整页跨页错位。在 Easy Resume 在线填完内容后，系统按结构化段落自动生成标准 OOXML（.docx）文件，并同步可导出排版一致的 PDF。",
  },
  {
    q: "国企或网申系统同时允许 PDF 和 Word 时，优先传哪种格式？",
    a: "若招聘方未强制指定格式，优先提交文字可选中的标准 PDF 以防不同电脑缺字体跑版；若系统明确要求提交 Word（.doc / .docx）附件或猎头需要二次编辑，直接导出本工具生成的 .docx 即可。",
  },
];

export default function WordResumeToolPage() {
  const updated = getStaticRouteLastModified("/tools/word-resume");
  const recommended = TEMPLATE_LIST.filter((t) => t.atsRisk === "低");

  return (
    <div>
      <JsonLd
        data={{
          "@graph": [
            faqPageJsonLd(FAQS),
            howToJsonLd({
              name: "如何免费在线制作并无水印导出 Word（.docx）简历",
              steps: [
                { name: "挑选合适模板", text: "从下方 8 套 ATS 低风险单栏模板中任选一套，点击一键进入编辑器。" },
                { name: "在线填写或导入旧简历", text: "支持直接填写、粘贴文本或上传旧 PDF 自动导入，实时查看排版与本地七维体检。" },
                { name: "免费导出 Word 与 PDF", text: "点击编辑器顶部导出按钮，选择导出 Word（.docx）或 PDF，全程无需登录与付费。" },
              ],
            }),
          ],
        }}
      />
      <ContentHero
        badge="免费工具 · Word 简历"
        title="免费无水印 Word（DOCX）简历模板与在线导出"
        back={{ href: "/tools", label: "返回免费工具箱" }}
      />
      <div className="mx-auto max-w-4xl space-y-10 px-4 py-12">
        <Byline
          updated={updated}
          method="基于标准 OOXML 结构在浏览器本地生成 .docx，不依赖云端转换"
          article={{
            title: "免费无水印 Word（DOCX）简历模板与在线导出",
            path: "/tools/word-resume",
          }}
        />

        <Tldr>
          面对国企、银行、事业单位或猎头要求提供 Word（.docx）简历附件的场景，Easy Resume 全部 12 套模板均支持免注册在线编辑，并永久免费、无水印导出标准可编辑 .docx 文档与文字可复制的 PDF，避免静态 Word 模板手动改行导致的表格错位。
        </Tldr>

        <section className="space-y-4">
          <SectionTitle>适合导出 Word 与官网网申的 8 套单栏模板</SectionTitle>
          <div className="grid gap-3.5 sm:grid-cols-2">
            {recommended.map((tpl) => {
              const badge = ATS_RISK_BADGE[tpl.atsRisk];
              return (
                <div
                  key={tpl.id}
                  className="flex flex-col justify-between rounded-xl border border-border bg-card p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={`/resume-templates/${tpl.id}`}
                        className="text-base font-bold hover:text-primary"
                      >
                        {tpl.label}
                      </Link>
                      <span className="rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                        {badge.label}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{tpl.layout}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {tpl.bestFor.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                    <Link
                      href={`/resume-templates/${tpl.id}`}
                      className="text-xs text-muted-foreground hover:text-foreground"
                    >
                      查看排版说明
                    </Link>
                    <Button size="sm" asChild>
                      <Link href={`/dashboard?template=${tpl.id}`}>
                        <FileSpreadsheet className="size-3.5" /> 使用并导出 Word
                      </Link>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-muted/25 p-5 sm:p-6">
          <SectionTitle>Easy Resume 导出 Word（DOCX）的四项保障</SectionTitle>
          <ul className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            {[
              "永久免费导出，不设会员墙、不诱导自动续费",
              "无页眉页脚广告、无背景斜向水印、不锁只读密码",
              "纯浏览器本地生成，简历正文不经过第三方文档转换服务器",
              "同一份数据可同时导出 Word、PDF、Markdown 与 JSON 备份",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2 text-foreground/90">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5">
            <Button asChild>
              <Link href="/dashboard?template=classic">
                立刻免费制作 Word 简历 <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </section>

        <MobileHandoverBar path="/tools/word-resume" />

        <section className="space-y-4">
          <SectionTitle>常见问题</SectionTitle>
          <div className="space-y-3">
            {FAQS.map((item) => (
              <div key={item.q} className="rounded-xl border border-border bg-card p-5">
                <h3 className="font-semibold">{item.q}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        <ContentCta title="免注册打开工作台，免费导出无水印 Word 与 PDF" />

        <RelatedLinks
          links={[
            { href: "/guides/resume-pdf-or-word", label: "投简历发 PDF 还是 Word？场景选择标准" },
            { href: "/guides/state-owned-enterprise-resume", label: "国企与事业单位网申简历写法指南" },
            { href: "/compare/free-resume-builders", label: "免费在线简历工具选型对比清单" },
            { href: "/tools/ats-pdf-checker", label: "免费简历 ATS PDF 文字层检测" },
          ]}
        />
      </div>
    </div>
  );
}
