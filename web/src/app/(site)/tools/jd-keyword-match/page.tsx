import Link from "next/link";
import {
  Byline,
  ContentCta,
  ContentHero,
  RelatedLinks,
  SectionTitle,
  Tldr,
} from "@/components/content/ContentPage";
import { JdKeywordMatchClient } from "@/components/tools/JdKeywordMatchClient";
import { MobileHandoverBar } from "@/components/tools/MobileHandoverBar";
import { JsonLd, faqPageJsonLd, howToJsonLd } from "@/lib/jsonld";
import { seoPage } from "@/lib/seo";
import { getStaticRouteLastModified } from "@/lib/site";

export const metadata = seoPage({
  title: "免费简历与岗位 JD 关键词匹配工具：查漏补缺提升网申命中率",
  description:
    "免注册免费 JD 关键词匹配检测工具：粘贴简历文本或上传 PDF 与目标岗位招聘要求（JD），浏览器本地即时计算匹配度得分，标出已命中与缺失关键词，附逐条岗位要求覆盖核对。",
  path: "/tools/jd-keyword-match",
  ogDescription:
    "粘贴简历与目标岗位 JD，免费本地计算关键词匹配度并找出缺失核心词，无需上传数据。",
  keywords: [
    "JD 关键词匹配",
    "简历岗位匹配度检测",
    "简历关键词优化",
    "ATS 关键词工具",
    "简历投递匹配检查",
  ],
});

const FAQS = [
  {
    q: "JD 关键词匹配工具是如何识别中英文专业词与同义词的？",
    a: "工具内置覆盖研发、产品、运营、设计、市场、销售、财务、人力、法务与供应链的岗位词表，支持常见缩写同义归一化（如 K8s 与 Kubernetes、TS 与 TypeScript），并采用词边界匹配防止短英文词误命中。",
  },
  {
    q: "检测出缺失关键词后，应该直接堆砌在简历底部吗？",
    a: "不建议盲目堆砌，也切忌写进自己不具备的技能。正确做法是先筛选出自己确实掌握、只是简历里换了说法或遗漏的词，再结合具体项目动作与结果自然写进经历条目中。",
  },
  {
    q: "工具是否支持投递多个不同岗位？",
    a: "支持。点击进入工作台后，可以从一份主简历一键创建多个岗位定制版简历，分别针对不同目标岗位微调经历侧重点并对比版本差异。",
  },
];

export default function JdKeywordMatchPage() {
  const updated = getStaticRouteLastModified("/tools/jd-keyword-match");
  return (
    <div>
      <JsonLd
        data={{
          "@graph": [
            faqPageJsonLd(FAQS),
            howToJsonLd({
              name: "如何使用免费简历与岗位 JD 关键词匹配工具",
              steps: [
                { name: "放入简历内容", text: "粘贴当前简历正文或上传本地 PDF 自动提取文本。" },
                { name: "粘贴目标岗位 JD", text: "复制招聘页面中的岗位职责与任职要求并开始匹配。" },
                { name: "按真实经历补齐漏项", text: "核对缺失关键词与逐条要求覆盖率，仅将自己真实掌握的技能词融入项目经历。" },
              ],
            }),
          ],
        }}
      />
      <ContentHero
        badge="免费工具 · JD 匹配"
        title="免费简历与岗位 JD 关键词匹配工具"
        back={{ href: "/tools", label: "返回免费工具箱" }}
      />
      <div className="mx-auto max-w-5xl space-y-10 px-4 py-12">
        <Byline
          updated={updated}
          method={
            <>
              词边界匹配与写法规范详见{" "}
              <Link href="/guides/ats-keywords" className="text-primary hover:underline">
                简历关键词匹配 JD 指南
              </Link>
            </>
          }
          article={{
            title: "免费简历与岗位 JD 关键词匹配工具",
            path: "/tools/jd-keyword-match",
          }}
        />

        <Tldr>
          同一份通投简历往往漏掉目标岗位的核心业务词与技术栈简称。将简历文本（或本地 PDF）与招聘 JD 粘贴到下方，浏览器会在本地即时拆解岗位关键词、计算 0–100 匹配度分数并列出未覆盖项，全部运算不依赖登录与云端上传。
        </Tldr>

        <JdKeywordMatchClient />

        <MobileHandoverBar path="/tools/jd-keyword-match" />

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

        <ContentCta title="针对不同目标岗位，免费创建定制版简历" />

        <RelatedLinks
          links={[
            { href: "/guides/ats-keywords", label: "简历关键词怎么匹配 JD：提词与自然融入方法" },
            { href: "/tools/ats-pdf-checker", label: "免费简历 ATS PDF 文字层检测" },
            { href: "/tools/resume-score", label: "免费在线简历体检与打分" },
            { href: "/resume-examples", label: "30 个高频岗位完整简历范文" },
          ]}
        />
      </div>
    </div>
  );
}
