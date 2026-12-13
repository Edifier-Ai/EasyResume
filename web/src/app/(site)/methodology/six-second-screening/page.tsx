import { AlertTriangle, ScanLine, Users } from "lucide-react";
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
import { AGENTS, AGENT_DISCLAIMER } from "@/lib/agents";
import { HrAvatar } from "@/components/screening/HrAvatar";
import { getStaticRouteLastModified } from "@/lib/site";

export const metadata = seoPage({
  title: "六秒首筛方法论：5 种招聘视角如何产生结论（非真人）",
  description:
    "Easy Resume 的 5 种招聘视角 AI 模拟首筛如何工作：模拟数据导向、协作导向、业务导向、技术深度导向与稳定导向 5 种典型招聘关注点，明确说明非真人且结论仅供参考。",
  path: "/methodology/six-second-screening",
  ogDescription:
    "5 种招聘视角的 AI 模拟首筛：每个视角关注什么、怎么打分，以及为什么它们不是真人。结论仅供自查参考。",
  keywords: ["六秒首筛", "AI 模拟首筛", "简历首筛", "招聘视角", "AI 简历筛选"],
});

/** 各视角关注点一句话（从 weights/toneGuide 抽象，不复制 prompt） */
const FOCUS: Record<string, string> = {
  "universe-factory": "极度结果导向：盯数据成果、成长速度与业务体量，反感没有数字的「核心系统」。",
  "penguin-factory": "协作与产品感：数「我」和「我们」的比例，看重团队贡献与产品思考。",
  "orange-factory": "业务结果与方法论：看业务影响与主动担当，反感「完成任务式」被动表达。",
  "foreign-capital": "技术深度与职业叙事：看职业故事的连贯与深度，反感只有技能清单。",
  "system-factory": "稳定与完整：逐月核对时间线，看重学历与稳定性，追问每段空窗。",
};

export default function ScreeningMethodologyPage() {
  const updated = getStaticRouteLastModified("/methodology/six-second-screening");
  return (
    <div>
      <ContentHero
        badge="方法论 · 首筛"
        title="六秒首筛方法论：5 种招聘视角，先说清它们不是真人"
        desc="投递前很难同时找五位不同背景的招聘官帮你看简历。本页说明模拟首筛的工作方式、各自关注点以及使用边界。"
      />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <Byline
          updated={updated}
          method="视角关注点抽象自各模拟角色的权重与语气设定"
          article={{ title: "六秒首筛方法论：5 种招聘视角，先说清它们不是真人", path: "/methodology/six-second-screening" }}
        />

        <Tldr>
          5 种招聘视角首筛包含 5 个大模型模拟角色（宇宙厂、企鹅厂、福报厂、外企、体制内），
          各自按不同的关注权重扫读简历，输出记住的关键词、第一印象分、通过结果与改进建议，并支持二/三轮追问。
          它们为虚构模拟角色，结论仅供自查参考；真实运行需配置个人 API 密钥（API Key），无密钥时展示效果预览（未调用模型）。
        </Tldr>

        {/* 非真人声明（最重要，置顶） */}
        <section className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-5">
          <SubTitle>
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="size-4 text-amber-500" /> 首先：它们不是真人
            </span>
          </SubTitle>
          <Prose>
            <p>
              这 5 种招聘视角<strong>不是</strong>任何真实公司的 HR，也不是真人招聘官，
              更不代表「大厂真的这样筛人」。它们是基于对真实筛选流程的<strong>抽象与归纳</strong>
              做出的 AI 模拟角色——把「数据导向」「深度导向」「稳定导向」等典型关注点具象化，帮你从多个角度自查简历。
            </p>
            <p className="text-sm text-muted-foreground">{AGENT_DISCLAIMER}</p>
          </Prose>
        </section>

        {/* 怎么产生结论 */}
        <section className="space-y-4">
          <SectionTitle>
            <span className="inline-flex items-center gap-2">
              <ScanLine className="size-5 text-primary" /> 一次首筛如何产生
            </span>
          </SectionTitle>
          <ol className="space-y-3">
            {[
              "触发真实首筛前，浏览器会先剥离隐藏字段与联系方式，再将脱敏后的经历正文发给你配置的模型",
              "5 种招聘视角按各自的关注权重与扫读时长独立评估，产出关键词、印象分、过/不过与改进建议",
              "5 份结果并排展示，一眼看出「简历在哪种招聘偏好下最容易被卡住」",
              "首筛后可继续发起二/三轮面试式追问，并把追问补充的真实事实转入 AI 简历陪练写回简历",
            ].map((s, i) => (
              <li key={s} className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  {i + 1}
                </span>
                <p className="text-foreground/90">{s}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* 5 种招聘视角 */}
        <section className="space-y-4">
          <SectionTitle>
            <span className="inline-flex items-center gap-2">
              <Users className="size-5 text-primary" /> 5 种招聘视角各盯什么
            </span>
          </SectionTitle>
          <div className="space-y-3">
            {AGENTS.map((a) => (
              <div key={a.id} className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
                <HrAvatar agentId={a.id} size={40} className="shrink-0" />
                <div>
                  <p className="font-semibold">{a.displayName}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{FOCUS[a.id] ?? a.toneGuide}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            5 种招聘视角统一采用行业黑话代称（宇宙厂/企鹅厂/福报厂/外企/体制内），
            仅用于区分评估风格，与任何真实公司无关。
          </p>
        </section>

        {/* 怎么用结论 */}
        <section className="space-y-3 rounded-xl border border-border bg-muted/40 p-5">
          <SubTitle>怎么正确看待结论</SubTitle>
          <ul className="space-y-1.5 text-sm text-muted-foreground">
            <li>· 把通过结果用作信号参考：被某个视角卡住，往往说明对应维度的信息写得不够明确。</li>
            <li>· 重点看「首筛记住的关键词」，确认它们与你最希望突出的优势一致。</li>
            <li>· 每条点评均附具体修改建议并定位到段落，改完后可再次运行核对变化。</li>
            <li>· 模拟首筛无法替代真人面试，适合作为投递前的读感自查工具。</li>
          </ul>
        </section>

        <ContentCta
          title="体验 5 种招聘视角首筛"
          desc="无需注册。未配置个人 API 密钥时展示效果预览（未调用模型）；配置密钥后并行运行 5 种招聘视角首筛与追问。"
        />

        <RelatedLinks
          links={[
            { href: "/methodology/resume-checkup", label: "简历体检方法论" },
            { href: "/ai-resume-review", label: "简历体检：适用范围与局限" },
            { href: "/privacy", label: "隐私政策：数据如何流动" },
            { href: "/resume-builder", label: "免费在线简历制作器" },
          ]}
        />
      </div>
    </div>
  );
}
