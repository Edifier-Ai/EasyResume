import { CheckCircle2 } from "lucide-react";
import {
  Byline,
  ContentCta,
  ContentHero,
  Prose,
  RelatedLinks,
  SectionTitle,
  Tldr,
} from "@/components/content/ContentPage";
import { MobileHandoverBar } from "@/components/tools/MobileHandoverBar";
import { JsonLd, faqPageJsonLd } from "@/lib/jsonld";
import { seoPage } from "@/lib/seo";
import { getStaticRouteLastModified } from "@/lib/site";

export const metadata = seoPage({
  title: "真正免费的在线简历制作网站怎么选：导出、水印、ATS 与隐私对比清单",
  description:
    "整理在线简历制作工具的核心选购维度：是否免注册、导出 PDF 与 Word 是否收费或加水印、是否提供真实可复制文字层与 ATS 风险标注、简历数据保存位置与 AI 能力计费方式。",
  path: "/compare/free-resume-builders",
  ogDescription:
    "从导出收费、水印、ATS 解析与本地隐私 4 个可核验维度对比在线简历工具模式。",
  keywords: [
    "免费在线简历制作网站推荐",
    "真正免费的简历网站",
    "无水印导出 PDF Word 简历工具",
    "简历制作网站避雷",
    "本地保存简历工具",
  ],
  type: "article",
});

const COMPARISON_ROWS = [
  {
    dimension: "账号与隐私边界",
    commercial: "多数要求手机号或微信登录，简历正文保存在平台云端数据库",
    wordTemplate: "文件保存在本地，但模板常来自第三方网盘且格式参差",
    easyResume: "无需注册账号，简历、体检历史与投递看板仅存当前浏览器本地",
  },
  {
    dimension: "PDF / Word 导出政策",
    commercial: "编辑免费但导出高清无水印 PDF 或 Word 常见会员收费或自动续费",
    wordTemplate: "本地软件免费导出，但需自行解决不同设备打开时的字体跑版",
    easyResume: "PDF（真实可选中文字层）、Word（.docx）、JSON 与 Markdown 永久免费无水印",
  },
  {
    dimension: "网申系统（ATS）兼容",
    commercial: "模板视觉丰富，但较少明示双栏模板在网申系统中的文字串行风险",
    wordTemplate: "复杂表格套娃易导致网申系统解析字段错位",
    easyResume: "12 套模板均标注 ATS 实测风险等级，导出前提供纯文本读取顺序预览",
  },
  {
    dimension: "排版效率与换模板",
    commercial: "支持在线切换模板，部分高级版式需开通会员解锁",
    wordTemplate: "换一套模板通常需要整份重新复制粘贴与手动调行距",
    easyResume: "12 套单双栏模板一键切换不丢内容，支持自动一页纸同步缩放",
  },
  {
    dimension: "简历体检与 AI 改写",
    commercial: "通常绑定平台点数或按次付费，文本需上传至平台后端",
    wordTemplate: "无内置检测，需手动复制到外部工具逐段检查",
    easyResume: "本地七维体检与 JD 关键词匹配永久免费零上传；高级 AI 支持自备 10 家个人 API 密钥或一键复制提示词",
  },
];

const FAQS = [
  {
    q: "怎么判断一个在线简历网站是不是真正免费无水印？",
    a: "不要只看首页宣传语，建议在填写 3 行测试内容后先点一次“导出 PDF”和“导出 Word”，确认不弹窗要求开会员、不自动勾选连续包月、导出文件没有角标或背景水印且鼠标可正常选中复制文字，再投入时间精修整份简历。",
  },
  {
    q: "Easy Resume 既然永久免费无水印，为什么需要自备个人 API 密钥（API Key）？",
    a: "在线编辑、12 套模板、本地七维体检、JD 关键词匹配、证件照换底、旧 PDF 导入及全部格式导出均在浏览器本地执行，服务器成本极低，因此可永久免费；而大模型调用会产生按量 Token 成本，由用户自备个人 API 密钥按需直连或无状态转发，既免去平台加价订阅，也避免服务端保存简历正文。",
  },
  {
    q: "不注册账号的话，换一台电脑怎么继续编辑简历？",
    a: "可在当前电脑导出 JSON 备份文件（或使用自带的导出 Word / PDF），传到另一台电脑打开网站直接导入即可恢复全部模块与排版设置。",
  },
];

