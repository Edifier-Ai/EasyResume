/**
 * 简历示例库（P1 /resume-examples/[role]）。
 * 每个角色一份完整、可直接参考的示例：自我评价、工作经历（量化表达）、项目。
 *
 * 这些是 GEO 的核心资产——不是「简历怎么写」的泛泛总结，而是项目自己
 * 产出的、可被搜索与 AI 引用的第一手范例。所有示例为虚构但写法规整，
 * 重点演示「量化 + 动作 + 结果」的表达方式（与 /guides/quantify-achievements 呼应）。
 */

import type { Resume, TemplateId } from "../types";
import { createContentItem, createResume, createSection } from "../schema";
import { extractDateRange } from "../llm/parseResume";
import { EXTRA_RESUME_EXAMPLES } from "./extraExamples";

export type ExampleCategoryId = "tech" | "product" | "growth" | "function" | "campus";

export const EXAMPLE_CATEGORIES: ReadonlyArray<{
  id: ExampleCategoryId;
  label: string;
  desc: string;
}> = [
  { id: "tech", label: "技术研发与数据", desc: "前端、后端、测试、算法、数据分析、运维、嵌入式与安全" },
  { id: "product", label: "产品与设计", desc: "通用产品、B 端 SaaS、AI 产品经理与 UI/UX 设计" },
  { id: "growth", label: "运营、市场与销售", desc: "用户/新媒体/电商运营、市场推广、大客户销售与项目管理" },
  { id: "function", label: "职能、金融与专业服务", desc: "人力招聘、财务会计、行政、银行金融、供应链与法务" },
  { id: "campus", label: "校招、实习与转行", desc: "应届生、暑期实习、考研转春招、跨行转岗与国企通用" },
];

export interface ExampleEducation {
  school: string;
  major: string;
  degree: string;
  period: string;
  gpa?: string;
  points?: string[];
}

export interface ExampleWork {
  company: string;
  role: string;
  period: string;
  points: string[];
}

export interface ExampleProject {
  name: string;
  role: string;
  points: string[];
}

export interface ResumeExample {
  slug: string;
  /** 岗位大类（列表页分组与相关范文聚簇推荐用） */
  category: ExampleCategoryId;
  /** 角色名（H1 用） */
  title: string;
  /** 一句话定位（列表卡片 / 描述） */
  tagline: string;
  /** 适用人群 */
  audience: string;
  /** 自我评价示例 */
  summary: string;
  /** 这份示例的写法要点（教学） */
  highlights: string[];
  /** 教育经历（应届生置顶展示，其余角色也可作为完整范例参考） */
  education?: ExampleEducation[];
  work: ExampleWork[];
  projects: ExampleProject[];
  /** 技能关键词 */
  skills: string[];
  /** GEO 直接答案（详情页速览块）：这份示例最该学的一点 */
  tldr: string;
}

