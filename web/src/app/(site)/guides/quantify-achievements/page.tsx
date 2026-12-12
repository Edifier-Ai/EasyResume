import { Hash, TrendingUp, Users2, Repeat2, Trophy, Sparkles } from "lucide-react";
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
import { getStaticRouteLastModified } from "@/lib/site";

export const metadata = seoPage({
  title: "如何量化工作成果：没有数字也能写出分量",
  description:
    "简历量化怎么做？本文给出六类量化角度（增长/规模/对比/频次/排名/从0到1），并针对技术、产品、运营、职能等不同岗位给出可套用的量化句式，让每条经历都有说服力。",
  path: "/guides/quantify-achievements",
  ogDescription: "不会量化？六类角度 + 分岗位句式，让每条经历都有数字、有分量。",
  keywords: ["量化成果", "简历量化", "简历数字", "工作成果怎么写", "简历写法"],
  type: "article",
});

const ANGLES = [
  { icon: TrendingUp, t: "增长 / 提升", d: "效率提升 60%、转化率 +18%、成本降低 58%", e: "最常见的量化，给百分比或倍数。" },
  { icon: Users2, t: "规模 / 体量", d: "服务 200+ 客户、支撑日均 12 万订单、覆盖 40+ 组件", e: "体现你做的事有多大盘面。" },
  { icon: Hash, t: "前后对比", d: "首屏 3.2s → 1.1s、响应 480ms → 120ms", e: "优化类工作最有力的表达。" },
  { icon: Repeat2, t: "频次 / 持续", d: "年交付 12 版、周均输出 3 篇、季度 4 个大版本", e: "体现稳定产出与执行力。" },
  { icon: Trophy, t: "排名 / 占比", d: "组内前 10%、GMV 占比提升至 27%、通过率 83%", e: "用相对位置说明优秀程度。" },
  { icon: Sparkles, t: "从 0 到 1", d: "独立搭建、从 0 到 1 落地、0 预算冷启动", e: "开创性工作本身就是一种量化。" },
];

const BY_ROLE = [
  { role: "技术 / 开发", tips: ["性能：加载/响应时间、QPS、错误率", "效率：发布耗时、构建速度、自动化覆盖", "质量：缺陷率下降、线上事故减少"] },
  { role: "产品", tips: ["业务：转化率、留存率、续约率、GMV", "过程：需求通过率、按期上线率、AB 实验次数", "影响：覆盖用户数、客户数、团队规模"] },
  { role: "运营", tips: ["增长：拉新数、获客成本、ROI", "留存：次留/7 留/月留、活跃提升", "效率：SOP 复用、内容产出效率"] },
  { role: "职能 / 其他", tips: ["规模：招聘人数、培训场次、预算额度", "效率：流程耗时缩短、错误率下降", "认可：满意度、通过率、表彰"] },
];

export default function QuantifyGuidePage() {
  const updated = getStaticRouteLastModified("/guides/quantify-achievements");
  return (
    <div>
      <ContentHero
        badge="写作指南"
        title="如何量化工作成果：让每条经历都有数字"
        desc="很多人不是没做出成绩，而是习惯把工作写成形容词。下面按岗位拆解没有业务增长数据时也能用的量化句式。"
        back={{ href: "/guides", label: "返回指南中心" }}
      />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <Byline updated={updated} method="量化角度与体检引擎的成果证据/弱动词规则对应" article={{ title: "如何量化工作成果：让每条经历都有数字", path: "/guides/quantify-achievements" }} />

        <Tldr>
          量化不只是「提升 XX%」：增长、规模、前后对比、频次、排名、从 0 到 1 六类角度都能用。
          没数据权限就量化你直接负责的部分——代码量、模块数、复盘篇数，诚实是底线。
        </Tldr>

        <section className="space-y-4">
          <SectionTitle>为什么一定要量化</SectionTitle>
          <Prose>
            <p>
              HR 六秒扫一份简历，眼睛会自动停在数字上。「负责用户增长」是模糊的，
              「半年拉新 4.2 万、次留从 28% 提到 41%」是具体的——后者让 HR 立刻知道
              你做过多大的事、做成了什么样。没有数字的经历，等于让 HR 自己猜，而猜的结果
              往往是「跳过」。
            </p>
          </Prose>
        </section>

        <section className="space-y-4">
          <SectionTitle>六类量化角度（总有一类适合你）</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            {ANGLES.map((a) => (
              <div key={a.t} className="rounded-xl border border-border bg-card p-4">
                <p className="flex items-center gap-2 font-semibold">
                  <a.icon className="size-4 text-primary" /> {a.t}
                </p>
                <p className="mt-1.5 text-sm text-foreground/90">{a.d}</p>
                <p className="mt-1 text-xs text-muted-foreground">{a.e}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <SectionTitle>分岗位量化句式</SectionTitle>
          <div className="space-y-3">
            {BY_ROLE.map((r) => (
              <div key={r.role} className="rounded-xl border border-border bg-card p-5">
                <p className="font-semibold text-primary">{r.role}</p>
                <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
                  {r.tips.map((t) => (
                    <li key={t} className="flex items-start gap-2">
                      <span className="mt-2 size-1 shrink-0 rounded-full bg-foreground/40" />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3 rounded-xl border border-border bg-muted/40 p-5">
          <SubTitle>实在没有数据权限怎么办？</SubTitle>
          <p className="text-sm text-muted-foreground">
            有些岗位接触不到核心数据。这时可以量化「你直接负责的部分」：你写的代码量、
            你维护的模块数、你输出的文档/复盘、你协调的人数。哪怕是「独立负责 3 个模块、
            年输出 24 篇复盘」，也比「负责相关工作」强得多。诚实是底线——能量化的量化，
            不能量化的写清你的具体动作，绝不编造数字。
          </p>
        </section>

        <ContentCta
          title="让体检引擎帮你找「缺数字」的地方"
          desc="成果证据维度会检查经历是否给出可核对的结果，揪出每条「负责/参与」式弱表达。"
        />

        <RelatedLinks
          links={[
            { href: "/guides/work-experience", label: "工作经历怎么写" },
            { href: "/guides/project-experience", label: "项目经历怎么写" },
            { href: "/guides", label: "查看全部简历指南" },
            { href: "/resume-examples", label: "完整简历示例库" },
            { href: "/ai-resume-review", label: "AI 简历体检" },
          ]}
        />
      </div>
    </div>
  );
}
