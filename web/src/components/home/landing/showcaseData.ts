import { DEFAULT_LAYOUT, defaultFieldOrder, emptyBasics } from "@/lib/schema";
import type { Resume, TemplateId } from "@/lib/types";

export interface HrPreviewVerdict {
  agentId:
    | "universe-factory"
    | "penguin-factory"
    | "orange-factory"
    | "foreign-capital"
    | "system-factory";
  passed: boolean;
  score: number;
  keywords: [string, string, string];
  comment: string;
  followUpQuestion: string;
}

export interface RewriteComparison {
  before: string;
  after: string;
  gainLabel: string;
}

export interface ShowcaseCase {
  id: "frontend" | "pm" | "grad" | "ops";
  tabLabel: string;
  roleBadge: string;
  candidateName: string;
  headline: string;
  defaultTemplate: TemplateId;
  defaultAccent: string;
  exampleSlug: string;
  resume: Resume;
  screeningPreview: HrPreviewVerdict[];
  rewriteCompare: RewriteComparison;
}

export interface ShowcaseTemplateOption {
  id: TemplateId;
  label: string;
  shortTag: string;
}

export const SHOWCASE_TEMPLATES: readonly ShowcaseTemplateOption[] = [
  { id: "header-dark", label: "深色页眉", shortTag: "沉稳单栏" },
  { id: "classic", label: "经典单栏", shortTag: "网申首选" },
  { id: "modern", label: "现代双栏", shortTag: "直投高颜" },
  { id: "timeline", label: "时间线", shortTag: "晋升脉络" },
  { id: "minimal", label: "极简黑白", shortTag: "外企学术" },
] as const;

export const SHOWCASE_ACCENTS: readonly { hex: string; name: string }[] = [
  { hex: "#1d4ed8", name: "深海蓝" },
  { hex: "#0f766e", name: "石墨青" },
  { hex: "#334155", name: "岩板灰" },
  { hex: "#4338ca", name: "靛青蓝" },
  { hex: "#9f1239", name: "酒红棕" },
] as const;

const STUDIO_LAYOUT = {
  ...DEFAULT_LAYOUT,
  fontSize: 12.5,
  lineHeight: 1.54,
  pageMargin: 36,
  headerSize: 15.5,
  subheaderSize: 13,
  sectionSpacing: 22,
  paragraphSpacing: 10,
  autoOnePage: true,
};

const FIXED_ISO = "2026-11-10T09:00:00.000Z";

function createStudioFieldOrder(includeSummary = true) {
  return defaultFieldOrder().map((f) => {
    if (f.key === "birthDate") return { ...f, visible: false };
    if (f.key === "summary") return { ...f, visible: includeSummary };
    return f;
  });
}

