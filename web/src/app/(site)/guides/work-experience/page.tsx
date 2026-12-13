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
  title: "简历工作经历怎么写：告别流水账（附改写对比）",
  description:
    "简历工作经历怎么写？本文给出四要素排布标准（公司、职位、起止年月、量化产出）、具体动作词替换表，以及 4 组「负责/参与」流水账的前后改写对比。",
  path: "/guides/work-experience",
  ogDescription: "简历工作经历四要素、具体动作词选择与 4 组流水账前后改写对比。",
  keywords: ["简历工作经历怎么写", "工作经历怎么写", "简历流水账改写", "简历动作词", "工作成果量化"],
  type: "article",
});

const REWRITES = [
  {
    bad: "负责公司官网的日常维护与内容更新。",
    good: "独立维护公司官网与活动专题页，全年完成 40+ 次内容更新与 3 次栏目改版，首页打开耗时缩短 35%。",
    why: "把模糊的「负责日常维护」拆成独立承担范围、全年更新频次（40+ 次）与页面提速结果（35%）。",
  },
  {
    bad: "参与了新用户增长活动，整体效果不错。",
    good: "策划并执行老带新裂变活动，测试 3 版海报与邀请福利文案，半年内带来新注册用户 4.2 万人。",
    why: "删掉空洞的「参与了」「效果不错」，直接交代执行动作（测试 3 版方案）与拉新数字。",
  },
  {
    bad: "协助团队完成了客户跟进与售后处理工作。",
    good: "跟进 60+ 企业客户续费与日常答疑，整理高频问题自助排查手册，工单平均响应时长由 4 小时缩短至 45 分钟。",
    why: "行政、客服与销售支持同样好量化：写明跟进客户数量、整理出的文档与响应时效前后变化。",
  },
  {
    bad: "平时也会做一些经营数据分析和周报整理。",
    good: "搭建每周经营复盘数据表，提取 12 项渠道转化指标，定位两处高流失环节并推动调整，注册转化率提升 9%。",
    why: "去掉口语化的「平时也会做一些」，写清产出了什么表格、发现了什么问题、带动了多少指标变化。",
  },
];

export default function WorkExperienceGuidePage() {
  const updated = getStaticRouteLastModified("/guides/work-experience");
  return (
    <div>
      <ContentHero
        badge="写作指南"
        title="简历工作经历怎么写：告别职责流水账"
        back={{ href: "/guides", label: "返回指南中心" }}
      />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <Byline
          updated={updated}
          method="检测标准与本地七维体检的成果数据规则一致"
          article={{
            title: "简历工作经历怎么写：告别职责流水账",
            path: "/guides/work-experience",
          }}
        />

        <Tldr>
          工作经历按「公司名 · 职位 · 起止年月（YYYY.MM）· 成果要点」倒序排列，最近一段工作写 3–4 条、早期工作写 1–2 条。每条要点用具体动作词起句并补上结果数据或服务规模，删掉「负责、参与、协助」等模糊开头词，方便简历自动筛选系统（ATS）归档与 HR 快速扫读。
        </Tldr>

        <section className="space-y-4">
          <SectionTitle>每段经历固定四项要素</SectionTitle>
          <Prose>
            <p>按固定位置摆放公司、职位、时间与要点，网申解析器与招聘方都能一眼定位：</p>
          </Prose>
          <div className="rounded-xl border border-border bg-card p-5 font-mono text-sm">
            <p className="text-foreground">
              公司名称 · 职位名称{" "}
              <span className="float-right text-muted-foreground">2023.03 – 至今</span>
            </p>
            <p className="mt-2 text-muted-foreground">· 具体动作 + 处理对象/方法 + 可核对的结果数据（第 1 条放最亮眼产出）</p>
            <p className="text-muted-foreground">· 每条控制在 1–2 行，避免写成大段散文</p>
          </div>
          <ul className="space-y-1.5 text-sm text-muted-foreground">
            <li>· 起止日期统一写四位年份「YYYY.MM」，在职状态写「至今」</li>
            <li>· 按时间由近到远倒序排列，最近一份工作的篇幅占大头</li>
            <li>· 同一家公司内有晋升时，可分行列出不同阶段的职位与核心产出</li>
          </ul>
        </section>

        <section className="space-y-4">
          <SectionTitle>换掉模糊开头词，直接写你做了什么动作</SectionTitle>
          <Prose>
            <p>
              「负责、参与、协助、配合、跟进」只交代了岗位分工归属，看不出你具体动了哪块业务、解决了什么难题。动笔时把句首换成具体动作词：
            </p>
          </Prose>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-red-400">
                <XCircle className="size-4" /> 模糊开头词（少用）
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                负责 · 参与 · 完成 · 协助 · 配合 · 跟进 · 处理 · 支持日常工作
              </p>
            </div>
            <div className="rounded-xl border border-success/30 bg-success/5 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-success">
                <CheckCircle2 className="size-4" /> 具体动作词（推荐）
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                主导 · 策划 · 搭建 · 改版 · 拆解 · 统筹 · 独立维护 · 排查并修复
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <SectionTitle>四组流水账前后改写对比</SectionTitle>
          <div className="space-y-4">
            {REWRITES.map((r) => (
              <div key={r.bad} className="rounded-xl border border-border bg-card p-5">
                <p className="flex items-start gap-2 text-sm text-muted-foreground">
                  <XCircle className="mt-0.5 size-4 shrink-0 text-red-400" />
                  <span>
                    <s className="decoration-red-400/60">{r.bad}</s>
                  </span>
                </p>
                <p className="mt-2 flex items-start gap-2 text-sm font-medium text-foreground">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                  {r.good}
                </p>
                <p className="mt-2.5 border-t border-border pt-2.5 text-xs text-muted-foreground">
                  改写思路：{r.why}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3 rounded-xl border border-border bg-muted/40 p-5">
          <SubTitle>日常工作没有增长百分比怎么办？</SubTitle>
          <p className="text-sm text-muted-foreground">
            除了增长百分比，服务规模（跟进 60+ 客户）、交付频次（全年更新 40+ 次）、前后耗时对比（响应由 4 小时缩至 45 分钟）、差错率下降或整理出标准化手册，都是扎实的结果数据。更多岗位句式见{" "}
            <Link href="/guides/quantify-achievements" className="text-primary hover:underline">
              6 种工作成果量化写法
            </Link>
            。
          </p>
        </section>

        <ContentCta title="在线写工作经历，模糊开头词实时提醒" />

        <RelatedLinks
          links={[
            { href: "/guides/quantify-achievements", label: "简历没有数据怎么写：6 种量化写法" },
            { href: "/guides/project-experience", label: "简历项目经历怎么写" },
            { href: "/guides", label: "查看全部 7 篇写作指南" },
            { href: "/resume-examples", label: "各岗位完整简历范文参考" },
          ]}
        />
      </div>
    </div>
  );
}
