import Link from "next/link";
import { CheckCircle2, FileDown, LayoutTemplate, Wand2, ShieldCheck } from "lucide-react";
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
import { TEMPLATE_LIST } from "@/lib/content/templates";
import { getStaticRouteLastModified } from "@/lib/site";

export const metadata = seoPage({
  title: "免费在线简历制作器",
  description:
    "Easy Resume 免费在线简历制作器：12 套模板一键切换不丢内容，字号/行高/边距/强调色/证件照随心调，支持 PDF/OCR 旧简历导入与 PDF/JSON/Markdown 免费导出。数据只存浏览器本地，无需注册。",
  path: "/resume-builder",
  ogDescription:
    "免费在线简历制作器：12 套模板一键切换，PDF/OCR 导入与文字层 PDF 导出开箱免费，无需注册。",
  keywords: ["在线简历制作", "免费简历制作", "简历制作器", "简历模板", "简历导出 PDF"],
});

export default function ResumeBuilderPage() {
  const updated = getStaticRouteLastModified("/resume-builder");
  return (
    <div>
      <ContentHero
        badge="免费在线简历制作器"
        title="免费在线简历制作：写好、调好、直接导出"
        desc="不用装软件、不用注册，打开浏览器就能把内容和排版分开打理，告别 Word 调一处乱一页。"
      />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <Byline
          updated={updated}
          method="功能以产品实际行为为准"
          article={{ title: "免费在线简历制作：写好、调好、直接导出", path: "/resume-builder" }}
        />

        <Tldr>
          编辑排版、12 套模板切换、PDF/OCR 旧简历导入、本地七维体检、JD 关键词匹配与文字层 PDF 导出全部开箱免费；
          如需 5 种招聘视角真实首筛与 AI 对话改写，可在设置里配置个人 API 密钥。
        </Tldr>

        <section className="space-y-4">
          <SectionTitle>它能帮你做什么</SectionTitle>
          <Prose>
            <p>
              很多人做简历卡在两头：一是排版——Word 调半天还是歪；二是写法——
              写完不知道能不能过筛选。Easy Resume 把这两头都管了：
              结构化编辑器把「内容」和「排版」解耦，你只管填内容（或直接导入旧 PDF/文本），排版交给模板；
              写完后先跑本地七维体检与 JD 匹配，再按需接入 5 种招聘视角的 AI 模拟首筛把关。
            </p>
          </Prose>
          <ul className="grid gap-3 sm:grid-cols-2">
            {[
              { icon: LayoutTemplate, t: "12 套模板一键切换", d: "单栏/双栏/页眉/侧边栏/时间线都有，切换不重排、不丢内容。" },
              { icon: Wand2, t: "排版细到像素", d: "字号、行高、页边距、侧栏宽度、模块/段落间距、强调色、黑体/宋体都能调。" },
              { icon: FileDown, t: "导入与导出全打通", d: "支持 PDF/OCR/文本/JSON 导入；导出真实文字层 PDF、JSON 与 Markdown。" },
              { icon: ShieldCheck, t: "数据默认只存本地", d: "简历存在你当前浏览器的本地存储中，不经过云端简历库。" },
            ].map((c) => (
              <li key={c.t} className="rounded-xl border border-border bg-card p-4">
                <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <c.icon className="size-4" />
                </span>
                <p className="mt-2.5 text-sm font-semibold">{c.t}</p>
                <p className="mt-1 text-sm text-muted-foreground">{c.d}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-4">
          <SectionTitle>从空白到导出，只要四步</SectionTitle>
          <ol className="space-y-3">
            {[
              "新建简历（或导入旧 PDF / 粘贴文本 / 载入岗位范文），补齐基础信息",
              "按模块填经历：工作 / 项目 / 教育 / 技能 / 荣誉证书，支持富文本格式",
              "选一套模板，微调排版与配色，实时预览并查看本地七维体检与 JD 匹配结果",
              "导出真实文字层 PDF，直接投递；也可配置个人 API 密钥再跑 5 种招聘视角首筛",
            ].map((s, i) => (
              <li key={s} className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  {i + 1}
                </span>
                <p className="text-foreground/90">{s}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="space-y-4">
          <SectionTitle>12 套模板，先睹为快</SectionTitle>
          <Prose>
            <p>
              从最稳妥的「经典单栏」到有设计感的双栏侧边栏，其中「极简」为纯黑白无彩色，其余 11 套均跟随强调色。
              双栏类模板更适合人对人传递；网申 ATS 建议用单栏（见各模板实测）。
            </p>
          </Prose>
          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {TEMPLATE_LIST.map((t) => (
              <li key={t.id}>
                <Link
                  href={`/resume-templates/${t.id}`}
                  className="block rounded-lg border border-border bg-card px-3 py-2.5 transition-colors hover:border-primary/50"
                >
                  <p className="text-sm font-medium">{t.label}</p>
                  <p className="text-xs text-muted-foreground">{t.shortDesc} · {t.columns}</p>
                </Link>
              </li>
            ))}
          </ul>
          <p className="text-sm">
            <Link href="/resume-templates" className="text-primary hover:underline">
              查看 12 套模板完整对比与预览图 →
            </Link>
          </p>
        </section>

        <section className="space-y-3 rounded-xl border border-border bg-muted/40 p-5">
          <SubTitle>为什么「免费」还能放心用？</SubTitle>
          <ul className="space-y-1.5 text-sm text-muted-foreground">
            {[
              "无账号、无云端简历库，你的数据默认不出当前浏览器",
              "AI 调用前先剥离隐藏项与联系方式；可用内置网络请求检查器核对每次外发内容",
              "支持自备个人 API 密钥：覆盖 DeepSeek、OpenAI、Anthropic、Gemini、硅基流动、阿里云百炼、Kimi、智谱与自定义兼容接口",
            ].map((s) => (
              <li key={s} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                {s}
              </li>
            ))}
          </ul>
        </section>

        <ContentCta
          title="免费做一份能过筛的简历"
          desc="编辑、模板与本地七维体检开箱免费，无需注册；配置个人 API 密钥后可接 5 种招聘视角首筛。"
        />

        <RelatedLinks
          links={[
            { href: "/ai-resume-review", label: "简历体检：七维打分怎么算" },
            { href: "/ats-resume-check", label: "ATS 检查：原理与常见失败" },
            { href: "/resume-templates", label: "12 套简历模板总览" },
            { href: "/resume-examples", label: "完整简历范文库" },
          ]}
        />
      </div>
    </div>
  );
}