function buildFrontendResume(): Resume {
  return {
    id: "showcase-frontend",
    basics: {
      ...emptyBasics(),
      name: "林致远",
      label: "高级前端工程师 · 6 年交易与架构经验",
      email: "zhiyuan.lin@example.com",
      phone: "138-2048-9106",
      location: "上海 · 可一周内到岗",
      status: "在职看机会",
      url: "github.com/lin-zhiyuan",
      summary:
        "6 年中大型交易与数据平台前端研发经验，长期专注首屏性能优化、跨团队组件库建设与构建提效；累计支撑日活 800 万+ 业务稳定迭代，具备完整的监控与自动化测试体系建设经验。",
      fieldOrder: createStudioFieldOrder(true),
      customFields: [],
    },
    sections: [
      {
        id: "fe-work",
        type: "work",
        title: "工作经历",
        visible: true,
        items: [
          {
            id: "fe-w1",
            heading: "星河智付科技",
            subheading: "高级前端工程师 · 商业化交易部",
            dates: { start: "2022-03", end: "" },
            text: "<ul><li><p>主导核心结算与订单确认页架构重构，采用路由级拆包与边缘预请求策略，首屏加载耗时由 3.2s 降至 1.05s，支付转化率由 14.2% 提升至 16.8%</p></li><li><p>搭建跨 6 条业务线共用的 React / TypeScript 设计组件库，封装 48 个高复用表单与表格组件，单测覆盖率 92%，新需求前端交付工时由 5 天缩短至 2.2 天</p></li><li><p>改造 Monorepo 构建缓存与灰度发布流水线，单次全量构建耗时由 14 分钟压缩至 3.8 分钟，线上回滚耗时控制在 90 秒内，全年主链路可用性 99.98%</p></li></ul>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
          {
            id: "fe-w2",
            heading: "云帆数科",
            subheading: "前端工程师 · B 端协同平台",
            dates: { start: "2019-07", end: "2022-02" },
            text: "<ul><li><p>从 0 到 1 搭建企业级经营分析后台与权限管理体系，稳定服务 260+ 中大型付费企业客户，客户续费率达 89%</p></li><li><p>针对万行级财务明细报表设计双轴虚拟滚动与 Web Worker 异步聚合方案，滚动帧率由 14fps 提升至 58fps，内存峰值由 680MB 降至 260MB</p></li><li><p>制定前端异常监控与 SourceMap 自动归因方案，线上白屏故障平均定位时长由 40 分钟缩短至 6 分钟</p></li></ul>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
        ],
      },
      {
        id: "fe-proj",
        type: "project",
        title: "项目经历",
        visible: true,
        items: [
          {
            id: "fe-p1",
            heading: "CanvasGrid 高性能可视化表格引擎",
            subheading: "发起人与核心维护者（开源项目）",
            dates: { start: "2021-04", end: "" },
            link: "github.com/lin-zhiyuan/canvas-grid",
            text: "<ul><li><p>基于 Canvas 2D 离屏缓冲与增量重绘机制实现 10 万行多表头流畅渲染，核心包 gzip 体积 38KB，无外部运行时依赖</p></li><li><p>GitHub 累计获得 2.8k Stars，npm 周均下载量 5.4k+，已被 36 家企业数据中台项目生产接入</p></li></ul>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
          {
            id: "fe-p2",
            heading: "支付收银台多端微前端隔离改造",
            subheading: "前端架构负责人",
            dates: { start: "2023-05", end: "2024-02" },
            text: "<ul><li><p>拆分 4 个高耦合子应用并统一 SDK 沙箱与样式隔离规范，各团队实现独立发版，大促期间零跨业务冲突故障</p></li><li><p>建立接口降级与本地静态容灾兜底策略，在第三方网关波动演练中将结算页可用率保持在 99.95%</p></li></ul>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
        ],
      },
      {
        id: "fe-edu",
        type: "education",
        title: "教育经历",
        visible: true,
        items: [
          {
            id: "fe-e1",
            heading: "华东理工大学",
            major: "计算机科学与技术",
            degree: "本科",
            gpa: "3.7 / 4.0（专业前 12%）",
            dates: { start: "2015-09", end: "2019-06" },
            text: "<p>连续两年获校级一等奖学金；全国大学生软件设计大赛华东赛区一等奖。</p>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
        ],
      },
      {
        id: "fe-skill",
        type: "skill",
        title: "专业技能",
        visible: true,
        items: [
          {
            id: "fe-s1",
            text: "<p><strong>核心语言与框架</strong>：TypeScript、React 19、Next.js、Node.js、HTML5 / CSS3、Canvas / WebGL</p><p><strong>性能与工程化</strong>：Webpack / Vite / Turbopack、Monorepo（pnpm / Turborepo）、前端可观测性、Web Vitals 调优</p><p><strong>质量与协作</strong>：Playwright / Vitest 自动化测试、设计系统规范治理、跨团队架构评审与技术分享</p>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
        ],
      },
    ],
    meta: {
      title: "林致远 · 高级前端工程师",
      templateId: "header-dark",
      theme: { accentColor: "#1d4ed8", darkMode: false },
      layout: STUDIO_LAYOUT,
      createdAt: FIXED_ISO,
      updatedAt: FIXED_ISO,
      version: 1,
      isSample: true,
    },
  };
}

function buildPmResume(): Resume {
  return {
    id: "showcase-pm",
    basics: {
      ...emptyBasics(),
      name: "陈思瑶",
      label: "高级产品经理 · B 端增长与商业化（5 年）",
      email: "siyao.chen@example.com",
      phone: "139-5108-7742",
      location: "北京 · 在职看机会",
      status: "可两周内到岗",
      url: "pm-notes.example.com/siyao",
      summary:
        "5 年 B 端 SaaS 与电商商家产品经验，主导过 CRM 商业化增购与商家成长激励两条核心产品线；擅长以漏斗诊断、AB 实验与客户访谈驱动增长，连续 3 年年度续费率保持 90% 以上。",
      fieldOrder: createStudioFieldOrder(true),
      customFields: [],
    },
    sections: [
      {
        id: "pm-work",
        type: "work",
        title: "工作经历",
        visible: true,
        items: [
          {
            id: "pm-w1",
            heading: "明远智云科技",
            subheading: "高级产品经理 · 商业化与增长组",
            dates: { start: "2021-06", end: "" },
            text: "<ul><li><p>规划并上线客户分层评分与自动跟进提醒引擎，销售线索转化率由 11.4% 提升至 16.2%，带动年度新增 ARR 增长 1,450 万元</p></li><li><p>重建 B 端续费预警指标看板并制定标准化评审模板，研发评审一次通过率由 56% 提升至 85%，跨部门返工率由 28% 降至 16%</p></li><li><p>协同 14 人研发、设计与数据团队，连续 4 个季度按期交付 5 个核心版本，关键版本按时交付率 100%</p></li></ul>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
          {
            id: "pm-w2",
            heading: "轻舟商业平台",
            subheading: "产品经理 · 商家营销工具部",
            dates: { start: "2019-07", end: "2021-05" },
            text: "<ul><li><p>迭代商家后台优惠券配置与定向发券链路，经过 12 轮 AB 实验简化领券步骤，核销率由 31% 提升至 47%</p></li><li><p>组织 210+ 活跃商家深度访谈并建立 ICE 需求优先级评分模型，低频定制排期占比由 42% 降至 14%</p></li><li><p>设计大促前一键体检工具，助力 1.8 万家中小商家缩短活动配置时长由 45 分钟降至 12 分钟</p></li></ul>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
        ],
      },
      {
        id: "pm-proj",
        type: "project",
        title: "项目经历",
        visible: true,
        items: [
          {
            id: "pm-p1",
            heading: "商家成长等级与权益激励体系改版",
            subheading: "项目总负责人",
            dates: { start: "2022-08", end: "2023-06" },
            text: "<ul><li><p>重构积分门槛与流量阶梯激励规则，中腰部商家月活跃率由 44% 提升至 61%，高潜客户付费升级占比提高 11 个百分点</p></li><li><p>联合运营、算法与设计在 6 周内完成首批 800 家试点商家灰度验证并全量发布</p></li></ul>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
          {
            id: "pm-p2",
            heading: "自助式经营数据看板 2.0",
            subheading: "核心产品设计",
            dates: { start: "2020-09", end: "2021-03" },
            text: "<ul><li><p>将 18 张静态报表整合为 4 类可钻取经营视图，企业管理层周均打开频次由 1.3 次增至 4.6 次</p></li><li><p>增设异常波动自动预警推送，客户续约前 60 天风险识别命中率达 82%</p></li></ul>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
        ],
      },
      {
        id: "pm-edu",
        type: "education",
        title: "教育经历",
        visible: true,
        items: [
          {
            id: "pm-e1",
            heading: "华东师范大学",
            major: "信息管理与信息系统",
            degree: "本科",
            gpa: "3.65 / 4.0",
            dates: { start: "2015-09", end: "2019-06" },
            text: "<p>辅修应用统计学；校级标兵毕业生（Top 8%）。</p>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
        ],
      },
      {
        id: "pm-skill",
        type: "skill",
        title: "专业技能",
        visible: true,
        items: [
          {
            id: "pm-s1",
            text: "<p><strong>产品与增长</strong>：商业化定价、B 端权限与工作流设计、漏斗归因、AB 实验设计、竞品分析</p><p><strong>数据与工具</strong>：SQL 独立取数、Figma 原型设计、神策 / Amplitude 埋点体系、Jira / Linear 敏捷研发管理</p>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
        ],
      },
    ],
    meta: {
      title: "陈思瑶 · 高级产品经理",
      templateId: "timeline",
      theme: { accentColor: "#0f766e", darkMode: false },
      layout: STUDIO_LAYOUT,
      createdAt: FIXED_ISO,
      updatedAt: FIXED_ISO,
      version: 1,
      isSample: true,
    },
  };
}

function buildGradResume(): Resume {
  return {
    id: "showcase-grad",
    basics: {
      ...emptyBasics(),
      name: "周明轩",
      label: "后端开发工程师 · 2026 届计算机硕士",
      email: "mingxuan.zhou@example.com",
      phone: "136-8841-3029",
      location: "杭州 · 2026 届应届生",
      status: "随时可入职实习 / 秋招",
      url: "github.com/zhou-mx",
      summary:
        "软件工程应届硕士（专业前 5%），具备 2 段高并发服务端研发实习经历与独立压测验证的分布式交易项目；熟悉 Go、Java、MySQL 与 Redis 性能调优，代码规范且具备完整线上排障经验。",
      fieldOrder: createStudioFieldOrder(true),
      customFields: [],
    },
    sections: [
      {
        id: "gd-edu",
        type: "education",
        title: "教育经历",
        visible: true,
        items: [
          {
            id: "gd-e1",
            heading: "浙江大学",
            major: "软件工程",
            degree: "硕士",
            gpa: "3.86 / 4.0（专业前 5%）",
            dates: { start: "2023-09", end: "2026-06" },
            text: "<ul><li><p>核心课程：分布式系统（96）、高级操作系统（94）、数据库内核原理（93）、计算机网络（95）</p></li><li><p>荣誉成果：研究生国家奖学金（2024）、CCF 分布式存储评测赛全国二等奖</p></li></ul>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
          {
            id: "gd-e2",
            heading: "浙江工业大学",
            major: "计算机科学与技术",
            degree: "本科",
            gpa: "3.81 / 4.0（专业第 3）",
            dates: { start: "2019-09", end: "2023-06" },
            text: "<p>连续三年获一等奖学金，推免保研；ACM-ICPC 区域赛银奖。</p>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
        ],
      },
      {
        id: "gd-work",
        type: "work",
        title: "实习经历",
        visible: true,
        items: [
          {
            id: "gd-w1",
            heading: "极光引擎科技（实习）",
            subheading: "后端开发实习生 · 交易与账务组",
            dates: { start: "2025-05", end: "2025-10" },
            text: "<ul><li><p>优化优惠券核销查询 SQL 索引与 Redis 二级缓存策略，核心接口 P99 延迟由 185ms 降至 34ms，支撑单日 420 万次请求</p></li><li><p>实现基于消息队列的异步对账补偿任务，将每日账单核对时长由 38 分钟压缩至 7 分钟，异常单自动恢复率达 99.6%</p></li><li><p>补齐 16 个核心交易模块单元测试与压测脚本，将组内代码覆盖率由 61% 提升至 86%</p></li></ul>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
          {
            id: "gd-w2",
            heading: "青禾云计算（实习）",
            subheading: "服务端研发实习生 · 监控平台组",
            dates: { start: "2024-07", end: "2024-11" },
            text: "<ul><li><p>使用 Go 重写日志聚合采集 Worker，单节点吞吐由 1.8 万条/秒提升至 5.2 万条/秒，CPU 占用由 78% 降至 48%</p></li><li><p>接入 Prometheus 指标告警规则，帮助运维团队将采集节点异常发现时长由 15 分钟缩短至 40 秒</p></li></ul>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
        ],
      },
      {
        id: "gd-proj",
        type: "project",
        title: "项目经历",
        visible: true,
        items: [
          {
            id: "gd-p1",
            heading: "高并发秒杀与分布式库存扣减服务",
            subheading: "独立设计与开发",
            dates: { start: "2024-12", end: "2025-04" },
            link: "github.com/zhou-mx/flash-stock",
            text: "<ul><li><p>基于 Go、Redis Lua 原子脚本与 Kafka 削峰填谷构建订单库存系统，8 核单机压测稳定吞吐 3,600 QPS，零超卖记录</p></li><li><p>引入分段令牌桶限流与幂等表设计，在 5 倍突发流量注入测试下接口可用性保持 99.95%</p></li></ul>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
        ],
      },
      {
        id: "gd-skill",
        type: "skill",
        title: "专业技能",
        visible: true,
        items: [
          {
            id: "gd-s1",
            text: "<p><strong>语言与存储</strong>：Go、Java、C++、MySQL（InnoDB 索引与事务调优）、Redis、Kafka、Elasticsearch</p><p><strong>工程与外语</strong>：Docker、Kubernetes、Linux 性能排查（pprof / perf）、Prometheus、英语六级 612（可流畅阅读英文文档）</p>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
        ],
      },
    ],
    meta: {
      title: "周明轩 · 2026 届后端开发工程师",
      templateId: "classic",
      theme: { accentColor: "#4338ca", darkMode: false },
      layout: STUDIO_LAYOUT,
      createdAt: FIXED_ISO,
      updatedAt: FIXED_ISO,
      version: 1,
      isSample: true,
    },
  };
}

function buildOpsResume(): Resume {
  return {
    id: "showcase-ops",
    basics: {
      ...emptyBasics(),
      name: "许嘉宁",
      label: "高级增长运营 · 拉新裂变与留存转化（4 年）",
      email: "jianing.xu@example.com",
      phone: "137-6092-4418",
      location: "深圳 · 在职看机会",
      status: "可两周内到岗",
      url: "growth-log.example.com/jianing",
      summary:
        "4 年百万级用户产品增长与私域运营经验，擅长裂变拉新、新客留存漏斗拆解与创作者分层激励；单场活动新增注册 4.2 万人，推动年度内容带动交易额占比提升至 27%。",
      fieldOrder: createStudioFieldOrder(true),
      customFields: [],
    },
    sections: [
      {
        id: "ops-work",
        type: "work",
        title: "工作经历",
        visible: true,
        items: [
          {
            id: "ops-w1",
            heading: "知微内容社区",
            subheading: "高级用户增长运营 · 增长与留存部",
            dates: { start: "2022-02", end: "" },
            text: "<ul><li><p>策划老带新阶梯裂变活动，单场新增注册 4.2 万人，单客获取成本由 26 元降至 10.8 元（较付费投放降低 58%）</p></li><li><p>改版新用户首周任务激励与分群触达策略，次日留存率由 28% 提升至 41%，7 日留存率由 15% 提升至 30%</p></li><li><p>编写高频选题素材库与多渠道分发执行清单，团队周均合格内容产出量由 18 篇提升至 54 篇</p></li></ul>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
          {
            id: "ops-w2",
            heading: "星辰零售科技",
            subheading: "用户运营 · 私域与会员组",
            dates: { start: "2020-07", end: "2022-01" },
            text: "<ul><li><p>运营 120 个高客单企微社群，设计周三会员日权益玩法，月度复购率由 19% 提升至 31%，贡献全站成交额占比 22%</p></li><li><p>搭建沉默用户 30 天召回自动化触达模板，累计召回活跃会员 1.9 万人，单次短信与弹窗 ROI 达 1:6.4</p></li><li><p>梳理大促 618 / 双 11 全链路排期与复盘模板，单场活动跨部门准备周期由 3 周缩短至 10 天</p></li></ul>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
        ],
      },
      {
        id: "ops-proj",
        type: "project",
        title: "项目经历",
        visible: true,
        items: [
          {
            id: "ops-p1",
            heading: "细分领域创作者招募与分级扶持计划",
            subheading: "项目统筹负责人",
            dates: { start: "2023-03", end: "2024-06" },
            text: "<ul><li><p>建立冷启动流量池与商业分成阶梯规则，半年内签约活跃创作者由 80 人增长至 350 人，月更率达 84%</p></li><li><p>针对头部 60 个重点账号开展每周选题诊断，入选账号半年平均涨粉 12 万，带动平台商品交易额占比达 27%</p></li></ul>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
          {
            id: "ops-p2",
            heading: "年度会员日与分层复购增长体系",
            subheading: "增长策略负责人",
            dates: { start: "2022-06", end: "2023-01" },
            text: "<ul><li><p>按客单与访问频次切分 5 类会员人群并配置差异化券包，季度客单价由 168 元提升至 214 元</p></li><li><p>建立实时活动归因看板，单月无效补贴费用由 19 万元压缩至 8.5 万元，活动毛利率提升 6 个百分点</p></li></ul>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
        ],
      },
      {
        id: "ops-edu",
        type: "education",
        title: "教育经历",
        visible: true,
        items: [
          {
            id: "ops-e1",
            heading: "中山大学",
            major: "市场营销",
            degree: "本科",
            gpa: "3.6 / 4.0",
            dates: { start: "2016-09", end: "2020-06" },
            text: "<p>全国大学生电子商务创新创业大赛省级一等奖；校级学生会新媒体中心负责人。</p>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
        ],
      },
      {
        id: "ops-skill",
        type: "skill",
        title: "专业技能",
        visible: true,
        items: [
          {
            id: "ops-s1",
            text: "<p><strong>增长与策略</strong>：裂变活动策划、用户分层生命周期运营、AARRR 漏斗分析、企微私域 SOP、创作者供给增长</p><p><strong>数据与工具</strong>：SQL 基础查询、Excel 数据透视与归因建模、神策用户行为分析、秀米 / 飞书多维表格自动化</p>",
            metrics: [],
            verified: true,
            source: "user",
            aiGenerated: false,
            visible: true,
          },
        ],
      },
    ],
    meta: {
      title: "许嘉宁 · 高级增长运营",
      templateId: "modern",
      theme: { accentColor: "#0f766e", darkMode: false },
      layout: STUDIO_LAYOUT,
      createdAt: FIXED_ISO,
      updatedAt: FIXED_ISO,
      version: 1,
      isSample: true,
    },
  };
}

export const SHOWCASE_CASES: readonly ShowcaseCase[] = [
  {
    id: "frontend",
    tabLabel: "资深前端",
    roleBadge: "社招 · 研发架构",
    candidateName: "林致远",
    headline: "6 年交易链路性能优化与跨团队组件库架构",
    defaultTemplate: "header-dark",
    defaultAccent: "#1d4ed8",
    exampleSlug: "frontend-engineer",
    resume: buildFrontendResume(),
    screeningPreview: [
      {
        agentId: "universe-factory",
        passed: true,
        score: 91,
        keywords: ["首屏 3.2s→1.05s", "转化 +2.6pp", "2.8k Stars"],
        comment: "每段经历都带基线前后对照，交易转化与构建提效数字硬核，可直接约一面。",
        followUpQuestion: "首屏从 3.2s 降到 1.05s 时，如何通过 AB 分流剥离活动干扰、验证 2.6pp 支付转化增量？",
      },
      {
        agentId: "penguin-factory",
        passed: true,
        score: 86,
        keywords: ["跨 6 业务线", "48 组件复用", "交付缩短 56%"],
        comment: "跨团队组件库与发版隔离体现良好协作半径，面试会重点聊设计规范如何推动各组接入。",
        followUpQuestion: "6 条业务线同时提定制需求时，你是怎么制定组件库破例机制与版本升级节奏的？",
      },
      {
        agentId: "orange-factory",
        passed: true,
        score: 88,
        keywords: ["99.98% 可用性", "支付转化率", "260+ 客户"],
        comment: "技术改造直接绑定支付转化与客户续费，有业务视角，建议补充一次大促故障兜底复盘。",
        followUpQuestion: "第三方支付网关抖动时，静态容灾兜底方案如何保证订单状态不出现重复扣款？",
      },
      {
        agentId: "foreign-capital",
        passed: true,
        score: 89,
        keywords: ["Canvas 2D", "Web Worker", "Monorepo"],
        comment: "Architecture narrative is clear and deep; open-source adoption validates real engineering impact.",
        followUpQuestion: "Why did you choose Canvas 2D over virtualized DOM for CanvasGrid, and what trade-offs did accessibility face?",
      },
      {
        agentId: "system-factory",
        passed: true,
        score: 84,
        keywords: ["时间线连续", "6 年 2 段", "本科学历"],
        comment: "两段履历各满 2.5 年以上且无空窗，时间线与学历规范清晰，符合稳健筛选预期。",
        followUpQuestion: "前两段经历均在商业化与 B 端平台，下一阶段在团队稳定性与技术管理上有什么规划？",
      },
    ],
    rewriteCompare: {
      before: "负责公司订单页前端开发，完成了性能优化和组件封装，效果较好。",
      after: "重构结算页拆包与预请求策略，首屏由 3.2s 降至 1.05s，支付转化率升至 16.8%。",
      gainLabel: "成果证据 +34 分",
    },
  },
  {
    id: "pm",
    tabLabel: "产品经理",
    roleBadge: "社招 · B 端增长",
    candidateName: "陈思瑶",
    headline: "5 年 B 端商业化增购与 12 轮 AB 实验增长",
    defaultTemplate: "timeline",
    defaultAccent: "#0f766e",
    exampleSlug: "product-manager",
    resume: buildPmResume(),
    screeningPreview: [
      {
        agentId: "universe-factory",
        passed: true,
        score: 90,
        keywords: ["ARR +1450万", "转化 11.4%→16.2%", "12 轮 AB"],
        comment: "商业化营收与核销率基线清晰，数据归因扎实，属于高辨识度的增长型 PM 写法。",
        followUpQuestion: "12 轮优惠券 AB 实验里哪一轮改动对核销率拉动最大？有没有出现短期拉新但长期摊薄利润的负向指标？",
      },
      {
        agentId: "penguin-factory",
        passed: true,
        score: 88,
        keywords: ["协同 14 人", "评审通过 85%", "210+ 访谈"],
        comment: "需求取舍与跨团队协同写得具体，低频定制排期压降体现成熟的产品判断力。",
        followUpQuestion: "用 ICE 模型砍掉大客户提出的定制需求时，你是怎样说服销售团队与管理层达成共识的？",
      },
      {
        agentId: "orange-factory",
        passed: true,
        score: 92,
        keywords: ["续费率 90%+", "商家月活 61%", "ARR 增长"],
        comment: "把工具迭代与商家成长激励做成完整业务账，ownership 强，非常契合商业化岗位。",
        followUpQuestion: "新增 1,450 万 ARR 中，新签贡献与老客增购续费分别占比多少？你的产品抓到了哪个关键转化节点？",
      },
      {
        agentId: "foreign-capital",
        passed: false,
        score: 71,
        keywords: ["ICE 优先级", "SQL 取数", "需补跨区协作"],
        comment: "Strong execution metrics; if targeting global teams, highlight bilingual PRD or cross-region alignment.",
        followUpQuestion: "Walk me through a time when user research contradicted quantitative funnel metrics—how did you decide?",
      },
      {
        agentId: "system-factory",
        passed: true,
        score: 85,
        keywords: ["履历连贯", "5 年 2 段", "标兵毕业生"],
        comment: "工作衔接紧凑无断档，项目交付周期交代完整，投官网网申可一键切为经典单栏。",
        followUpQuestion: "两家公司业务均聚焦 B 端商家与企业软件，如切换行业如何复现你的客户分层方法？",
      },
    ],
    rewriteCompare: {
      before: "负责 CRM 客户管理和商家优惠券功能上线，多次推动版本迭代。",
      after: "上线客户分层跟进引擎，线索转化率由 11.4% 升至 16.2%，带动年度 ARR 增 1,450 万。",
      gainLabel: "成果证据 +38 分",
    },
  },
  {
    id: "grad",
    tabLabel: "应届校招",
    roleBadge: "2026 届 · 校招研发",
    candidateName: "周明轩",
    headline: "教育置顶 + 2 段高并发实习 + 3600 QPS 压测",
    defaultTemplate: "classic",
    defaultAccent: "#4338ca",
    exampleSlug: "fresh-graduate",
    resume: buildGradResume(),
    screeningPreview: [
      {
        agentId: "universe-factory",
        passed: true,
        score: 89,
        keywords: ["P99 185→34ms", "5.2万条/秒", "3600 QPS"],
        comment: "校招能把接口延迟、吞吐和压测边界写到这个精度非常加分，一眼看出工程实战能力。",
        followUpQuestion: "优惠券核销引入 Redis 二级缓存后，如何解决缓存击穿与数据库最终一致性问题？",
      },
      {
        agentId: "penguin-factory",
        passed: true,
        score: 84,
        keywords: ["覆盖率 61%→86%", "异步对账", "2 段实习"],
        comment: "实习中主动补齐团队单测覆盖率与对账补偿，体现责任心与代码工程意识。",
        followUpQuestion: "实习期只有 5 个月，为什么主动去补齐历史模块的单测？推进过程中遇到哪些阻力？",
      },
      {
        agentId: "orange-factory",
        passed: true,
        score: 85,
        keywords: ["日 420 万请求", "自动恢复 99.6%", "零超卖"],
        comment: "不只写实现了功能，还交代了线上流量规模与异常兜底，比同届学生简历成熟不少。",
        followUpQuestion: "异步对账剩下 0.4% 无法自动恢复的异常单主要是哪类场景？人工介入链路怎么设计？",
      },
      {
        agentId: "foreign-capital",
        passed: true,
        score: 87,
        keywords: ["GPA 3.86/4.0", "CET-6 612", "pprof / perf"],
        comment: "Solid CS fundamentals, strong benchmarking discipline, and verified English reading fluency.",
        followUpQuestion: "How did you profile the Go log worker with pprof to cut CPU usage from 78% down to 48%?",
      },
      {
        agentId: "system-factory",
        passed: true,
        score: 94,
        keywords: ["硕士前 5%", "国家奖学金", "ACM 银奖"],
        comment: "本硕时间线、GPA 排名、国家奖学金与英语六级成绩一应俱全，经典单栏网申极稳妥。",
        followUpQuestion: "本科推免保研且两段实习均在杭州，秋招求职城市和业务方向有哪些明确偏好？",
      },
    ],
    rewriteCompare: {
      before: "实习期间参与后端接口开发与日志模块维护，熟悉 Go、Redis 和 MySQL。",
      after: "优化核销 SQL 索引与 Redis 缓存，P99 延迟由 185ms 降至 34ms，日承载 420 万请求。",
      gainLabel: "成果证据 +41 分",
    },
  },
  {
    id: "ops",
    tabLabel: "增长运营",
    roleBadge: "社招 · 用户增长",
    candidateName: "许嘉宁",
    headline: "4.2 万单场裂变拉新与创作者 GMV 27% 贡献",
    defaultTemplate: "modern",
    defaultAccent: "#0f766e",
    exampleSlug: "operations",
    resume: buildOpsResume(),
    screeningPreview: [
      {
        agentId: "universe-factory",
        passed: true,
        score: 90,
        keywords: ["新增 4.2 万", "CAC 降 58%", "次留 28%→41%"],
        comment: "获客成本对比渠道投放有清晰锚点，留存与复购漏斗链路完整，数据感很强。",
        followUpQuestion: "老带新裂变新增的 4.2 万用户，30 日留存与付费率对比信息流投放渠道表现如何？",
      },
      {
        agentId: "penguin-factory",
        passed: true,
        score: 83,
        keywords: ["产出 3 倍", "120 社群", "复用模板"],
        comment: "除了个人活动战绩，还整理出选题库与复盘清单提升团队产能，适合带小团队。",
        followUpQuestion: "搭建高频选题素材库后，你是怎样让新人运营在两周内跑通并稳定产出合格稿件的？",
      },
      {
        agentId: "orange-factory",
        passed: true,
        score: 91,
        keywords: ["GMV 占比 27%", "ROI 1:6.4", "毛利 +6pp"],
        comment: "每一项运营动作都算清了投入产出账与成交贡献，拿结果的意识非常清晰。",
        followUpQuestion: "把单月无效补贴从 19 万压到 8.5 万时，如何识别羊毛党并避免误伤高价值复购客群？",
      },
      {
        agentId: "foreign-capital",
        passed: false,
        score: 73,
        keywords: ["AARRR 漏斗", "SQL 基础", "建议单栏网申"],
        comment: "Clear growth metrics; note that two-column layouts carry ATS parsing risk on enterprise portals.",
        followUpQuestion: "Which cohort retention metric best predicted long-term LTV across your 5 membership tiers?",
      },
      {
        agentId: "system-factory",
        passed: true,
        score: 82,
        keywords: ["4 年 2 段", "本科学历", "无空窗"],
        comment: "学历完整、两段履历过渡平滑；如需投递国企或大型机构建议一键切换经典单栏模板。",
        followUpQuestion: "从零售私域转向内容社区增长后，你认为两类业务最底层的运营指标差异是什么？",
      },
    ],
    rewriteCompare: {
      before: "策划拉新活动与社群日常运营，通过多种方式提高用户活跃度并获得好评。",
      after: "策划老带新阶梯裂变，单场新增注册 4.2 万人，单客成本较投放降 58% 至 10.8 元。",
      gainLabel: "表达可信度 +36 分",
    },
  },
] as const;

export function withTemplateAndAccent(
  base: Resume,
  templateId: TemplateId,
  accentColor: string
): Resume {
  return {
    ...base,
    basics: {
      ...base.basics,
      githubContributionsVisible: false,
    },
    meta: {
      ...base.meta,
      templateId,
      theme: {
        ...base.meta.theme,
        accentColor,
      },
    },
  };
}
