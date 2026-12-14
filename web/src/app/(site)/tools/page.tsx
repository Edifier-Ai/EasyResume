import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Camera,
  FileSearch,
  FileSpreadsheet,
  Scale,
  Target,
} from "lucide-react";
import {
  Byline,
  ContentCta,
  ContentHero,
  RelatedLinks,
  Tldr,
} from "@/components/content/ContentPage";
import { MobileHandoverBar } from "@/components/tools/MobileHandoverBar";
import { JsonLd, itemListJsonLd } from "@/lib/jsonld";
import { seoPage } from "@/lib/seo";
import { getStaticRouteLastModified } from "@/lib/site";

export const metadata = seoPage({
  title: "免费在线求职简历工具箱：体检打分、ATS 检查、JD 匹配与证件照换底",
  description:
    "无需注册的免费求职工具集合：本地七维简历体检打分、PDF 文字层 ATS 解析检测、岗位 JD 关键词匹配、纯前端简历证件照裁剪换底与无水印 Word 简历导出，全程浏览器本地运行。",
  path: "/tools",
  ogDescription:
    "免注册、纯本地运行的 5 个免费简历与求职小工具：体检打分、ATS 检测、JD 匹配、证件照换底与无水印 Word 简历。",
  keywords: [
    "免费简历工具",
    "在线简历体检",
    "ATS 简历检测",
    "JD 关键词匹配",
    "免费简历证件照换底",
    "免费 Word 简历模板",
  ],
});

const TOOLS = [
  {
    href: "/tools/resume-score",
    title: "免费在线简历体检与打分",
    desc: "粘贴经历或上传本地 PDF，即刻按公开权重计算七维分数，定位空话与量化缺失，支持导出脱敏成绩单长图。",
    tag: "即贴即查",
    icon: Activity,
  },
  {
    href: "/tools/ats-pdf-checker",
    title: "简历 ATS 解析与 PDF 文字层检查",
    desc: "在浏览器本地提取简历 PDF 真实可读文本顺序，当场排查图片扫描件、乱码符号与双栏文字串行风险。",
    tag: "网申必查",
    icon: FileSearch,
  },
  {
    href: "/tools/jd-keyword-match",
    title: "简历与岗位 JD 关键词匹配",
    desc: "对照目标招聘要求逐条核对关键词命中率，列出缺失高频技能词，帮助针对性改写岗位定制版简历。",
    tag: "定向投递",
    icon: Target,
  },
  {
    href: "/tools/resume-photo",
    title: "免费简历证件照裁剪与一键换底",
    desc: "纯前端本地画布处理，支持一寸、二寸与 1:1 裁剪，一键切换白底、蓝底、红底与浅灰，免费无水印下载。",
    tag: "无水印下载",
    icon: Camera,
  },
  {
    href: "/tools/word-resume",
    title: "免费无水印 Word（DOCX）简历模板",
    desc: "面向国企、事业单位与要求提交 Word 附件的网申场景，12 套实测模板支持在线编辑并免费导出 .docx。",
    tag: "国企 / 校招",
    icon: FileSpreadsheet,
  },
  {
    href: "/compare/free-resume-builders",
    title: "免费在线简历制作工具选型对比",
    desc: "按导出收费、水印政策、网申系统解析风险与本地隐私四项可核验标准，梳理简历制作工具的避坑清单。",
    tag: "选型指南",
    icon: Scale,
  },
] as const;

export default function ToolsIndexPage() {
  const updated = getStaticRouteLastModified("/tools");
  return (
    <div>
      <JsonLd
        data={itemListJsonLd({
          name: "Easy Resume 免费在线求职简历工具箱",
          items: TOOLS.map((tool) => ({
            name: tool.title,
            path: tool.href,
            description: tool.desc,
          })),
        })}
      />
      <ContentHero
        badge="免费工具箱"
        title="免注册的免费简历与求职工具集合"
      />
      <div className="mx-auto max-w-4xl space-y-10 px-4 py-12">
        <Byline
          updated={updated}
          method="所有工具均在当前浏览器本地执行，不保存简历正文与照片"
          article={{
            title: "免注册的免费简历与求职工具集合",
            path: "/tools",
          }}
        />

        <Tldr>
          Easy Resume 免费工具箱将简历制作前后的高频刚需拆为 5 个开箱即用的纯本地网页工具：简历体检打分、PDF 文字层 ATS 检查、JD 关键词匹配、简历证件照一寸/二寸换底及免费无水印 Word 简历导出。全程无需注册账号，文件与照片仅在本机浏览器处理。
        </Tldr>

        <div className="grid gap-4 sm:grid-cols-2">
          {TOOLS.map(({ href, title, desc, tag, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="group flex flex-col rounded-2xl border border-border bg-card p-6 transition-colors hover:border-primary/45 hover:bg-muted/25"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-5" />
                </span>
                <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                  {tag}
                </span>
              </div>
              <h2 className="mt-4 text-lg font-semibold tracking-tight group-hover:text-primary">
                {title}
              </h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{desc}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary">
                立即免费使用 <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>

        <MobileHandoverBar path="/tools" />

        <ContentCta
          title="所有小工具结果都可直接衔接完整简历编辑器"
          buttonLabel="进入我的简历"
        />

        <RelatedLinks
          links={[
            { href: "/resume-templates", label: "12 套免费简历模板与 ATS 风险表" },
            { href: "/resume-examples", label: "30 个高频岗位完整简历范文" },
            { href: "/guides", label: "校招、社招与转行写作指南" },
            { href: "/privacy", label: "隐私边界与网络请求检查器" },
          ]}
        />
      </div>
    </div>
  );
}
