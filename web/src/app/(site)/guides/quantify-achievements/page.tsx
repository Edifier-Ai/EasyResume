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
  title: "简历没有数据怎么写？6 种工作成果量化写法",
  description:
    "简历没有业务增长数据怎么写？本文拆解 6 种量化口径（增长比例、工作规模、前后对比、交付频次、排名占比、零基础搭建），并提供应届生校园经历、运营、产品、职能与研发分岗位句式。",
  path: "/guides/quantify-achievements",
  ogDescription: "简历没有漂亮增长百分比？6 种量化口径与应届生、运营、产品、职能、研发分岗位句式。",
  keywords: ["简历没有数据怎么写", "简历成果量化", "工作成果怎么量化", "应届生简历数据", "简历写法"],
  type: "article",
});

const ANGLES = [
  {
    icon: TrendingUp,
    t: "增长与降本比例",
    d: "转化率提升 18%、获客成本降低 58%、差错率下降 34%",
    e: "直接业务指标变化，优先给出百分比或增减幅度。",
  },
  {
    icon: Users2,
    t: "服务规模与体量",
    d: "对接 60+ 企业客户、吸引 1200+ 学生报名、管理 3000+ 条台账",
    e: "没有增长率时，用经手盘子大小说明工作承载力。",
  },
  {
    icon: Hash,
    t: "前后耗时与效率对比",
    d: "工单响应由 4 小时缩短至 45 分钟、加载耗时由 3.2s 降至 1.1s",
    e: "给出改造前与改造后的对照数字，改进幅度一目了然。",
  },
  {
    icon: Repeat2,
    t: "交付频次与稳定性",
    d: "全年完成 40+ 次专题上线、周均产出 3 篇深度稿、连续 4 个季度按期交付",
    e: "适合日常执行、内容生产与保障支持类岗位。",
  },
  {
    icon: Trophy,
    t: "排名与贡献占比",
    d: "专业成绩前 10%、成交额占部门 27%、需求评审一次通过率 83%",
    e: "用团队或同届中的相对位置体现完成质量。",
  },
  {
    icon: Sparkles,
    t: "零基础搭建与经验留存",
    d: "独立编写首套新人培训手册、零预算冷启动 800 人校园社群",
    e: "空白业务起步或输出被团队长期沿用的模板，本身就是扎实产出。",
  },
];

const BY_ROLE = [
  {
    role: "应届生 / 校园经历",
    tips: [
      "学业与竞赛：GPA 具体分值、专业排名百分比（前 10%）、奖学金获奖比例、竞赛参赛队伍总数与获奖等级",
      "课程与毕设：问卷有效回收份数、深度访谈人数、分析样本条数、实验或原型覆盖的核心场景数量",
      "社团与实习：活动报名人数与实际到场率、公众号推文阅读与转发量、独立跟进的嘉宾或客户数量",
    ],
  },
  {
    role: "运营 / 市场",
    tips: [
      "获客增长：单场活动新增注册人数、单用户获客成本降幅、渠道投放投入产出比（ROI）",
      "留存活跃：次日 / 7 日 / 30 日留存率变化、社群周均互动率、会员复购率",
      "内容与流程：周均合格稿件产出量、单篇自然阅读量峰值、标准化操作清单推广覆盖人数",
    ],
  },
  {
    role: "产品经理",
    tips: [
      "业务指标：核心漏斗转化率、优惠券核销率、B 端客户年度续约率、交易额变化",
      "推进效率：用户访谈样本量、AB 实验迭代轮次、需求评审一次通过率、版本按期上线率",
      "覆盖范围：功能服务活跃客户数、内部协同研发与设计团队人数",
    ],
  },
  {
    role: "职能 / 行政 / 人事 / 财务",
    tips: [
      "经办规模：年度招聘到岗人数、组织培训场次与参训人次、审核合同份数与预算金额",
      "流程提效：报销或入职办理周期缩短天数、账目核对差错率下降幅度",
      "服务反馈：内部员工满意度评分、审计或合规检查一次通过率",
    ],
  },
  {
    role: "技术 / 研发",
    tips: [
      "性能容量：首屏加载耗时、接口响应耗时前后对比、峰值吞吐量（QPS）",
      "工程效率：构建发布耗时缩短分钟数、通用组件被多少个业务项目接入、自动化用例覆盖条数",
      "线上质量：版本上线缺陷率降幅、历史故障排查与恢复时长",
    ],
  },
];

export default function QuantifyGuidePage() {
  const updated = getStaticRouteLastModified("/guides/quantify-achievements");
  return (
    <div>
      <ContentHero
        badge="写作指南"
        title="简历没有数据怎么写？6 种工作成果量化写法"
        back={{ href: "/guides", label: "返回指南中心" }}
      />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <Byline
          updated={updated}
          method="量化口径与本地七维体检的成果数据维度对应"
          article={{
            title: "简历没有数据怎么写？6 种工作成果量化写法",
            path: "/guides/quantify-achievements",
          }}
        />

        <Tldr>
          简历量化有 6 种常用口径：增长比例、服务规模、前后耗时对比、交付频次、排名占比、零基础搭建。没有公司核心营收数据权限时，直接统计你经手的问卷份数、客户数、稿件篇数、响应时长变化或专业排名；所有数字必须真实且能说明算法，严禁编造。
        </Tldr>

        <section className="space-y-4">
          <SectionTitle>数字在简历筛选中的作用</SectionTitle>
          <Prose>
            <p>
              招聘方快速浏览简历时，视线会优先停留在阿拉伯数字与具体名词上。只写「负责新用户活动运营」，读者无从判断活动是几十人还是上万人；写成「策划老带新活动，新增注册 4.2 万人，次日留存率由 28% 提升至 41%」，业务体量与执行效果一眼就能看清。
            </p>
          </Prose>
        </section>

        <section className="space-y-4">
          <SectionTitle>六种通用量化口径</SectionTitle>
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
          <SectionTitle>分人群与岗位量化参考指标</SectionTitle>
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
          <SubTitle>接触不到公司大盘数据怎么办？</SubTitle>
          <p className="text-sm text-muted-foreground">
            实习生或中后台岗位往往看不到最终营收转化。遇到这种情况，只需盘点你本人工作台账里的客观数量：处理了多少份工单、访谈了多少位用户、把哪项重复流程从几小时压缩到几十分钟、整理出多少份团队仍在沿用的模板。有把握的区间可写「约 50+ 份」，拿不准且无据可查的数字一律不写，改把操作步骤和交付实物交代清楚。
          </p>
        </section>

        <ContentCta title="在线自检简历，自动标出缺少数据的经历" />

        <RelatedLinks
          links={[
            { href: "/guides/work-experience", label: "简历工作经历怎么写" },
            { href: "/guides/project-experience", label: "简历项目经历怎么写" },
            { href: "/guides/fresh-graduate-resume", label: "应届生没实习简历怎么写" },
            { href: "/resume-examples", label: "各岗位完整简历范文参考" },
          ]}
        />
      </div>
    </div>
  );
}
