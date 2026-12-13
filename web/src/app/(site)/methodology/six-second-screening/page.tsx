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
  title: "5 种招聘视角首筛：AI 模拟审阅标准与边界",
  description:
    "Easy Resume 的 5 种招聘视角首筛如何工作：通过大模型模拟数据增长、协作体验、业务推进、技术深度与履历稳定 5 类典型筛选关注点，输出第一印象分、修改建议与二三轮追问。",
  path: "/methodology/six-second-screening",
  ogDescription:
    "5 种招聘视角首筛：五类模拟筛选角色的关注侧重、脱敏评估流程与使用边界。",
  keywords: ["5 种招聘视角首筛", "AI 简历首筛", "简历模拟审阅", "招聘视角评估", "简历追问演练"],
});

const FOCUS: Record<string, string> = {
  "universe-factory":
    "重数据与增长幅度：优先找百分比提升、前后指标对比与业务体量，对缺少数字支撑的「核心项目」打分严格。",
  "penguin-factory":
    "重团队协同与产品体验：关注个人分工在团队中的位置、用户场景细节以及跨职能配合产出。",
  "orange-factory":
    "重业务推进与问题拆解：关注遇到阻力时如何主动拿结果、总结出什么实用做法，排斥按部就班的任务流水账。",
  "foreign-capital":
    "重专业深度与履历连贯性：关注技术或专业选型背后的权衡依据，以及多段经历之间的能力主线。",
  "system-factory":
    "重规范完整与时间线稳定：逐月核对教育背景与任职起止时间，重点排查频繁跳槽与未说明的长期空窗。",
};

export default function ScreeningMethodologyPage() {
  const updated = getStaticRouteLastModified("/methodology/six-second-screening");
  return (
    <div>
      <ContentHero
        badge="功能说明 · 首筛"
        title="5 种招聘视角首筛原理：AI 模拟审阅标准与边界"
      />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <Byline
          updated={updated}
          method="各视角侧重点归纳自站内模拟角色的评分权重配置"
          article={{
            title: "5 种招聘视角首筛原理：AI 模拟审阅标准与边界",
            path: "/methodology/six-second-screening",
          }}
        />

        <Tldr>
          5 种招聘视角首筛由你配置的大模型同时扮演 5 类典型筛选偏好角色（宇宙厂、企鹅厂、福报厂、外企、体制内），对自动剔除个人联系方式后的简历文本独立打分，输出记住的关键词、第一印象分、过筛判断与逐段修改建议，并支持继续发起二、三轮面试追问。真实运行需在设置页配置个人 API 密钥（API Key）；未配置密钥时固定展示效果预览（未调用模型）。
        </Tldr>

        <section className="space-y-4">
          <SectionTitle>
            <span className="inline-flex items-center gap-2">
              <ScanLine className="size-5 text-primary" /> 一次首筛的完整运行流程
            </span>
          </SectionTitle>
          <ol className="space-y-3">
            {[
              "本地自动脱敏：发起请求前，浏览器自动剔除已隐藏条目及手机号、邮箱、微信号等个人联系方式，仅发送可见的经历文本与目标岗位说明",
              "五类视角同时评估：5 个模拟角色按各自的评分侧重独立审阅简历，分别生成首筛记住的 3–5 个关键词、印象分、过筛意见与具体改法",
              "横向并排对照：5 份结果同屏展示，方便对比同一份简历在不同企业偏好下的短板位置",
              "二、三轮追问与改写：针对某位角色的质疑可继续问答补齐项目细节，确认属实后整理成改写稿替换到简历正文",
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

        <section className="space-y-4">
          <SectionTitle>
            <span className="inline-flex items-center gap-2">
              <Users className="size-5 text-primary" /> 5 种招聘视角的关注侧重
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
        </section>

        <section className="space-y-3 rounded-xl border border-border bg-muted/40 p-5">
          <SubTitle>结果查看与复测建议</SubTitle>
          <ul className="space-y-1.5 text-sm text-muted-foreground">
            <li>· 核对「首筛记住的关键词」是否与你最想突出的代表项目一致；若记住的全是次要杂活，说明重点经历位置靠后或缺少数字。</li>
            <li>· 结合你实际准备投递的目标企业类型看分：投互联网业务岗重点参考数据与推进视角，投国企或银行重点核对时间线与规范视角。</li>
            <li>· 每条修改建议均绑定对应模块，改完正文后可重新运行对比印象分变化。</li>
          </ul>
        </section>

        <section className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-5">
          <SubTitle>
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="size-4 text-amber-500" /> 模拟角色边界说明
            </span>
          </SubTitle>
          <Prose>
            <p className="text-sm text-foreground/90">
              「宇宙厂、企鹅厂、福报厂、外企、体制内」均为区分审阅风格的职场代称，由大模型按预设关注权重生成模拟点评，与任何特定真实企业的招聘部门及录用标准无关。{AGENT_DISCLAIMER}
            </p>
          </Prose>
        </section>

        <ContentCta title="打开简历工作台，体验 5 种招聘视角首筛" />

        <RelatedLinks
          links={[
            { href: "/methodology/resume-checkup", label: "简历体检评分标准与 ATS 实测" },
            { href: "/ai-resume-review", label: "免费本地七维简历体检" },
            { href: "/privacy", label: "隐私与数据流向说明" },
            { href: "/resume-builder", label: "免费在线简历制作" },
          ]}
        />
      </div>
    </div>
  );
}
