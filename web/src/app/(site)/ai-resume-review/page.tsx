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
  title: "免费简历体检与 AI 诊断：七维打分定位到句",
  description:
    "Easy Resume 免费本地七维简历体检与 AI 深度体检：按表达可信度、成果数据、信息完整度、阅读效率、ATS 兼容、时间线与篇幅输出 0–100 加权总分，问题直接定位到对应段落。",
  path: "/ai-resume-review",
  ogDescription:
    "免费本地七维简历体检，权重与扣分标准公开；配置个人 API 密钥可开启深度体检与对话改写。",
  keywords: ["免费简历体检", "AI 简历体检", "简历评分", "简历诊断", "ATS 兼容检查"],
});

const WEIGHTS = config.weights as Record<string, number>;
const ORDER = Object.keys(config.weights) as Array<keyof typeof config.weights>;

const DIM_DESC: Record<(typeof ORDER)[number], string> = {
  aiTaste:
    "检查经历与自我评价是否具体可信：句式机械排比、空泛套话堆叠会扣分，常见专业术语不受影响。",
  quantification:
    "检查工作、项目与实践经历是否写出可核对的结果数据、交付产出或服务规模，兼容中英文单位。",
  completeness:
    "核对姓名、求职意向、可见联系方式与核心经历条目是否齐全，不要求填写生日、照片、婚育等隐私项。",
  readability:
    "检查字号、行高、留白、标题层级与单段字数，避免排版过密影响 HR 快速扫读。",
  ats:
    "识别现代双栏、左侧边栏、右侧边栏 3 套双栏模板的左右栏文字串行风险，提醒网申投递改用单栏模板。",
  timeline:
    "按月核对起止时间倒挂、未来入职月份与未说明的长期空窗，兼容在读学生预计毕业时间与脱产进修期。",
  length:
    "评估可见内容折算后的页面篇幅是否接近一页标准，过短显得经历单薄，过长容易掩盖重点。",
};

export default function AiResumeReviewPage() {
  const updated = getStaticRouteLastModified("/ai-resume-review");
  return (
    <div>
      <ContentHero
        badge="简历体检"
        title="免费简历体检：实时打分，问题定位到段落"
        desc="规则公开，本地检测不上传"
      />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <Byline
          updated={updated}
          method={
            <>
              权重与扣分阈值来自公开规则配置，详见{" "}
              <Link href="/methodology/resume-checkup" className="text-primary hover:underline">
                简历体检评分标准
              </Link>
            </>
          }
          article={{
            title: "免费简历体检：实时打分，问题定位到段落",
            path: "/ai-resume-review",
          }}
        />

        <Tldr>
          简历体检是运行在当前浏览器本地的免费自检工具，无需注册、不上传简历内容。系统按 7 项公开权重折算 0–100 总分（成果数据 25%、表达可信度 20%、信息完整度 15%、阅读效率 15%、简历自动筛选系统（ATS）兼容 10%、时间线 10%、篇幅 5%），点击扣分项即可跳转到对应段落；配置个人 API 密钥（API Key）后可进一步启用深度体检与对话改写。
        </Tldr>

        <section className="space-y-4">
          <SectionTitle>七项评分维度与公开权重</SectionTitle>
          <Prose>
            <p>
              总分由七项得分按固定权重加权汇总（满分 100 分）。所有权重与扣分阈值均存放在公开配置文件中，方便你逐项核对扣分依据。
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
          <SectionTitle>适用场景</SectionTitle>
          <ul className="space-y-2">
            {[
              "投递前排雷：快速挑出空话套话、缺少结果数据、双栏模板网申串行、起止月份倒挂等常见硬伤",
              "定位修改：每条扣分提示绑定具体模块与段落，点击即可跳到对应编辑框",
              "改后复测：修改文字后总分与单项得分实时刷新，粘贴目标岗位要求还可同步检查关键词覆盖率",
              "按需深挖：配置个人 API 密钥后，可针对薄弱经历启用深度体检与逐句对比改写",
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
              <AlertTriangle className="size-4 text-amber-500" /> 评分边界与局限
            </span>
          </SubTitle>
          <ul className="space-y-2 text-sm text-foreground/90">
            <li className="flex gap-2">
              <Scale className="mt-0.5 size-4 shrink-0 text-amber-500" />
              分数仅衡量简历文字的具体程度与排版规范度，只评价文本写法，不代表求职者的实际专业能力。
            </li>
            <li className="flex gap-2">
              <Gauge className="mt-0.5 size-4 shrink-0 text-amber-500" />
              规则针对校招与社招通用一页或两页简历设计，不适用于学术多页履历（CV）或纯视觉设计作品集。
            </li>
            <li className="flex gap-2">
              <MapPin className="mt-0.5 size-4 shrink-0 text-amber-500" />
              「表达可信度」通过高频套话词表与排比句式规则匹配，偶尔会提示句式工整的亲笔句子；不符合实际情况的提示可直接忽略。
            </li>
          </ul>
          <p className="text-sm text-muted-foreground">
            体检分数适合作为投递前的自查清单，是否修改由你结合岗位实际情况决定。
          </p>
        </section>

        <ContentCta title="给你的简历做一次免费体检" />

        <RelatedLinks
          links={[
            { href: "/methodology/resume-checkup", label: "简历体检评分标准与 ATS 实测" },
            { href: "/ats-resume-check", label: "ATS 简历检查：网申系统避坑" },
            { href: "/guides/quantify-achievements", label: "简历没有数据怎么写：6 种量化方法" },
            { href: "/resume-builder", label: "免费在线简历制作" },
          ]}
        />
      </div>
    </div>
  );
}
