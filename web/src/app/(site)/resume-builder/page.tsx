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
    "Easy Resume 免费在线简历制作器：12 套模板一键切换不丢内容，字号、行高、边距、强调色与证件照均可微调，支持 PDF / OCR 旧简历导入与 PDF / DOCX / JSON / Markdown 无水印免费导出。",
  path: "/resume-builder",
  ogDescription:
    "免费在线简历制作器：12 套模板一键切换，旧简历导入与 PDF / DOCX 无水印导出永久免费，无需注册。",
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
          编辑排版、12 套模板切换、旧简历导入、本地七维体检、JD 关键词匹配以及 PDF / DOCX / JSON / Markdown 导出全部永久免费且无水印。
          如需启用 5 种招聘视角首筛、深度体检与对话改写，可在设置页配置个人 API 密钥（API Key）。
        </Tldr>

        <section className="space-y-4">
          <SectionTitle>它能帮你做什么</SectionTitle>
          <Prose>
            <p>
              结构化编辑器将内容与排版分离：你只需填写模块内容，或直接导入旧 PDF、纯文本与 JSON，版式由模板自动处理。
            </p>
            <p>
              写完后先运行本地七维体检与 JD 关键词匹配；需要进一步把关时，再配置个人 API 密钥开启 5 种招聘视角首筛。
            </p>
          </Prose>
          <ul className="grid gap-3 sm:grid-cols-2">
            {[
              { icon: LayoutTemplate, t: "12 套模板一键切换", d: "单栏、双栏、页眉、侧边栏与时间线全覆盖，全部标注 ATS 风险等级，切换保留全部内容。" },
              { icon: Wand2, t: "细粒度排版与证件照调节", d: "字号、行高、页边距、侧栏宽度、模块间距、强调色、黑体/宋体及证件照裁剪换底均可调节。" },
              { icon: FileDown, t: "全格式导入与无水印导出", d: "支持 PDF（文字提取与扫描件本地识别）、纯文本、JSON Resume 与 LinkedIn 导入；免费导出 PDF、DOCX、JSON 与 Markdown。" },
              { icon: ShieldCheck, t: "本地七维体检与投递看板", d: "边写边检测表达、成果证据与 ATS 兼容，支持按目标 JD 派生版本并在本地投递看板追踪进度。" },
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
              "按模块填经历：工作 / 项目 / 教育 / 专业技能 / 证书与荣誉，支持富文本格式",
              "选一套模板，微调排版与配色，实时预览并查看本地七维体检与 JD 匹配结果",
              "免费导出真实文字层 PDF 或 Word（DOCX）直接投递；也可配置个人 API 密钥再跑 5 种招聘视角首筛",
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
          <SubTitle>永久免费与隐私保护承诺</SubTitle>
          <ul className="space-y-1.5 text-sm text-muted-foreground">
            {[
              "核心功能与 PDF / DOCX / JSON / Markdown 导出永久免费、无水印、永不自动续费",
              "无账号、无云端简历库，简历内容默认仅保存在当前浏览器；外发大模型前自动剥离隐藏项与联系方式",
              "支持自备个人 API 密钥：覆盖 DeepSeek、硅基流动、智谱清言、阿里云百炼、Kimi、OpenAI、Google Gemini、Anthropic、火山方舟 Coding Plan 与自定义兼容接口共 10 家",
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
          desc="编辑、12 套模板、本地七维体检与全格式导出永久免费，无需注册；配置个人 API 密钥后可接 5 种招聘视角首筛。"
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