const BASE_RESUME_EXAMPLES: ResumeExample[] = [
  {
    slug: "frontend-engineer",
    category: "tech",
    title: "前端工程师",
    tagline: "写明性能指标前后变化与组件复用范围的前端范文",
    audience: "1–5 年经验的前端 / Web 开发工程师",
    summary:
      "3 年互联网前端开发经验，负责过交易下单链路改造与内部组件库搭建。主导下单页首屏加载耗时由 3.2s 降至 1.1s，支付转化率提升 18%；日常使用 React、TypeScript 与 Node.js。",
    highlights: [
      "每条经历用具体技术动作开头，直接写出指标变化，少用「负责 / 参与」起句",
      "性能优化写清改造前后的对照数值（3.2s → 1.1s、12fps → 55fps）",
      "开源与内部工具项目补充实际被业务接入的数量或下载量",
    ],
    work: [
      {
        company: "某互联网公司",
        role: "高级前端工程师",
        period: "2022.03 – 至今",
        points: [
          "重构交易下单页静态资源拆包与预加载策略，首屏加载耗时由 3.2s 降至 1.1s，核心下单转化率提升 18%",
          "搭建团队通用业务组件库，封装 40+ 表单与弹窗组件，新页面开发工时缩短约 60%",
          "改造前端构建与流水线缓存配置，单次线上发布耗时由 45 分钟缩短至 18 分钟",
        ],
      },
      {
        company: "某创业公司",
        role: "前端工程师",
        period: "2019.07 – 2022.02",
        points: [
          "独立开发 SaaS 管理后台与经营数据看板，上线后累计服务 200+ 企业客户",
          "把大表格改为虚拟滚动渲染，万行数据下滚动帧率由 12fps 提升至 55fps",
        ],
      },
    ],
    projects: [
      {
        name: "开源图表可视化组件库",
        role: "作者 / 维护者",
        points: [
          "累计获得 GitHub 2.3k stars，被 30+ 企业后台项目接入，周均下载量 4k+",
          "支持按需切换 Canvas 与 SVG 两种绘制方式，压缩包体积小于 45KB",
        ],
      },
    ],
    skills: ["TypeScript", "React", "Node.js", "性能优化", "前端工程化"],
    tldr:
      "前端工程师简历应避免只罗列技术栈名称：每条工作与项目经历直接写明改造动作及性能、工时或转化率的数值变化（如首屏 3.2s 降至 1.1s），组件库与工具类项目补上接入业务方数量。",
  },
  {
    slug: "product-manager",
    category: "product",
    title: "产品经理",
    tagline: "以转化率、续约率和评审效率呈现产出的产品经理范文",
    audience: "1–5 年经验的互联网产品经理",
    summary:
      "4 年 B 端产品经理经验，负责过销售管理（CRM）与经营数据看板两条产品线。主导的客户分层跟进功能上线后，销售线索转化率提升 22%，年度客户续约率提高 9 个百分点。",
    highlights: [
      "把功能罗列改成上线后的业务指标变化（线索转化率、续约率、核销率）",
      "交代需求取舍依据，如商家访谈样本量、AB 实验轮次与砍掉低效需求的比例",
      "补充跨团队推进规模与按期交付情况，体现项目协调能力",
    ],
    work: [
      {
        company: "某 SaaS 公司",
        role: "高级产品经理",
        period: "2021.06 – 至今",
        points: [
          "设计并上线客户分层与自动跟进提醒功能，销售线索转化率提升 22%，年续约率提高 9 个百分点",
          "梳理核心业务指标看板并规范需求文档模板，需求评审一次通过率由 55% 提升至 83%",
          "协调 12 人研发与设计团队，连续 3 个季度按期交付 4 个大版本",
        ],
      },
      {
        company: "某电商平台",
        role: "产品经理",
        period: "2019.03 – 2021.05",
        points: [
          "负责商家后台优惠券工具，经过 12 轮 AB 实验调整领券路径，核销率由 31% 提升至 47%",
          "完成 200+ 商家访谈并建立需求优先级评分表，筛除约 40% 低使用率定制诉求",
        ],
      },
    ],
    projects: [
      {
        name: "商家等级与权益体系改版",
        role: "项目负责人",
        points: [
          "重设商家成长积分门槛与流量激励规则，中腰部商家月活跃率提升 35%",
          "联合运营、设计与研发团队，6 周内完成首批试点测试并全量上线",
        ],
      },
    ],
    skills: ["需求分析", "数据分析", "AB 实验", "B 端产品设计", "跨团队推进"],
    tldr:
      "产品经理简历忌讳写成上线功能流水账：每段经历交代针对什么业务痛点做了哪项方案取舍（如访谈样本量、AB 实验轮次），并用上线后的转化率、核销率或续约率变化收尾。",
  },
  {
    slug: "operations",
    category: "growth",
    title: "运营",
    tagline: "聚焦拉新成本、留存率与标准化流程的运营范文",
    audience: "1–4 年经验的用户/内容/活动运营",
    summary:
      "3 年用户与活动运营经验，负责过百万级用户产品的拉新裂变与新用户留存。单场老带新活动新增注册 4.2 万人，获客成本较渠道投放降低 58%；优化首周引导后新用户次日留存率由 28% 提升至 41%。",
    highlights: [
      "拉新人数、获客成本、次日与 7 日留存率、成交贡献占比等核心指标直接写明",
      "除了单场活动数据，补充选题库、分发流程等整理出来供团队沿用的成果",
      "交代活动周期、预算对比或签约规模，让增长数字有参照基准",
    ],
    work: [
      {
        company: "某内容平台",
        role: "高级用户运营",
        period: "2022.01 – 至今",
        points: [
          "策划并执行老带新裂变活动，单场新增注册 4.2 万人，单用户获客成本较付费投放降低 58%",
          "改版新用户首周触达与任务路径，次日留存率由 28% 提升至 41%，7 日留存率提高 15 个百分点",
          "整理高频爆款选题库与多渠道分发操作手册，团队周均合格稿件产出量提升至原先的 3 倍",
        ],
      },
    ],
    projects: [
      {
        name: "细分领域创作者招募与扶持计划",
        role: "项目统筹",
        points: [
          "制定创作者分级激励规则，半年内签约活跃创作者由 80 人增长至 350 人",
          "跟进重点账号选题诊断，入选账号半年平均涨粉 12 万，带动平台商品交易额占比达 27%",
        ],
      },
    ],
    skills: ["用户增长", "活动策划", "留存分析", "内容运营", "社群与私域"],
    tldr:
      "运营岗位简历需要把活动热闹感转化为具体业务账：写清拉新规模、获客成本降幅、次日与 7 日留存率变化，同时补上选题库、操作手册等能长期提升团队效率的产出。",
  },
  {
    slug: "fresh-graduate",
    category: "campus",
    title: "应届生",
    tagline: "置顶专业成绩并用实习与个人项目支撑岗位的校招范文",
    audience: "应届本科/硕士，无全职经历或仅有短期实习",
    summary:
      "计算机专业应届本科生（专业排名前 10%），具备 4 个月互联网研发实习与独立上线的校园项目经历。实习期间负责小程序首页信息流改版，点击率提升 24%；熟悉 React、Node.js 与 MySQL。",
    highlights: [
      "教育背景置顶，写明 GPA、专业排名百分比、对口核心课程分数与奖学金",
      "实习与课程项目统一写清具体负责的子模块和数据结果，不写「学习了某某技术」",
      "多人课程或竞赛项目标明个人独立承担的部分，区分个人产出与团队总成果",
    ],
    education: [
      {
        school: "某重点高校",
        major: "计算机科学与技术",
        degree: "本科",
        period: "2022.09 – 2026.06",
        gpa: "3.7 / 4.0（专业前 10%）",
        points: [
          "核心课程：数据结构与算法（95）、操作系统（92）、计算机网络（91）、数据库原理",
          "获奖情况：连续两年获校级一等奖学金，全国大学生软件设计大赛省一等奖",
        ],
      },
    ],
    work: [
      {
        company: "某互联网公司（实习）",
        role: "前端开发实习生",
        period: "2025.06 – 2025.10",
        points: [
          "独立完成小程序首页卡片样式与懒加载改版，上线后卡片点击率提升 24%，页面跳出率下降 11%",
          "整理并封装 5 个通用表单与筛选组件，被组内 3 个管理后台项目直接调用",
        ],
      },
    ],
    projects: [
      {
        name: "校园二手教材与闲置交易小程序",
        role: "独立设计开发",
        points: [
          "独立完成页面开发、后端接口与服务器部署，校内推广 3 个月累计注册 1800+ 人、成交 600+ 单",
          "基于 React、Node.js 与 MySQL 实现商品检索、站内私信与订单状态流转",
        ],
      },
    ],
    skills: ["JavaScript", "React", "Python", "MySQL", "英语六级 580"],
    tldr:
      "应届生简历应将教育背景置顶（写清 GPA、排名与高分专业课），把短期实习、课程大作业或校园项目拆解为个人具体动作与量化产出，删掉「了解、学习了」等学生腔表述。",
  },
  {
    slug: "career-switch",
    category: "campus",
    title: "转行 / 转岗",
    tagline: "提炼过往通用经验并用实战作品补齐岗位要求的转行范文",
    audience: "跨行业或跨职能求职者（如运营转产品、测试转开发）",
    summary:
      "2 年软件测试工程师，意向转岗后端开发。在职期间使用 Python 独立开发自动化测试调度与报告平台，回归测试耗时缩短 70%；近期按生产标准独立完成订单库存后端系统，压测吞吐达 2400 QPS。",
    highlights: [
      "保留原岗位中与目标岗位相通的技能与成果（如测试期间编写自动化平台代码）",
      "用完整可演示的近期实战项目证明已掌握新岗位硬性技能，附上压测或试运行数据",
      "在开头自我评价用两句话交代转岗基础与已完成的准备，减少筛选顾虑",
    ],
    work: [
      {
        company: "某软件公司",
        role: "测试工程师",
        period: "2023.07 – 2025.06",
        points: [
          "使用 Python 与 FastAPI 搭建内部自动化测试调度平台，版本回归耗时缩短 70%",
          "编写并维护 800+ 条核心交易接口自动化脚本，版本上线后严重缺陷数下降 34%",
        ],
      },
    ],
    projects: [
      {
        name: "电商订单与库存后端服务（转岗实战项目）",
        role: "独立开发",
        points: [
          "使用 Java、Spring Boot 与 Redis 实现下单、扣减库存与超时关单模块，单机压测达 2400 QPS",
          "针对并发超卖场景实现分布式锁与接口幂等校验，配套完整接口文档与单元测试",
        ],
      },
    ],
    skills: ["Java", "Spring Boot", "Python", "Redis", "接口压测与自动化"],
    tldr:
      "转行简历要在前两段直接交代转岗底气：挑选旧工作里与新岗位相通的经验重点展开，大幅压缩无关日常杂事，并在项目经历模块放上 1–2 个带实测数据的目标岗位实战项目。",
  },
];

