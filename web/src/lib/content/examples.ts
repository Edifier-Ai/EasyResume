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

export const RESUME_EXAMPLES: ResumeExample[] = [
  {
    slug: "frontend-engineer",
    title: "前端工程师",
    tagline: "数据驱动、突出性能与工程化的技术简历",
    audience: "1–5 年经验的前端 / Web 开发工程师",
    summary:
      "3 年互联网前端经验，主导过交易链路架构升级与设计系统建设。擅长用数据验证优化效果：首屏 3.2s 优化至 1.1s，核心流程转化率提升 18%。熟悉 React / TypeScript / Node.js 全栈开发。",
    highlights: [
      "每条经历都用「动作 + 量化结果」开头，避免「负责/参与」",
      "性能优化给出前后对比数字（3.2s → 1.1s）",
      "项目经历补充工程影响力（GitHub stars、被采用数）",
    ],
    work: [
      {
        company: "某互联网公司",
        role: "高级前端工程师",
        period: "2022.03 – 至今",
        points: [
          "主导交易链路前端架构升级，首屏加载 3.2s 优化至 1.1s，核心流程转化率提升 18%",
          "从 0 搭建组件库与设计系统，覆盖 40+ 业务组件，新业务接入成本降低 60%",
          "推动 CI/CD 流程改造，平均发布耗时从 45 分钟降至 18 分钟",
        ],
      },
      {
        company: "某创业公司",
        role: "前端工程师",
        period: "2019.07 – 2022.02",
        points: [
          "独立负责 SaaS 产品前端，完成管理后台与数据看板从 0 到 1 搭建，服务 200+ 企业客户",
          "重构列表渲染与虚拟滚动，万行数据场景下滚动帧率从 12fps 提升至 55fps",
        ],
      },
    ],
    projects: [
      {
        name: "开源可视化组件库",
        role: "作者 / 维护者",
        points: [
          "GitHub 2.3k stars，被 30+ 企业项目采用，周均下载量 4k+",
          "设计可插拔渲染架构，支持 Canvas / SVG 双端渲染",
        ],
      },
    ],
    skills: ["TypeScript", "React", "Node.js", "性能优化", "工程化"],
    tldr: "前端简历的核心是「用数据证明优化有效」：每条经历以动作 + 量化结果开头，性能优化给前后对比（3.2s→1.1s），项目补上 GitHub stars 等可验证影响力。",
  },
  {
    slug: "product-manager",
    title: "产品经理",
    tagline: "突出业务结果与方法论的 PM 简历",
    audience: "1–5 年经验的互联网产品经理",
    summary:
      "4 年 B 端产品经验，负责过 CRM 与数据中台两条产品线。习惯用数据定义成功：主导的客户分层功能上线后，销售线索转化率提升 22%，续约率提升 9 个百分点。能从 0 到 1 搭建也能在存量里找增量。",
    highlights: [
      "用「业务结果」而非「功能清单」描述工作（转化率、续约率）",
      "体现方法论：需求分层、北极星指标、AB 实验",
      "项目经历补充从 0 到 1 的完整闭环",
    ],
    work: [
      {
        company: "某 SaaS 公司",
        role: "高级产品经理",
        period: "2021.06 – 至今",
        points: [
          "主导客户分层与销售跟进功能，上线后销售线索转化率提升 22%，客户续约率提升 9 个百分点",
          "搭建产品数据看板与北极星指标体系，需求评审一次通过率从 55% 提升至 83%",
          "协调 12 人研发团队，3 个季度内交付 4 个大版本，按期上线率 100%",
        ],
      },
      {
        company: "某电商平台",
        role: "产品经理",
        period: "2019.03 – 2021.05",
        points: [
          "负责商家后台营销工具，通过 AB 实验迭代 12 版，优惠券核销率从 31% 提升至 47%",
          "梳理 200+ 商家访谈，输出需求分层模型，砍掉 40% 低价值需求",
        ],
      },
    ],
    projects: [
      {
        name: "商家成长体系重构",
        role: "项目负责人",
        points: [
          "重构商家等级与权益体系，腰部商家月活跃提升 35%",
          "联动运营/设计/研发，6 周内完成灰度到全量",
        ],
      },
    ],
    skills: ["需求分析", "数据分析", "AB 实验", "B 端产品", "跨团队协作"],
    tldr: "产品经理简历要写「业务结果」而非「功能清单」：用转化率、续约率等数据定义成功，体现需求分层、北极星指标、AB 实验等方法论，项目补一个从 0 到 1 的完整闭环。",
  },
  {
    slug: "operations",
    title: "运营",
    tagline: "用增长与留存数据说话的运营简历",
    audience: "1–4 年经验的用户/内容/活动运营",
    summary:
      "3 年用户运营经验，操盘过百万级用户的拉新与留存项目。擅长搭建可复用的运营 SOP：主导的裂变活动单场拉新 4.2 万人，新用户次留从 28% 提升至 41%。能用内容也能用数据。",
    highlights: [
      "运营岗更要量化：拉新数、留存率、转化率、ROI",
      "体现「可复用 SOP」而非一次性活动",
      "突出从策划到复盘的完整闭环",
    ],
    work: [
      {
        company: "某内容平台",
        role: "高级用户运营",
        period: "2022.01 – 至今",
        points: [
          "主导老带新裂变活动，单场拉新 4.2 万人，获客成本较投放降低 58%",
          "搭建新用户激活路径，次日留存从 28% 提升至 41%，7 日留存提升 15 个百分点",
          "建立内容分发 SOP 与选题库，优质内容产出效率提升 3 倍",
        ],
      },
    ],
    projects: [
      {
        name: "垂类创作者扶持计划",
        role: "操盘手",
        points: [
          "0 到 1 搭建创作者分层扶持体系，半年内签约创作者从 80 增至 350 人",
          "扶持账号平均涨粉 12 万，GMV 贡献占比提升至 27%",
        ],
      },
    ],
    skills: ["用户增长", "活动策划", "数据分析", "内容运营", "私域运营"],
    tldr: "运营简历最要量化：拉新数、留存率、转化率、ROI 一个不能少；重点突出「可复用的 SOP」而非一次性活动，并呈现从策划到复盘的完整闭环。",
  },
  {
    slug: "fresh-graduate",
    title: "应届生",
    tagline: "用项目与实习弥补经验不足的校招简历",
    audience: "应届本科/硕士，无或少量全职经验",
    summary:
      "211 计算机本科，一段 4 个月互联网实习 + 两个完整项目。实习期间独立负责小程序首页改版，点击率提升 24%。熟悉前端开发，有从设计到上线的完整项目闭环经验。",
    highlights: [
      "把「课程/ GPA / 排名」放在显眼位置（应届生的硬通货）",
      "实习和项目都量化，避免「学习了 XX」",
      "项目写清「你独立完成了什么」而非团队成果",
    ],
    education: [
      {
        school: "某 211 高校",
        major: "计算机科学与技术",
        degree: "本科",
        period: "2022.09 – 2026.06",
        gpa: "3.7 / 4.0（专业前 10%）",
        points: [
          "主修课程：数据结构与算法（95）、操作系统（92）、计算机网络（91）、数据库原理",
          "连续两年获校级一等奖学金，蓝桥杯全国软件设计大赛省一等奖",
        ],
      },
    ],
    work: [
      {
        company: "某互联网公司（实习）",
        role: "前端开发实习生",
        period: "2025.06 – 2025.10",
        points: [
          "独立负责小程序首页信息流改版，点击率提升 24%，跳出率下降 11%",
          "封装 5 个通用业务组件，被组内 3 个项目复用",
        ],
      },
    ],
    projects: [
      {
        name: "校园二手交易平台（个人项目）",
        role: "独立开发者",
        points: [
          "独立完成前后端与部署，上线 3 个月注册用户 1800+，成交 600+ 单",
          "用 React + Node.js + MySQL 实现，支持搜索/IM/订单全流程",
        ],
      },
    ],
    skills: ["JavaScript", "React", "Python", "MySQL", "英语六级 580"],
    tldr: "应届生没全职经验，就把课程/GPA/排名放显眼处，实习和项目全部量化（不说「学习了 XX」），项目写清「你独立完成了什么」而非团队成果。",
  },
  {
    slug: "career-switch",
    title: "转行 / 转岗",
    tagline: "把旧经验翻译成新岗位语言的转型简历",
    audience: "跨行业/跨职能转型者（如运营转产品、测试转开发）",
    summary:
      "2 年测试工程师转后端开发。测试期间主导自动化平台搭建，用 Python 实现用例调度与报告系统，回归效率提升 70%，这段经历让我扎实掌握了工程实践。自学并通过 3 个完整后端项目验证开发能力。",
    highlights: [
      "把旧岗位经验「翻译」成新岗位需要的能力（测试→工程质量/代码能力）",
      "用自学项目 + 量化结果证明新技能不是纸上谈兵",
      "自我评价直接点明转型逻辑，消除 HR 疑虑",
    ],
    work: [
      {
        company: "某软件公司",
        role: "测试工程师",
        period: "2023.07 – 2025.06",
        points: [
          "主导自动化测试平台搭建，用 Python 实现用例调度与报告系统，回归效率提升 70%",
          "编写 800+ 条自动化用例，覆盖核心交易链路，线上缺陷率下降 34%",
        ],
      },
    ],
    projects: [
      {
        name: "订单管理后端系统（转型项目）",
        role: "独立开发者",
        points: [
          "用 Java + Spring Boot + Redis 实现订单/库存/支付核心模块，压测 QPS 达 2400",
          "完整实现分布式锁与幂等设计，输出 3 篇技术复盘文章",
        ],
      },
    ],
    skills: ["Java", "Spring Boot", "Python", "Redis", "自动化测试"],
    tldr: "转行简历的关键是「把旧经验翻译成新岗位语言」：测试经历转成工程质量与代码能力，再用自学项目 + 量化结果证明新技能，自我评价直接点明转型逻辑消除疑虑。",
  },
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

  const workSection = createSection("work", {
    title: example.slug === "fresh-graduate" ? "实习经历" : "工作经历",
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

  resume.sections =
    example.slug === "fresh-graduate"
      ? [eduSection, workSection, projectSection, skillSection]
      : [workSection, projectSection, eduSection, skillSection];

  return resume;
}
