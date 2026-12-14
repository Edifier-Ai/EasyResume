import Link from "next/link";
import {
  Byline,
  ContentCta,
  ContentHero,
  RelatedLinks,
  SectionTitle,
  Tldr,
} from "@/components/content/ContentPage";
import { MobileHandoverBar } from "@/components/tools/MobileHandoverBar";
import { ResumeScoreToolClient } from "@/components/tools/ResumeScoreToolClient";
import { JsonLd, faqPageJsonLd, howToJsonLd } from "@/lib/jsonld";
import { seoPage } from "@/lib/seo";
import { getStaticRouteLastModified } from "@/lib/site";

export const metadata = seoPage({
  title: "免费在线简历体检与打分工具：粘贴经历或上传 PDF 实时诊断",
  description:
    "免注册免费简历打分工具：粘贴工作与项目经历或上传本地 PDF，即刻在浏览器本地按公开规则计算七维体检分，精准定位模糊开头词、空话黑话与量化缺失，支持保存脱敏体检长图。",
  path: "/tools/resume-score",
  ogDescription:
    "粘贴经历或上传本地 PDF，零注册即时查看简历七维体检得分与扣分原因，免费导出脱敏成绩单图片。",
  keywords: [
    "免费简历打分",
    "在线简历体检",
    "简历诊断工具",
    "简历空话检测",
    "简历量化检查",
  ],
});

const FAQS = [
  {
    q: "在线简历体检打分会上传我的简历文件吗？",
    a: "不会。PDF 文字提取、七维规则打分与成绩单图片绘制全部在当前浏览器本地执行，不会向服务器发送任何简历正文或联系方式。",
  },
  {
    q: "简历体检总分由哪七个维度组成？",
    a: "由表达可信度、成果证据、信息完整度、阅读效率、简历自动筛选系统（ATS）兼容性、时间线连续性与篇幅控制七个公开维度按固定权重加权计算，每一项扣分都会标明对应的总分影响。",
  },
  {
    q: "免费体检和配置个人 API 密钥（API Key）后的深度体检有什么区别？",
    a: "本页的本地七维体检完全免费且无需密钥，能立即发现空泛动词、黑话堆砌、缺少量化数据与格式问题；如需结合目标岗位做语义级改写建议或 5 种招聘视角首筛，可在进入工作台后按需配置个人 API 密钥。",
  },
];

export default function ResumeScoreToolPage() {
  const updated = getStaticRouteLastModified("/tools/resume-score");
  return (
    <div>
      <JsonLd
        data={{
          "@graph": [
            faqPageJsonLd(FAQS),
            howToJsonLd({
              name: "如何使用免费在线简历体检与打分工具",
              description: "在浏览器本地 30 秒完成简历表达与量化自检。",
              steps: [
                { name: "输入或上传简历", text: "粘贴一段工作/项目经历，或点击上传本地 PDF 自动提取文字。" },
                { name: "查看七维扣分明细", text: "点击立即体检打分，查看总分、各维度柱状图与带总分扣分标签的修改建议。" },
                { name: "保存长图或进入编辑器", text: "导出脱敏成绩单图片用于复盘求助，或一键带入编辑器逐句修改并无水印导出。" },
              ],
            }),
          ],
        }}
      />
      <ContentHero
        badge="免费工具 · 简历体检"
        title="免费在线简历体检与打分工具"
        back={{ href: "/tools", label: "返回免费工具箱" }}
      />
      <div className="mx-auto max-w-5xl space-y-10 px-4 py-12">
        <Byline
          updated={updated}
          method={
            <>
              打分规则与权重全部公开，详见{" "}
              <Link href="/methodology/resume-checkup" className="text-primary hover:underline">
                七维体检评分标准
              </Link>
            </>
          }
          article={{
            title: "免费在线简历体检与打分工具",
            path: "/tools/resume-score",
          }}
        />

        <Tldr>
          把现有工作经历、项目描述粘贴进下方输入框，或直接选择本地简历 PDF，浏览器会在本地即时运行七维规则引擎，输出 0–100 分体检成绩、每条问题的扣分原因，并支持免费保存不含个人信息的脱敏成绩单长图。
        </Tldr>

        <ResumeScoreToolClient />

        <MobileHandoverBar path="/tools/resume-score" />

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

        <ContentCta title="体检完后，在工作台边改边看实时涨分" />

        <RelatedLinks
          links={[
            { href: "/tools/ats-pdf-checker", label: "免费简历 ATS PDF 文字层检测" },
            { href: "/tools/jd-keyword-match", label: "免费简历与岗位 JD 关键词匹配" },
            { href: "/guides/quantify-achievements", label: "简历没有数据怎么写：6 种量化方法" },
            { href: "/ai-resume-review", label: "了解本地体检与 5 种招聘视角首筛" },
          ]}
        />
      </div>
    </div>
  );
}