export const RESUME_EXAMPLES: ResumeExample[] = [
  ...BASE_RESUME_EXAMPLES,
  ...EXTRA_RESUME_EXAMPLES,
];

export function getResumeExample(slug: string): ResumeExample | undefined {
  return RESUME_EXAMPLES.find((e) => e.slug === slug);
}

function pointsToHtml(points: string[] = []): string {
  if (points.length === 0) return "";
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return `<ul>${points.map((p) => `<li><p>${esc(p)}</p></li>`).join("")}</ul>`;
}

/** 将公开范文页角色直接转换为可编辑的草稿简历（带 isSample 标记，一键可清空） */
export function buildResumeFromExample(
  example: ResumeExample,
  templateId: TemplateId = "classic"
): Resume {
  const resume = createResume(templateId);
  resume.meta.title = `${example.title}范文草稿`;
  resume.meta.isSample = true;
  resume.meta.tags = [example.title];
  resume.basics = {
    ...resume.basics,
    name: "示例候选人",
    label: example.title,
    email: "candidate@example.com",
    summary: example.summary,
  };

  const eduSection = createSection("education", {
    items: (example.education ?? [
      {
        school: "某重点大学",
        major: "相关专业",
        degree: "本科",
        period: "2018.09 – 2022.06",
      },
    ]).map((edu) =>
      createContentItem({
        heading: edu.school,
        major: edu.major,
        degree: edu.degree,
        gpa: edu.gpa,
        dates: extractDateRange(edu.period) ?? { start: "2018-09", end: "2022-06" },
        text: pointsToHtml(edu.points),
      })
    ),
  });

  const isCampusEduFirst =
    example.slug === "fresh-graduate" ||
    example.slug === "postgrad-spring-job" ||
    example.slug === "summer-intern" ||
    example.slug === "banking-finance" ||
    example.slug === "soe-civil-service";

  const workSection = createSection("work", {
    title: isCampusEduFirst ? "实习与实践经历" : "工作经历",
    items: example.work.map((w) =>
      createContentItem({
        heading: w.company,
        subheading: w.role,
        dates: extractDateRange(w.period) ?? { start: "2022-03", end: "" },
        text: pointsToHtml(w.points),
      })
    ),
  });

  const projectSection = createSection("project", {
    items: example.projects.map((p) =>
      createContentItem({
        heading: p.name,
        subheading: p.role,
        text: pointsToHtml(p.points),
      })
    ),
  });

  const skillSection = createSection("skill", {
    items: [
      createContentItem({
        text: `<p>${example.skills.join(" · ")}</p>`,
      }),
    ],
  });

  resume.sections = isCampusEduFirst
    ? [eduSection, workSection, projectSection, skillSection]
    : [workSection, projectSection, eduSection, skillSection];

  return resume;
}
