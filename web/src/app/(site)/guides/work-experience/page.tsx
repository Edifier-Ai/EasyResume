import Link from "next/link";
import { CheckCircle2, XCircle } from "lucide-react";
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
  title: "工作经历怎么写：结构、动词与量化（附改写对照）",
  description:
    "简历工作经历怎么写？本文给出标准结构（公司/职位/时间/成果）、强动词选择、「动作+量化结果」写法，以及「负责/参与」式弱表达的前后改写对照，帮你写出过筛的工作经历。",
  path: "/guides/work-experience",
  ogDescription: "工作经历怎么写？标准结构 + 强动词 + 量化结果，附「负责式」弱表达的前后改写对照。",
  keywords: ["工作经历怎么写", "简历工作经历", "简历写法", "量化成果", "简历动词"],
  type: "article",
});

const REWRITES = [
  {
    bad: "负责公司官网的日常维护与更新。",
    good: "独立维护公司官网，年完成 40+ 次内容更新与 3 次改版，页面加载速度提升 35%。",
    why: "把「负责」换成「独立维护」，补上频次（40+ 次）与可验证结果（速度 +35%）。",
  },
  {
    bad: "参与了用户增长项目，效果不错。",
    good: "作为核心成员推进用户增长项目，设计 3 条拉新路径，半年内新用户注册量提升 62%。",
    why: "「参与」「效果不错」都是空话；写明你的角色（核心成员）、做了什么（3 条路径）、结果（+62%）。",
  },
  {
    bad: "协助团队完成了后台系统的开发。",
    good: "负责后台系统订单模块开发，用 Redis 缓存热点数据，接口平均响应从 480ms 降至 120ms。",
    why: "「协助」太弱；明确你负责的模块，并给出性能优化的前后对比。",
  },
  {
    bad: "平时也会做一些数据分析的工作。",
    good: "搭建周报复盘看板，用 SQL 提取 12 个核心指标，推动 2 次运营策略调整，转化率提升 9%。",
    why: "「平时也会做」没有信息量；给出具体产出（看板/指标）与业务影响（转化率 +9%）。",
  },
];

export default function WorkExperienceGuidePage() {
  const updated = getStaticRouteLastModified("/guides/work-experience");
  return (
    <div>
      <ContentHero
        badge="写作指南"
        title="工作经历怎么写：让每条都有分量"
        desc="工作经历是 HR 扫读时最先落眼的区域。下面用真实改写对照，拆解怎样把平淡的职责流水账改成有说服力的成果句。"
        back={{ href: "/guides", label: "返回指南中心" }}
      />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <Byline updated={updated} method="写法与体检引擎的成果证据/弱动词规则一致" article={{ title: "工作经历怎么写：让每条都有分量", path: "/guides/work-experience" }} />

        <Tldr>
          工作经历按「公司 · 职位 · 时间 · 成果」四要素写，每条成果用强动词开头并量化结果；
          删掉「负责/参与」这类只说「你在场」的弱动词。倒序排列，最近一段写 3–4 条。
        </Tldr>

        <section className="space-y-4">
          <SectionTitle>标准结构：四要素一个不能少</SectionTitle>
          <Prose>
            <p>每段工作经历按这四个要素组织，ATS 和真人都能快速归区：</p>
          </Prose>
          <div className="rounded-xl border border-border bg-card p-5 font-mono text-sm">
            <p className="text-foreground">公司名 · 职位 <span className="float-right text-muted-foreground">2022.03 – 至今</span></p>
            <p className="mt-2 text-muted-foreground">· 用「动作 + 量化结果」写 2–4 条成果</p>
            <p className="text-muted-foreground">· 每条一行，动词开头</p>
          </div>
          <ul className="space-y-1.5 text-sm text-muted-foreground">
            <li>· 时间统一「YYYY.MM」，起止都写全年份，仍在读或在岗写「至今」</li>
            <li>· 最近的一段写 3–4 条，早期经历 1–2 条即可</li>
            <li>· 倒序排列：最近的放最前面</li>
          </ul>
        </section>

        <section className="space-y-4">
          <SectionTitle>用强动词开头，删掉「负责 / 参与」</SectionTitle>
          <Prose>
            <p>
              「负责、参与、完成、协助、配合、跟进」是最常见的弱动词——它们只说明
              「你在场」，不说明「你做成了什么」。换成能体现你主动性与结果的强动词：
            </p>
          </Prose>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-red-400">
                <XCircle className="size-4" /> 弱动词（避免）
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                负责 · 参与 · 完成 · 协助 · 配合 · 跟进 · 处理 · 执行
              </p>
            </div>
            <div className="rounded-xl border border-success/30 bg-success/5 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-success">
                <CheckCircle2 className="size-4" /> 强动词（推荐）
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                主导 · 设计 · 搭建 · 重构 · 优化 · 推动 · 落地 · 从 0 到 1
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <SectionTitle>前后改写对照（看完就会）</SectionTitle>
          <div className="space-y-4">
            {REWRITES.map((r) => (
              <div key={r.bad} className="rounded-xl border border-border bg-card p-5">
                <p className="flex items-start gap-2 text-sm text-muted-foreground">
                  <XCircle className="mt-0.5 size-4 shrink-0 text-red-400" />
                  <span><s className="decoration-red-400/60">{r.bad}</s></span>
                </p>
                <p className="mt-2 flex items-start gap-2 text-sm font-medium text-foreground">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                  {r.good}
                </p>
                <p className="mt-2.5 border-t border-border pt-2.5 text-xs text-muted-foreground">
                  💡 {r.why}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3 rounded-xl border border-border bg-muted/40 p-5">
          <SubTitle>没有漂亮数字怎么办？</SubTitle>
          <p className="text-sm text-muted-foreground">
            量化不一定都是「提升 XX%」。规模（服务 200+ 客户）、频次（年交付 12 版）、
            对比（响应 480ms → 120ms）、排名（组内前 10%）、从 0 到 1（独立搭建）都是量化。
            详见{" "}
            <Link href="/guides/quantify-achievements" className="text-primary hover:underline">
              如何量化工作成果
            </Link>
            。
          </p>
        </section>

        <ContentCta
          title="边写边体检，弱动词实时提醒"
          desc="Easy Resume 的体检引擎会揪出「负责/参与」式弱表达，并指到具体段落。"
        />

        <RelatedLinks
          links={[
            { href: "/guides/quantify-achievements", label: "如何量化你的工作成果" },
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
