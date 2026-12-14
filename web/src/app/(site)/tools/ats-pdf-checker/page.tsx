import Link from "next/link";
import {
  Byline,
  ContentCta,
  ContentHero,
  RelatedLinks,
  SectionTitle,
  Tldr,
} from "@/components/content/ContentPage";
import { AtsPdfCheckerClient } from "@/components/tools/AtsPdfCheckerClient";
import { MobileHandoverBar } from "@/components/tools/MobileHandoverBar";
import { JsonLd, faqPageJsonLd, howToJsonLd } from "@/lib/jsonld";
import { seoPage } from "@/lib/seo";
import { getStaticRouteLastModified } from "@/lib/site";

export const metadata = seoPage({
  title: "免费简历 ATS 解析检测：在线查验 PDF 可复制文字层与双栏串行",
  description:
    "投简历已读不回可能是网申系统解析乱码。拖入本地简历 PDF，在浏览器即时查看简历自动筛选系统（ATS）真实读到的纯文本顺序，检测图片扫描件、缺字乱码与左右分栏串行风险。",
  path: "/tools/ats-pdf-checker",
  ogDescription:
    "本地拖入简历 PDF，1 秒查看网申系统（ATS）真实读取顺序，排查图片化、乱码与双栏串行。",
  keywords: [
    "ATS 简历检测",
    "简历 PDF 文字层检查",
    "网申简历解析测试",
    "双栏简历 ATS 串行",
    "简历已读不回原因",
  ],
});

const FAQS = [
  {
    q: "什么是简历 PDF 的可复制文字层？为什么会影响网申结果？",
    a: "企业招聘系统在自动归档简历时会先抽取 PDF 中的纯文本流。如果简历是用设计软件转曲导出的图片，或者采用复杂表格与左右双栏排版，系统提取出的文本可能为空、出现乱码或把两栏文字拼接到同一行，导致经历字段归档错乱。",
  },
  {
    q: "检测出双栏串行或乱码后怎么最快修复？",
    a: "点击页面中的经典单栏模板入口进入工作台，把当前文本粘贴导入后即可自动排版为自上而下单栏布局，导出的 PDF 内置思源黑体/宋体真实文字层，且同步提供免费无水印 Word（DOCX）版本。",
  },
  {
    q: "上传 PDF 检测会保存我的简历吗？",
    a: "不会。本工具通过浏览器内置的 PDF 解析组件在本机内存提取文本，文件不会离开你的设备。",
  },
];

export default function AtsPdfCheckerPage() {
  const updated = getStaticRouteLastModified("/tools/ats-pdf-checker");
  return (
    <div>
      <JsonLd
        data={{
          "@graph": [
            faqPageJsonLd(FAQS),
            howToJsonLd({
              name: "如何免费检测简历 PDF 的 ATS 解析兼容性",
              steps: [
                { name: "选择本地 PDF 简历", text: "将待投递的 PDF 简历拖入检测区，文件仅在本机浏览器读取。" },
                { name: "核对提取文本顺序", text: "检查页数、有效字数、乱码符号与分栏间隔提示，对照纯文本预览确认公司、职位与日期未错行。" },
                { name: "切换低风险单栏重排", text: "若存在扫描件或双栏串行风险，直接载入 8 套 ATS 低风险单栏模板重新导出。" },
              ],
            }),
          ],
        }}
      />
      <ContentHero
        badge="免费工具 · ATS 检测"
        title="免费简历 ATS 解析与 PDF 文字层检测"
        back={{ href: "/tools", label: "返回免费工具箱" }}
      />
      <div className="mx-auto max-w-4xl space-y-10 px-4 py-12">
        <Byline
          updated={updated}
          method={
            <>
              文本提取方式与{" "}
              <Link href="/methodology/resume-checkup" className="text-primary hover:underline">
                12 套模板 ATS 实测方法
              </Link>{" "}
              一致
            </>
          }
          article={{
            title: "免费简历 ATS 解析与 PDF 文字层检测",
            path: "/tools/ats-pdf-checker",
          }}
        />

        <Tldr>
          把准备投递的 PDF 简历拖入本工具，即可在不上传文件的前提下查看简历自动筛选系统（ATS）实际提取出的纯文本流，快速定位纯图片扫描件、特殊字体乱码与左右双栏文字串行三类常见网申淘汰隐患。
        </Tldr>

        <AtsPdfCheckerClient />

        <MobileHandoverBar path="/tools/ats-pdf-checker" />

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

        <ContentCta
          title="用 8 套实测 ATS 低风险单栏模板重新导出"
          href="/resume-templates"
          buttonLabel="查看全部 12 套模板"
        />

        <RelatedLinks
          links={[
            { href: "/ats-resume-check", label: "ATS 简历检查：网申解析原理与避坑指南" },
            { href: "/tools/jd-keyword-match", label: "免费简历与岗位 JD 关键词匹配" },
            { href: "/tools/word-resume", label: "免费无水印 Word（DOCX）简历模板" },
            { href: "/resume-templates/classic", label: "经典单栏简历模板（应届生与网申首选）" },
          ]}
        />
      </div>
    </div>
  );
}
