import Link from "next/link";
import { CheckCircle2, FileDown, LayoutTemplate, Wand2, ShieldCheck } from "lucide-react";
import { seoPage } from "@/lib/seo";
import { JsonLd, howToJsonLd } from "@/lib/jsonld";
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
  title: "免费在线简历制作：免注册，无水印导出 PDF",
  description:
    "Easy Resume 免费在线简历制作工具：免注册，12 套单双栏模板一键切换不丢内容，字号、行高、边距、主题色与证件照均可调节，支持旧 PDF 导入及 PDF / Word（DOCX）/ JSON / Markdown 无水印导出。",
  path: "/resume-builder",
  ogDescription:
    "免费在线做简历：免注册，12 套模板一键切换，旧 PDF 导入与 PDF / Word 无水印导出永久免费。",
  keywords: ["免费在线简历制作", "在线做简历", "免费简历制作", "简历模板", "简历导出 PDF"],
});

const BUILD_STEPS = [
  {
    name: "新建或导入已有简历",
    text: "空白建稿、导入旧 PDF、粘贴文本或载入岗位范文，填写姓名与联系方式。",
  },
  {
    name: "按模块填写经历",
    text: "依次填写工作经历、项目经历、教育经历、专业技能、证书与荣誉，支持列表与加粗排版。",
  },
  {
    name: "切换模板并核对体检项",
    text: "在 12 套模板间切换版式、微调字号间距与主题色，对照本地七维体检与岗位 JD 关键词查漏补缺。",
  },
  {
    name: "无水印导出投递",
    text: "免费导出文字可选中复制的 PDF 或 Word（DOCX）直接投递；按需配置个人 API 密钥运行 5 种招聘视角首筛。",
  },
];

export default function ResumeBuilderPage() {
  const updated = getStaticRouteLastModified("/resume-builder");
  return (
    <div>
      <JsonLd
        data={howToJsonLd({
          name: "如何免费在线制作一份可投递简历",
          description: "免注册四步完成简历填写、模板排版、本地七维体检与无水印 PDF / Word 导出。",
          steps: BUILD_STEPS,
        })}
      />
      <ContentHero
        badge="免费在线简历制作"
        title="免费在线做简历，免注册无水印导出 PDF"
      />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <Byline
          updated={updated}
          method="功能范围与产品实际一致"
          article={{
            title: "免费在线做简历，免注册无水印导出 PDF",
            path: "/resume-builder",
          }}
        />

        <Tldr>
          Easy Resume 是免注册的免费在线简历制作工具，适合应届校招、社招与转行求职者。在线编辑、12 套单双栏模板切换、旧 PDF 导入、本地七维体检、岗位 JD 关键词匹配及 PDF / Word（DOCX）/ JSON / Markdown 导出全部永久免费且无水印；配置个人 API 密钥（API Key）后可启用 5 种招聘视角首筛、深度体检与对话改写。
        </Tldr>

        <section className="space-y-4">
          <SectionTitle>核心制作与自检能力</SectionTitle>
          <Prose>
            <p>
              编辑器把文字内容与版式分离：你只管按模块填写经历，或直接导入旧 PDF、纯文本与备份文件，段落对齐与分页由模板自动处理，避免传统文档改一行乱整页的问题。
            </p>
            <p>
              编辑过程中右侧实时更新本地七维体检得分与岗位 JD 关键词覆盖率；需要多视角模拟审阅时，可在设置页配置个人 API 密钥开启 5 种招聘视角首筛。
            </p>
          </Prose>
          <ul className="grid gap-3 sm:grid-cols-2">
            {[
              {
                icon: LayoutTemplate,
                t: "12 套模板一键切换",
                d: "覆盖单栏、双栏、页眉、侧边栏与时间线版式，逐套标注简历自动筛选系统（ATS）解析风险，换模板不丢字。",
              },
              {
                icon: Wand2,
                t: "排版细节与证件照调节",
                d: "字号、行高、页边距、侧栏宽度、模块间距、主题色、黑体或宋体切换，以及证件照裁剪换底均可按需微调。",
              },
              {
                icon: FileDown,
                t: "旧简历导入与无水印导出",
                d: "支持旧 PDF（含扫描件本地识别）、纯文本、备份文件与 LinkedIn 导入；免费导出 PDF、Word（DOCX）、JSON 与 Markdown。",
              },
              {
                icon: ShieldCheck,
                t: "本地七维体检与投递看板",
                d: "边写边排查空泛套话、缺失数据与网申排版风险，支持为不同岗位创建定制版简历，并在本地投递看板跟进进度。",
              },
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
          <SectionTitle>四步完成一份可投递简历</SectionTitle>
          <ol className="space-y-3">
            {BUILD_STEPS.map((s, i) => (
              <li key={s.name} className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  {i + 1}
                </span>
                <p className="text-foreground/90">
                  <strong className="font-semibold text-foreground">{s.name}：</strong>
                  {s.text}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <section className="space-y-4">
          <SectionTitle>12 套免费模板概览</SectionTitle>
          <Prose>
            <p>
              包含稳妥通用的「经典单栏」与左右分栏清晰的双栏侧边栏模板。其中「极简」采用纯黑白排版，其余 11 套支持一键更换主题色。企业官网网申建议选用单栏模板，直接发给 HR 邮箱或打印带去面试可选用双栏模板。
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
                  <p className="text-xs text-muted-foreground">
                    {t.shortDesc} · {t.columns}
                  </p>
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
          <SubTitle>永久免费与本地隐私说明</SubTitle>
          <ul className="space-y-1.5 text-sm text-muted-foreground">
            {[
              "在线编辑、本地体检与 PDF / Word（DOCX）/ JSON / Markdown 导出永久免费、无水印、无自动续费",
              "免注册账号，简历默认仅保存在你当前浏览器的本地存储中；调用大模型前可自动脱敏隐藏联系方式",
              "支持自备个人 API 密钥：兼容 DeepSeek、硅基流动、智谱清言、阿里云百炼、Kimi、OpenAI、Google Gemini、Anthropic、火山方舟 Coding Plan 及本机 Ollama / 第三方接口共 10 类渠道",
            ].map((s) => (
              <li key={s} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                {s}
              </li>
            ))}
          </ul>
        </section>

        <ContentCta title="打开浏览器，免费做一份无水印简历" />

        <RelatedLinks
          links={[
            { href: "/ai-resume-review", label: "免费简历体检：七维评分说明" },
            { href: "/ats-resume-check", label: "ATS 简历检查：网申解析避坑" },
            { href: "/resume-templates", label: "12 套免费简历模板总览" },
            { href: "/resume-examples", label: "各岗位完整简历范文参考" },
          ]}
        />
      </div>
    </div>
  );
}
