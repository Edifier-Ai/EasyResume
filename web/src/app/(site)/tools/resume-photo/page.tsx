import {
  Byline,
  ContentCta,
  ContentHero,
  RelatedLinks,
  SectionTitle,
  Tldr,
} from "@/components/content/ContentPage";
import { MobileHandoverBar } from "@/components/tools/MobileHandoverBar";
import { ResumePhotoToolClient } from "@/components/tools/ResumePhotoToolClient";
import { JsonLd, faqPageJsonLd, howToJsonLd } from "@/lib/jsonld";
import { seoPage } from "@/lib/seo";
import { getStaticRouteLastModified } from "@/lib/site";

export const metadata = seoPage({
  title: "免费在线简历证件照裁剪与一键换底色（白底 / 蓝底 / 红底无水印）",
  description:
    "免注册、纯本地处理的免费简历证件照工具：支持一寸（295×413）、二寸（413×579）与 1:1 裁剪，一键切换白底、蓝底、红底与浅灰底色，免费无水印下载高清 JPG，照片绝不上传服务器。",
  path: "/tools/resume-photo",
  ogDescription:
    "免费简历证件照在线裁剪与一键换底色（白/蓝/红/浅灰），纯浏览器本地处理，无水印导出。",
  keywords: [
    "免费证件照换底色",
    "简历证件照在线裁剪",
    "一寸证件照免费制作",
    "简历照片白底蓝底",
    "免费无水印证件照",
  ],
});

const FAQS = [
  {
    q: "简历证件照一般选白底、蓝底还是浅灰底？",
    a: "国企、事业单位、银行与公务员网申通常优先白底或蓝底一寸照；互联网、外企及商务岗位常用白底或浅灰底自然职业照；如果投递欧美外企或强调匿名盲审的技术岗位，通常可不放照片。",
  },
  {
    q: "上传照片换底色会被保存到服务器吗？",
    a: "不会。裁剪与边缘背景换色算法全部通过当前浏览器的 Canvas 在本机内存中完成，不产生任何图片上传请求，处理完直接本地下载 JPG。",
  },
  {
    q: "标准一寸与二寸证件照的电子像素尺寸是多少？",
    a: "按 300 DPI 打印标准，标准一寸为 295×413 像素（25mm×35mm），标准二寸为 413×579 像素（35mm×49mm），本工具已内置对应精确比例。",
  },
];

export default function ResumePhotoToolPage() {
  const updated = getStaticRouteLastModified("/tools/resume-photo");
  return (
    <div>
      <JsonLd
        data={{
          "@graph": [
            faqPageJsonLd(FAQS),
            howToJsonLd({
              name: "如何免费在线制作并更换简历证件照底色",
              steps: [
                { name: "上传正面半身照", text: "从电脑或手机相册选择背景颜色较均匀的正面照片。" },
                { name: "选择尺寸与底色", text: "按网申要求选择一寸、二寸或 1:1，并切换白底、蓝底、红底或浅灰，可微调缩放、位置与边缘容差。" },
                { name: "免费无水印下载", text: "点击下载高清 JPG，或直接进入编辑器放入免费简历模板。" },
              ],
            }),
          ],
        }}
      />
      <ContentHero
        badge="免费工具 · 证件照"
        title="免费简历证件照裁剪与一键换底"
        back={{ href: "/tools", label: "返回免费工具箱" }}
      />
      <div className="mx-auto max-w-4xl space-y-10 px-4 py-12">
        <Byline
          updated={updated}
          method="基于浏览器本地 Canvas 像素边缘泛洪与边界羽化算法实现"
          article={{
            title: "免费简历证件照裁剪与一键换底",
            path: "/tools/resume-photo",
          }}
        />

        <Tldr>
          制作求职简历证件照无需付费或下载手机 App：选择本地照片后即可在当前浏览器免费裁切为一寸（295×413）、二寸（413×579）或 1:1 正方形，并一键替换为白底、蓝底、红底或浅灰底色，照片全程不离本机，导出无任何水印。
        </Tldr>

        <ResumePhotoToolClient />

        <section className="space-y-3">
          <SectionTitle>常见求职场景的简历证件照规范</SectionTitle>
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">投递场景</th>
                  <th className="px-4 py-3 font-semibold">建议尺寸</th>
                  <th className="px-4 py-3 font-semibold">推荐底色</th>
                  <th className="px-4 py-3 font-semibold">注意事项</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-foreground/90">
                <tr>
                  <td className="px-4 py-3 font-medium">国企 / 银行 / 事业单位网申</td>
                  <td className="px-4 py-3">一寸（295×413）</td>
                  <td className="px-4 py-3">蓝底或白底</td>
                  <td className="px-4 py-3 text-muted-foreground">着正装或深色有领衬衫，避免过度美颜</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium">互联网 / 科技 / 咨询社招</td>
                  <td className="px-4 py-3">一寸或 1:1</td>
                  <td className="px-4 py-3">白底或浅灰</td>
                  <td className="px-4 py-3 text-muted-foreground">自然微笑，视觉风格与简历版面统一</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium">外企 / 海外岗位 / 纯技术盲审</td>
                  <td className="px-4 py-3">可不放照片</td>
                  <td className="px-4 py-3">--</td>
                  <td className="px-4 py-3 text-muted-foreground">在编辑器一键隐藏头像模块即可</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <MobileHandoverBar path="/tools/resume-photo" />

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

        <ContentCta title="照片准备好后，免费套用 12 套简历模板制作" />

        <RelatedLinks
          links={[
            { href: "/guides/resume-photo-guide", label: "简历证件照尺寸、底色与是否需要放照片指南" },
            { href: "/tools/word-resume", label: "免费无水印 Word（DOCX）简历模板" },
            { href: "/tools/resume-score", label: "免费在线简历体检与打分" },
            { href: "/resume-templates", label: "12 套免费简历模板" },
          ]}
        />
      </div>
    </div>
  );
}
