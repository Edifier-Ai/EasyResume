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

export const metadata = seoPage({
  title: "六秒首筛方法论：五种招聘视角如何产生结论（非真人）",
  description:
    "Easy Resume 的 5种招聘视角 AI 模拟首筛如何工作：模拟互联网/协作/业务/外企/体制内五种典型招聘关注点，给出六秒关键词、第一印象分与过/不过。明确说明它们是 AI Agent、不是真人，结论仅供参考。",
  path: "/methodology/six-second-screening",
  ogDescription:
    "五种招聘视角的 AI 模拟首筛：每个视角关注什么、怎么打分，以及为什么它们不是真人。结论仅供自查参考。",
  keywords: ["六秒首筛", "AI 模拟首筛", "简历首筛", "招聘视角", "AI 简历筛选"],
});

/** 各视角关注点一句话（从 weights/toneGuide 抽象，不复制 prompt） */
const FOCUS: Record<string, string> = {
  "universe-factory": "极度结果导向：盯数据成果、成长速度与业务体量，反感没有数字的「核心系统」。",
  "penguin-factory": "协作与产品感：数「我」和「我们」的比例，看重团队贡献与产品思考。",
  "orange-factory": "业务结果与方法论：看 impact、ownership，反感「完成任务式」被动表达。",
  "foreign-capital": "技术深度与职业叙事：看职业故事的连贯与深度，反感只有技能清单。",
  "system-factory": "稳定与完整：逐月核对时间线，看重学历与稳定性，追问每段空窗。",
};

export default function ScreeningMethodologyPage() {
  return (
    <div className="min-h-screen">
      <ContentHero
        badge="方法论 · 首筛"
        title="六秒首筛方法论：五种视角，先说清它们不是真人"
        desc="Easy Resume 的「5种招聘视角」是一组 AI Agent，模拟不同类型招聘方在六秒内最在意的东西。本页说明它们怎么产生结论、各自关注什么——并明确：它们不是真人，结论仅供你自查参考。"
      />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <Byline updated="2026-08-09" method="视角关注点抽象自各 Agent 的权重与语气设定" article={{ title: "六秒首筛方法论：五种视角，先说清它们不是真人", path: "/methodology/six-second-screening" }} />

        <Tldr>
          「5种招聘视角」是 5 个 AI Agent（宇宙厂/企鹅厂/福报厂/外企/体制内），
          各自模拟一类招聘方在六秒内最在意的点，产出印象分、过/不过与可落地建议。
          它们不是真人，结论当信号用、不当判决。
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
              这五种视角<strong>不是</strong>任何真实公司的 HR，也不是真人招聘官，
              更不代表「大厂真的这样筛人」。它们是基于对真实筛选流程的<strong>抽象与归纳</strong>
              做出的 AI Agent——把「互联网数据导向」「外企深度导向」「体制内稳定导向」等
              典型关注点人格化，帮你从多个角度自查简历。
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
              "你触发首筛后，简历内容（经无状态调用）被同时发给 5 个视角的 Agent",
              "每个 Agent 用自己的「关注权重」在六秒视角下扫读，产出四类结果",
              "结果汇总为：六秒记住的关键词、第一印象分（0–100）、过/不过、一句点评 + 一条可落地建议",
              "5 份结果并排展示，你能一眼看到「哪种视角会被卡住」",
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

        {/* 五种视角 */}
        <section className="space-y-4">
          <SectionTitle>
            <span className="inline-flex items-center gap-2">
              <Users className="size-5 text-primary" /> 五种视角各盯什么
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
            五种视角用的都是黑话代称（宇宙厂/企鹅厂/福报厂/外企/体制内），
            仅用于区分风格，与任何真实公司无关。
          </p>
        </section>

        {/* 怎么用结论 */}
        <section className="space-y-3 rounded-xl border border-border bg-muted/40 p-5">
          <SubTitle>怎么正确看待结论</SubTitle>
          <ul className="space-y-1.5 text-sm text-muted-foreground">
            <li>· 把「过/不过」当信号而非判决：被某个视角卡住，往往说明那类信息没写清。</li>
            <li>· 重点看「六秒记住的关键词」——那是不是你最想被记住的三个词？</li>
            <li>· 每条点评都配一条可落地建议，指到具体段落，改完再测看变化。</li>
            <li>· AI 首筛无法替代真人面试，它只是帮你提前发现简历的「读感」问题。</li>
          </ul>
        </section>

        <ContentCta
          title="免费试一次五种视角的首筛"
          desc="无需注册；无 Key 时只看明确标注的效果预览，配置自己的 API 后运行真实五视角首筛。"
        />

        <RelatedLinks
          links={[
            { href: "/methodology/resume-checkup", label: "简历体检方法论" },
            { href: "/ai-resume-review", label: "AI 简历体检：适用范围与局限" },
            { href: "/privacy", label: "隐私政策：数据如何流动" },
            { href: "/resume-builder", label: "免费在线简历制作器" },
          ]}
        />
      </div>
    </div>
  );
}