export default function CompareFreeResumeBuildersPage() {
  const updated = getStaticRouteLastModified("/compare/free-resume-builders");
  return (
    <div>
      <JsonLd data={faqPageJsonLd(FAQS)} />
      <ContentHero
        badge="选型对比"
        title="真正免费的在线简历制作网站怎么选？"
        back={{ href: "/tools", label: "返回免费工具箱" }}
      />
      <div className="mx-auto max-w-4xl space-y-10 px-4 py-12">
        <Byline
          updated={updated}
          method="基于可公开核验的导出机制、文件文字层与隐私架构维度整理"
          article={{
            title: "真正免费的在线简历制作网站怎么选？",
            path: "/compare/free-resume-builders",
          }}
        />

        <Tldr>
          挑选免费在线简历工具只需先测四件事：免登录能否直接使用、导出 PDF 与 Word（.docx）是否真正无水印且不触发会员墙、导出的 PDF 能否用鼠标完整选中复制文字（满足网申 ATS 解析）、以及个人简历数据保存在本机还是云端。Easy Resume 在这四项核心能力上均为免费开源架构。
        </Tldr>

        <section className="space-y-4">
          <SectionTitle>三类主流简历制作方式客观对比</SectionTitle>
          <div className="overflow-x-auto rounded-2xl border border-border bg-card">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead className="border-b border-border bg-muted/45 text-xs text-muted-foreground">
                <tr>
                  <th className="w-36 px-4 py-3 font-semibold">核验维度</th>
                  <th className="px-4 py-3 font-semibold">常规商业简历网站</th>
                  <th className="px-4 py-3 font-semibold">本地 Word 静态模板</th>
                  <th className="px-4 py-3 font-semibold text-primary">
                    Easy Resume（AI 简历陪练）
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-foreground/90">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.dimension}>
                    <td className="px-4 py-3.5 font-semibold">{row.dimension}</td>
                    <td className="px-4 py-3.5 text-muted-foreground">{row.commercial}</td>
                    <td className="px-4 py-3.5 text-muted-foreground">{row.wordTemplate}</td>
                    <td className="px-4 py-3.5 font-medium text-foreground">{row.easyResume}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-4">
          <SectionTitle>动笔前 2 分钟自查清单</SectionTitle>
          <Prose>
            <p>
              在任何在线工具投入半小时以上排版前，先用 3 行假内容走通以下 4 步测试，可避免写完导出时被迫付费或重做：
            </p>
          </Prose>
          <ul className="space-y-2.5 rounded-2xl border border-border bg-card p-5 text-sm">
            {[
              "实测点击导出 PDF 与 Word（.docx），确认无需充值会员或开通自动续费。",
              "打开导出的 PDF 按 Ctrl+A / Cmd+A 全选复制，粘贴到记事本核对顺序是否乱序或空白。",
              "检查模板是否明确标出单栏与双栏的网申（ATS）解析风险，官网网申优先选单栏。",
              "查看隐私说明，确认个人手机号、邮箱与履历正文不会在未经确认时外发。",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-foreground/90">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <MobileHandoverBar path="/compare/free-resume-builders" />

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
          title="现在就可以先测一次导出，满意再写整份简历"
          buttonLabel="免注册打开工作台"
        />

        <RelatedLinks
          links={[
            { href: "/tools", label: "免费简历工具箱（体检 / ATS / JD / 证件照）" },
            { href: "/tools/word-resume", label: "免费无水印 Word（DOCX）简历模板" },
            { href: "/guides/free-resume-without-watermark", label: "免费无水印简历制作避坑指南" },
            { href: "/privacy", label: "查看隐私政策与网络请求检查器" },
          ]}
        />
      </div>
    </div>
  );
}
