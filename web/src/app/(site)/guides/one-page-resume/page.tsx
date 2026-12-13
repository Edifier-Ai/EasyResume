import { CheckCircle2, Scissors, XCircle } from "lucide-react";
import {
  Byline,
  ContentCta,
  ContentHero,
  Prose,
  RelatedLinks,
  SectionTitle,
  SubTitle,
  Tldr,
} from "@/components/content/ContentPage";
import { seoPage } from "@/lib/seo";
import { getStaticRouteLastModified } from "@/lib/site";

const H1_TITLE = "简历超出一页怎么办：一页纸删减顺序与排版技巧";

export const metadata = seoPage({
  title: "简历超出一页怎么办：一页纸删减顺序与排版技巧",
  description:
    "简历超出一页纸怎么压缩？本文给出一页与两页的字数经验标准（5 年内建议 1 页 600–900 字、字号不低于 12px），以及删减冗余信息、合并重复职责与微调间距的实操顺序。",
  path: "/guides/one-page-resume",
  ogDescription: "简历多出几行变两页怎么办？按删减冗余、合并句子、微调间距三步稳妥收进一页。",
  keywords: ["简历超出一页怎么办", "一页简历写不下", "简历一页还是两页", "简历怎么压缩到一页", "简历排版技巧"],
  type: "article",
});

export default function OnePageResumeGuidePage() {
  const updated = getStaticRouteLastModified("/guides/one-page-resume");
  return (
    <div>
      <ContentHero
        badge="排版指南"
        title={H1_TITLE}
        back={{ href: "/guides", label: "返回指南中心" }}
      />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <Byline
          updated={updated}
          method="结合招聘阅读习惯与本地七维体检的篇幅、阅读效率阈值整理"
          article={{ title: H1_TITLE, path: "/guides/one-page-resume" }}
        />

        <Tldr>
          应届生与工作 5 年以内的求职者，简历建议控制在一页 A4 纸（全文约 600–900 字，正文字号不低于 12px，行高 1.35–1.5）；5 年以上且有多段核心项目的社招骨干可用满两页，避免第二页只多出三五行尾巴。超出一页时按「删无关个人信息与空话 → 合并同类职责句子 → 微调段距与页边距」处理，不靠把字号缩到难以辨认硬塞进一页。
        </Tldr>

        <section className="space-y-4">
          <SectionTitle>逐句筛查的三个去留标准</SectionTitle>
          <ol className="space-y-3 text-foreground/90">
            {[
              "岗位匹配度：这句话是否直接回应了目标岗位招聘要求（JD）里的某项职责或技能？",
              "内容不重复：这句话是否展示了前文没提到过的业务能力，避免两段经历都在写同一类日常杂活？",
              "动作与结果具体：这句话是否写清了操作方法、服务范围或实际结果数据？",
            ].map((item, index) => (
              <li key={item} className="flex gap-3 rounded-xl border border-border bg-card p-4">
                <span className="font-mono text-primary">0{index + 1}</span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
          <Prose>
            <p>
              三条都不沾边的句子直接删掉；与岗位相关但写得太啰嗦的句子合并精简；直接证明核心胜任力且带扎实数据的条目，哪怕占满两行也应完整保留。
            </p>
          </Prose>
        </section>

        <section className="space-y-4">
          <SectionTitle>五类优先删减的内容</SectionTitle>
          <ul className="space-y-2 text-foreground/90">
            {[
              "身高、体重、籍贯、民族、政治面貌（体制内岗位除外）、婚姻状况等与岗位无关的个人信息",
              "「工作认真负责、学习能力强、具备良好团队精神」等无事实支撑的自我评价套话",
              "毕业多年后仍在罗列的大学基础公共课、普通社团干事经历与非对口证书",
              "多段工作经历里反复出现的日常例行事务（如「参加部门周会、整理日报」）",
              "早期非核心工作的展开细枝末节（3 年前非对口岗位保留公司、职位、时间与 1 条代表产出即可）",
            ].map((item) => (
              <li key={item} className="flex gap-2">
                <Scissors className="mt-1 size-4 shrink-0 text-primary" />
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-4">
          <SectionTitle>把三行分散职责合并为一行产出</SectionTitle>
          <div className="rounded-xl border border-border bg-card p-5 text-sm">
            <p className="flex gap-2 text-muted-foreground">
              <XCircle className="mt-0.5 size-4 shrink-0 text-red-400" />
              <s>负责校园行业分享会前期策划。负责联系和接待分享嘉宾。负责活动现场执行和会后复盘整理。</s>
            </p>
            <p className="mt-3 flex gap-2 font-medium">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
              统筹 4 场校内行业分享会，独立完成嘉宾邀约、现场控场与会后纪要发放，累计到场 600+ 人次，整理出社团活动筹备核对表。
            </p>
          </div>
          <Prose>
            <p>
              删掉连续重复的「负责」，把同一件事的前中后期动作收进一句，既省下两行高度，又补上了场次与到场人数。
            </p>
          </Prose>
        </section>

        <section className="space-y-3 rounded-xl border border-border bg-muted/40 p-5">
          <SubTitle>文字精简完，再微调排版参数</SubTitle>
          <ul className="space-y-2 text-sm text-muted-foreground">
            {[
              "正文字号保持在 12px–14px 可读区间，不用 9px 极小字号换取一页纸",
              "优先收紧模块上下间距与多余空行，其次小幅调窄上下页边距或切换「紧凑商务」单栏模板",
              "导出 PDF 后按 100% 比例打开检查：确认没有模块标题单独卡在第一页最底行，也没有第二页只剩两三行文字",
              "确需写成两页的资深求职者，把最近一段核心工作与代表项目完整放在第一页上半部分",
            ].map((item) => (
              <li key={item} className="flex gap-2">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                {item}
              </li>
            ))}
          </ul>
        </section>

        <ContentCta title="在线微调间距，实时预览一页纸分页效果" />

        <RelatedLinks
          links={[
            { href: "/guides/work-experience", label: "简历工作经历怎么写：精简流水账" },
            { href: "/guides/quantify-achievements", label: "简历没有数据怎么写：6 种量化写法" },
            { href: "/resume-templates/compact", label: "紧凑商务单栏模板（适合多经历收进一页）" },
            { href: "/resume-builder", label: "免费在线简历制作" },
          ]}
        />
      </div>
    </div>
  );
}
