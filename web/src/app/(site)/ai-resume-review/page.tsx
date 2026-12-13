import Link from "next/link";
import { Gauge, MapPin, Scale, AlertTriangle, CheckCircle2 } from "lucide-react";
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
import { DIMENSION_LABELS } from "@/lib/checkup/engine";
import config from "@/lib/checkup/config.json";
import { getStaticRouteLastModified } from "@/lib/site";

export const metadata = seoPage({
  title: "AI 简历体检：七维打分、适用范围与局限",
  description:
    "Easy Resume 的本地七维简历体检与深度体检：表达可信度、成果证据、信息完整度、阅读效率、ATS 兼容、时间线、篇幅 0–100 加权打分，问题一键定位到段落。",
  path: "/ai-resume-review",
  ogDescription:
    "本地七维体检开箱免费，权重与规则全公开；配置个人 API 密钥可进一步开启深度体检与对话改写。",
  keywords: ["AI 简历体检", "简历体检", "简历评分", "简历诊断", "ATS 兼容检查"],
});

const WEIGHTS = config.weights as Record<string, number>;
const ORDER = Object.keys(config.weights) as Array<keyof typeof config.weights>;

const DIM_DESC: Record<(typeof ORDER)[number], string> = {
  aiTaste: "检查表达是否具体可信：句式机械对仗、空泛套话堆叠会扣分（同时扫描自我评价与经历正文，并保护常见技术词）。",
  quantification: "检查工作、项目与实践类自定义模块是否给出可核对结果证据；数字、交付物、范围与闭环都算，兼容中英文单位。",
  completeness: "只检查投递所需的客观字段与核心条目结构，不要求生日、照片、婚育等敏感信息。",
  readability: "检查字号、行高、留白、标题层级与中英文段落密度，看 HR 能否快速扫读。",
  ats: "自动识别现代双栏、左侧边栏、右侧边栏 3 套双栏模板的交错提取风险，提示网申改用单栏。",
  timeline: "逐月核对起止倒挂、未来入职日期与未解释职业空窗（兼容在读预计毕业时间与脱产读书期）。",
  length: "评估可见内容的估算篇幅是否落在理想区间（约一页），过短信息量不足、过长重点被稀释。",
};

export default function AiResumeReviewPage() {
  const updated = getStaticRouteLastModified("/ai-resume-review");
  return (
    <div>
      <ContentHero
        badge="简历体检"
        title="简历体检：停笔即出分，问题指到段落"
        desc="不靠黑盒玄学给分。所有检测维度与扣分权重都外置公开，本页讲清它适合查什么、不擅长什么。"
      />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <Byline
          updated={updated}
          method={
            <>
              权重与阈值来自公开规则配置，详情见{" "}
              <Link href="/methodology/resume-checkup" className="text-primary hover:underline">
                简历体检方法论
              </Link>
            </>
          }
          article={{ title: "简历体检：停笔即出分，问题指到段落", path: "/ai-resume-review" }}
        />

        <Tldr>
          基础七维体检是运行在你浏览器本地的规则引擎（永久免费、不上传简历），覆盖表达、证据、完整度、阅读效率、ATS 兼容、时间线与篇幅。
          配置个人 API 密钥（API Key）后，可开启语义级深度体检与对话改写。请把分数用作自查校准参考。
        </Tldr>

        <section className="space-y-4">
          <SectionTitle>七个维度，权重公开</SectionTitle>
          <Prose>
            <p>
              总分是七个维度的加权和（0–100）。权重不写死在代码里，而是外置在
              配置文件中，完全公开——你可以自己核对每一分是怎么来的。
            </p>
          </Prose>
          <div className="space-y-3">
            {ORDER.map((d) => (
              <div key={d} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center justify-between">
                  <p className="font-semibold">{DIMENSION_LABELS[d]}</p>
                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-mono font-semibold text-primary">
                    权重 {Math.round(WEIGHTS[d] * 100)}%
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-muted-foreground">{DIM_DESC[d]}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <SectionTitle>它适合什么</SectionTitle>
          <ul className="space-y-2">
            {[
              "投递前自查：快速发现「表达空泛」「缺成果证据」「双栏模板 ATS 风险」这类高频硬伤",
              "逐条修改：每条问题都关联具体段落，点一下就跳到要改的地方",
              "对比迭代：改完再测，看总分与各维度是否提升，并可联动 JD 关键词匹配",
              "按需深化：配置个人 API 密钥后，可围绕薄弱条目进入深度体检与词级对比改写",
            ].map((s) => (
              <li key={s} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                <span className="text-foreground/90">{s}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-5">
          <SubTitle>
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="size-4 text-amber-500" /> 它的局限（同样重要）
            </span>
          </SubTitle>
          <ul className="space-y-2 text-sm text-foreground/90">
            <li className="flex gap-2">
              <Scale className="mt-0.5 size-4 shrink-0 text-amber-500" />
              分数反映写法与结构清晰度，与你的真实工作能力无直接等同关系。
            </li>
            <li className="flex gap-2">
              <Gauge className="mt-0.5 size-4 shrink-0 text-amber-500" />
              规则基于常见招聘场景归纳，无法覆盖学术 CV、创意作品集等全部特殊行业格式。
            </li>
            <li className="flex gap-2">
              <MapPin className="mt-0.5 size-4 shrink-0 text-amber-500" />
              「表达可信度」基于规则启发判断，可能出现误报；亲笔撰写但句式工整的内容也可能被提醒，最终以你本人判断为准。
            </li>
          </ul>
          <p className="text-sm text-muted-foreground">
            体检结果用于协助发现盲区，具体是否采纳与如何修改均由你决定。
          </p>
        </section>

        <ContentCta
          title="给你的简历做一次免费体检"
          desc="本地七维体检永久免费、无需注册；配置个人 API 密钥后还能开启 5 种招聘视角首筛、深度体检与对话改写。"
        />

        <RelatedLinks
          links={[
            { href: "/methodology/resume-checkup", label: "体检方法论：完整规则与 ATS 实测" },
            { href: "/ats-resume-check", label: "ATS 检查：原理与常见失败" },
            { href: "/guides/quantify-achievements", label: "如何量化你的工作成果" },
            { href: "/resume-builder", label: "免费在线简历制作器" },
          ]}
        />
      </div>
    </div>
  );
}
