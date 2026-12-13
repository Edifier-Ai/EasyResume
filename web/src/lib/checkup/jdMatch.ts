/**
 * JD 关键词匹配分析（纯本地、确定性，零 LLM 成本）。
 *
 * 思路与体检引擎一致：词表驱动 + 同义词归一化 + 词边界匹配。
 * 关键词来源三路并集：
 *   1. 技能词表最长匹配（研发 + 产品/运营/设计/市场/销售/财务/人力/法务/供应链等岗位）
 *   2. 英文/数字技术 token（正则提取，带完整英文停用词表）
 *   3. 中文 2-4 gram 滑窗：对 JD 去停用词后的高频片段做候选
 * 匹配时对英文/短缩写强制词边界校验，并对常见同义词组（如 K8s/Kubernetes、TS/TypeScript）双向归一化。
 */

import type { Resume, SectionType } from "../types";
import { htmlToText } from "../richtext";

export interface JdMatchedKeyword {
  keyword: string;
  /** 命中的主要来源模块名（如 "工作经历"、"教育经历"、"专业技能"、"基本信息"） */
  sourceSection: string;
  /** 展示用来源标注（如 "来源：工作经历"、"来源：教育经历"） */
  sourceLabel: string;
  /** 命中该关键词的全部来源模块列表 */
  sources: string[];
  /** 命中的来源模块 ID（基本信息为 "basics"） */
  sectionId?: string;
  /** 命中的具体条目 ID（若来自条目） */
  itemId?: string;
}

export interface JdMatchResult {
  /** 匹配度 0-100 */
  score: number;
  /** 简历已覆盖的关键词 */
  matched: string[];
  /** 每条命中关键词的来源标注详情（与 matched 一一对应） */
  matchedDetails: JdMatchedKeyword[];
  /** JD 要求但简历未出现的关键词（建议补充） */
  missing: string[];
  /** 从 JD 提取出的全部关键词（matched + missing 的有序并集） */
  jdKeywords: string[];
  /** 按 JD 语气分层的逐条要求与本地证据 */
  requirements: JdRequirementMatch[];
}

export type JdRequirementLevel = "must" | "preferred" | "responsibility" | "other";

export interface JdRequirementMatch {
  text: string;
  level: JdRequirementLevel;
  keywords: string[];
  matchedKeywords: string[];
  coverage: number;
  evidence: string | null;
  /** 最佳证据的来源模块标注（如 "来源：工作经历"） */
  sourceLabel: string | null;
}

// ---------------------------------------------------------------------------
// 技能词表（研发 + 非研发通用岗位技能；最长匹配优先）
// ---------------------------------------------------------------------------

const TECH_TERMS = [
  // 前端
  "JavaScript", "TypeScript", "React", "Vue", "Vue3", "Angular", "Next.js",
  "Nuxt", "Svelte", "jQuery", "HTML", "HTML5", "CSS", "CSS3", "Sass", "Less",
  "Tailwind", "TailwindCSS", "Webpack", "Vite", "Rollup", "esbuild", "Babel",
  "Node.js", "Node", "Express", "Koa", "NestJS", "React Native", "Flutter",
  "小程序", "微信小程序", "Taro", "UniApp", "uni-app", "Electron", "Three.js",
  "D3", "ECharts", "AntV", "Canvas", "WebGL", "SVG", "PWA", "SSR", "SSG",
  "微前端", "单点登录", "响应式", "组件库", "设计系统", "低代码",
  // 后端 / 语言
  "Java", "Go", "Golang", "Python", "C++", "C#", "PHP", "Ruby", "Rust",
  "Kotlin", "Swift", "Scala", "Dart", "Lua", "MATLAB", "R语言",
  "Spring", "Spring Boot", "SpringBoot", "Spring Cloud", "MyBatis", "MyBatis-Plus",
  "Django", "Flask", "FastAPI", "Rails", "Laravel", "Gin", "Echo", "gRPC",
  "GraphQL", "RESTful", "REST", "RPC", "WebSocket", "微服务", "分布式",
  "高并发", "高可用", "负载均衡", "服务治理", "网关", "消息队列", "定时任务",
  // 数据 / 存储
  "MySQL", "PostgreSQL", "SQL Server", "Oracle", "SQLite", "MongoDB", "Redis",
  "Elasticsearch", "ES", "ClickHouse", "HBase", "Cassandra", "Doris",
  "Kafka", "RocketMQ", "RabbitMQ", "Pulsar", "Flink", "Spark", "Hadoop", "Hive",
  "数据仓库", "数仓", "数据中台", "ETL", "BI", "Tableau", "PowerBI", "FineBI",
  "SQL", "NoSQL", "索引优化", "慢查询", "分库分表", "读写分离",
  // AI / 算法
  "机器学习", "深度学习", "自然语言处理", "NLP", "CV", "计算机视觉",
  "大模型", "LLM", "AIGC", "Prompt", "提示词", "RAG", "Agent", "微调", "SFT",
  "PyTorch", "TensorFlow", "Keras", "PaddlePaddle", "scikit-learn", "XGBoost",
  "Transformer", "BERT", "GPT", "推荐算法", "推荐系统", "搜索算法", "风控模型",
  "数据分析", "数据挖掘", "统计分析", "AB测试", "A/B测试", "特征工程", "人工智能",
  // 运维 / 云 / 工程效能
  "Linux", "Docker", "Kubernetes", "K8s", "Jenkins", "GitLab CI", "CI/CD",
  "GitHub Actions", "DevOps", "AWS", "阿里云", "腾讯云", "华为云", "Azure", "GCP",
  "Nginx", "Tomcat", "Git", "SVN", "Shell", "Bash", "Ansible", "Terraform",
  "Prometheus", "Grafana", "ELK", "日志采集", "监控告警", "性能优化", "性能调优",
  "单元测试", "集成测试", "自动化测试", "测试用例", "压测", "JMeter", "Selenium",
  "pytest", "Jest", "Vitest", "Playwright", "Cypress", "代码评审", "Code Review",
  // 设计 / 产品 / 运营
  "Photoshop", "PS", "Illustrator", "Figma", "Sketch", "XD", "After Effects", "AE",
  "Premiere", "C4D", "Blender", "Axure", "墨刀", "即时设计", "PRD", "MRD", "BRD",
  "原型设计", "交互设计", "视觉设计", "用户体验", "UI设计", "UX设计",
  "用户研究", "用研", "竞品分析", "需求分析", "用户增长", "留存转化", "漏斗分析",
  "内容运营", "社群运营", "活动运营", "新媒体运营", "私域运营", "电商运营",
  "直播运营", "达人投放", "信息流投放", "SEO", "SEM", "ASO", "转化率优化", "ROI",
  "GMV", "DAU", "MAU", "LTV", "CAC", "复购率", "拉新促活", "裂变增长",
  // 市场 / 品牌 / 销售 / 客户成功
  "品牌营销", "整合营销", "公关传播", "媒介投放", "市场调研", "活动策划",
  "大客户销售", "渠道拓展", "商务拓展", "BD", "招投标", "CRM", "Salesforce",
  "客户成功", "续费率", "SaaS", "B2B", "B2C", "ToB", "ToC", "解决方案",
  // 财务 / 人力 / 法务 / 供应链 / 职能
  "财务分析", "预算管理", "成本核算", "合并报表", "税务筹划", "审计", "内控",
  "SAP", "ERP", "用友", "金蝶", "财务建模", "投融资", "尽职调查",
  "招聘管理", "薪酬绩效", "员工关系", "组织发展", "OD", "HRBP", "培训体系", "人才盘点",
  "合同审核", "合规风控", "知识产权", "劳动法", "公司法",
  "供应链管理", "采购管理", "库存管理", "WMS", "物流调度", "供应商管理", "精益生产",
  // 办公 / 项目 / 语言 / 资质
  "SQL查询", "Excel", "VBA", "PPT", "Word", "Xmind", "思维导图", "Notion", "飞书",
  "项目管理", "PMP", "敏捷", "Agile", "Scrum", "看板", "OKR", "KPI",
  "跨部门协作", "沟通协调", "团队协作", "owner意识", "自驱", "抗压",
  "英语", "英语口语", "英语读写", "CET-4", "CET-6", "雅思", "托福", "日语",
  "本科", "硕士", "博士", "研究生", "统招", "全日制", "985", "211", "双一流",
  "软考", "PMP证书", "CPA", "CFA", "ACCA", "法律职业资格", "教师资格证",
] as const;

/** 双向同义词表：JD 写任一别名、简历写另一别名均视为命中 */
const SYNONYM_GROUPS: readonly (readonly string[])[] = [
  ["TypeScript", "TS"],
  ["JavaScript", "JS"],
  ["Kubernetes", "K8s"],
  ["Elasticsearch", "ES"],
  ["PostgreSQL", "PG", "Postgres"],
  ["React Native", "RN"],
  ["Node.js", "Node", "NodeJS"],
  ["Vue", "Vue3", "Vue.js"],
  ["TailwindCSS", "Tailwind"],
  ["UniApp", "uni-app"],
  ["Go", "Golang"],
  ["Spring Boot", "SpringBoot"],
  ["AI", "人工智能"],
  ["大模型", "LLM"],
  ["自然语言处理", "NLP"],
  ["计算机视觉", "CV"],
  ["数据仓库", "数仓"],
  ["用户研究", "用研"],
  ["AB测试", "A/B测试", "A/B Test"],
  ["Photoshop", "PS"],
  ["After Effects", "AE"],
  ["HTML5", "HTML"],
  ["CSS3", "CSS"],
  ["RESTful", "REST"],
  ["CI/CD", "持续集成"],
  ["商务拓展", "BD"],
  ["组织发展", "OD"],
  ["B2B", "ToB"],
  ["B2C", "ToC"],
  ["提示词", "Prompt"],
  ["性能调优", "性能优化"],
];

const SYNONYM_MAP = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS) {
  const unique = [...new Set(group)];
  for (const term of unique) {
    SYNONYM_MAP.set(term.toLowerCase(), unique);
  }
}

/** 获取某个关键词的全部等价写法（含自身） */
function keywordAliases(keyword: string): string[] {
  return SYNONYM_MAP.get(keyword.toLowerCase()) ?? [keyword];
}

/** 在招聘 JD 语境下无鉴别力的泛词（单字/双字高频噪声），命中也剔除。 */
const LOW_SIGNAL_TERMS = new Set([
  "前端", "后端", "开发", "产品", "经验", "优先", "以上", "以下", "落地",
  "生态", "技术", "业务", "项目", "设计", "测试", "分析", "管理", "软件",
  "系统", "平台", "服务", "应用", "工具", "框架", "语言",
]);

const SORTED_TERMS = [...TECH_TERMS]
  .filter((t) => !LOW_SIGNAL_TERMS.has(t))
  .sort((a, b) => b.length - a.length);

// ---------------------------------------------------------------------------
// 停用词（中文虚词 + 英文常见 JD 模板停用词）
// ---------------------------------------------------------------------------

const STOPWORDS = new Set([
  "的", "了", "和", "与", "及", "或", "等", "对", "在", "有", "无", "为",
  "是", "你", "您", "我", "他", "她", "它", "们", "并", "能", "会", "可",
  "以", "于", "从", "到", "向", "把", "被", "让", "使", "按", "如", "若",
  "且", "而", "但", "因", "所", "该", "其", "之", "者", "各", "每", "此",
  "进行", "相关", "以上", "以下", "优先", "考虑", "负责", "参与", "协助",
  "完成", "具备", "熟悉", "了解", "掌握", "精通", "任职", "要求", "职责",
  "岗位", "职位", "工作", "能力", "经验", "学历", "公司", "团队", "我们",
  "以及", "良好", "较强", "优秀", "一定", "及以上", "以上者", "者优",
  "使用", "利用", "基于", "针对", "通过", "包括", "含", "各大",
]);

const ENGLISH_STOPWORDS = new Set([
  "and", "or", "the", "with", "for", "etc", "vs", "to", "of", "in", "on", "at",
  "by", "as", "an", "be", "is", "are", "was", "were", "will", "can", "may",
  "must", "should", "have", "has", "had", "our", "your", "you", "we", "they",
  "their", "this", "that", "these", "those", "from", "into", "over", "under",
  "about", "more", "than", "such", "also", "well", "good", "strong", "great",
  "experience", "experiences", "skills", "skill", "ability", "abilities",
  "team", "teams", "work", "working", "role", "job", "position", "company",
  "years", "year", "plus", "preferred", "required", "requirements", "requirement",
  "qualifications", "qualification", "responsibilities", "responsibility",
  "knowledge", "understanding", "familiarity", "proficiency", "proficient",
  "excellent", "communication", "collaborate", "collaboration", "build",
  "building", "develop", "developing", "development", "design", "designing",
  "support", "supporting", "using", "use", "used", "manage", "managing",
  "bachelor", "master", "degree", "computer", "science", "related", "field",
  "nice", "bonus", "looking", "candidate", "ideal", "join", "across", "within",
  "high", "quality", "fast", "paced", "environment", "environments", "problem", "solving",
  "including", "various", "multiple", "new", "existing", "based", "level",
  "senior", "junior", "staff", "lead", "engineer", "engineering", "developer",
  "production", "solid", "capabilities", "capability",
]);

const CJK_CHAR_RE = /[\u3400-\u9fff\uf900-\ufaff]/;
const SHORT_CJK_TERM_RE = /^[\u3400-\u9fff\uf900-\ufaff]{1,2}$/;

/** 不可出现在中文 n-gram 首尾的单字虚词/助词 */
const CJK_EDGE_STOPCHARS = new Set([
  "的", "了", "和", "与", "及", "或", "等", "对", "在", "有", "无", "为",
  "是", "你", "您", "我", "他", "她", "它", "们", "并", "能", "会", "可",
  "以", "于", "从", "到", "向", "把", "被", "让", "使", "按", "如", "若",
  "且", "而", "但", "因", "所", "该", "其", "之", "者", "各", "每", "此",
]);

/** 短中文词（1-2 字）允许紧邻其左侧出现的单字边界（连词/介词/助词） */
const CJK_LEFT_BOUNDARY_CHARS = new Set([
  "的", "了", "和", "与", "及", "或", "等", "把", "被", "让", "使",
  "且", "而", "但", "对", "在", "从", "到", "向", "按", "如", "若",
]);

/** 短中文词（1-2 字）允许紧邻其左侧出现的常见双字动词/引导词 */
const CJK_LEFT_BOUNDARY_WORDS = new Set([
  "熟悉", "精通", "掌握", "了解", "擅长", "具备", "拥有", "具有",
  "负责", "参与", "协助", "使用", "推动", "推进", "主导", "牵头",
  "完成", "搭建", "构建", "建立", "落地", "引入", "采用", "实践",
  "开展", "执行", "进行", "加强", "提升", "优化", "注重", "重视",
  "关注", "支持", "提供", "通过", "基于", "结合", "运用", "包括",
  "涵盖", "涉及", "偏向", "强调", "需要", "要求", "扎实", "深入",
  "良好", "较强",
]);

/** 短中文词（1-2 字）允许紧邻其右侧出现的单字边界（连词/助词/方位词） */
const CJK_RIGHT_BOUNDARY_CHARS = new Set([
  "的", "了", "和", "与", "及", "或", "等", "中", "内", "上", "下",
  "前", "后", "时", "并", "且", "而", "但",
]);

/** 短中文词（1-2 字）允许紧邻其右侧出现的独立双字泛化名词（如“工程能力”“敏捷开发”） */
const CJK_RIGHT_BOUNDARY_WORDS = new Set([
  "能力", "经验", "实践", "规范", "体系", "流程", "方法", "工具",
  "平台", "方案", "方向", "管理", "开发", "设计", "建设", "搭建",
  "协作", "效率", "质量", "标准", "文档", "项目", "工作", "任务",
  "需求", "背景", "基础", "知识", "技能", "水平", "读写", "口语",
  "听力", "六级", "四级", "测试", "优化", "调优", "改造", "升级",
  "落地", "应用", "支持", "服务", "系统", "模块", "指标", "报告",
  "培训", "相关", "交付", "意识", "思维", "素养", "功底", "积累",
  "沉淀",
]);

function isMeaningfulGram(gram: string): boolean {
  if (gram.length < 2) return false;
  if ([...gram].every((ch) => STOPWORDS.has(ch))) return false;
  if (CJK_EDGE_STOPCHARS.has(gram[0]) || CJK_EDGE_STOPCHARS.has(gram[gram.length - 1])) {
    return false;
  }
  if (/[\d\s，。；：、（）()【】\[\]！!？?]/.test(gram)) return false;
  return true;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** 英文/ASCII 词边界匹配，避免 Go→Google、Java→JavaScript、ES→REST、AI→email 误命中 */
function isAsciiKeyword(term: string): boolean {
  return /^[\x20-\x7e]+$/.test(term);
}

function isShortCjkTerm(term: string): boolean {
  return SHORT_CJK_TERM_RE.test(term);
}

/**
 * 短中文词边界校验：
 * 杜绝“软件工程”命中“工程”、“前端工程师”命中“工程”、“工程化”命中“工程”等复合词中间/尾部子串误命中。
 */
function hasValidCjkLeftBoundary(text: string, start: number): boolean {
  if (start <= 0) return true;
  const prev1 = text[start - 1];
  if (!CJK_CHAR_RE.test(prev1)) return true;
  // 排除“计算机科学与工程”“控制科学与工程”等高校学科固定名称中的并列尾词
  if (start >= 3 && text.slice(start - 3, start) === "科学与") return false;
  if (CJK_LEFT_BOUNDARY_CHARS.has(prev1)) return true;
  if (start >= 2 && CJK_LEFT_BOUNDARY_WORDS.has(text.slice(start - 2, start))) return true;
  return false;
}

function hasValidCjkRightBoundary(text: string, end: number): boolean {
  if (end >= text.length) return true;
  const next1 = text[end];
  if (!CJK_CHAR_RE.test(next1)) return true;
  if (CJK_RIGHT_BOUNDARY_CHARS.has(next1)) return true;
  if (end + 2 <= text.length && CJK_RIGHT_BOUNDARY_WORDS.has(text.slice(end, end + 2))) {
    return true;
  }
  return false;
}

function hasValidShortCjkBoundary(text: string, start: number, end: number): boolean {
  return hasValidCjkLeftBoundary(text, start) && hasValidCjkRightBoundary(text, end);
}

function countTermInText(textLower: string, term: string): number {
  const needle = term.toLowerCase();
  if (isAsciiKeyword(term)) {
    const escaped = escapeRegExp(needle);
    const re = new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "gi");
    return (textLower.match(re) ?? []).length;
  }
  const enforceShortCjk = isShortCjkTerm(needle);
  let count = 0;
  let idx = textLower.indexOf(needle);
  while (idx !== -1) {
    if (!enforceShortCjk || hasValidShortCjkBoundary(textLower, idx, idx + needle.length)) {
      count += 1;
    }
    idx = textLower.indexOf(needle, idx + needle.length);
  }
  return count;
}

function textHasSingleTerm(textLower: string, term: string): boolean {
  const needle = term.toLowerCase();
  if (isAsciiKeyword(term)) {
    const escaped = escapeRegExp(needle);
    return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "i").test(textLower);
  }
  if (!isShortCjkTerm(needle)) {
    return textLower.includes(needle);
  }
  let idx = textLower.indexOf(needle);
  while (idx !== -1) {
    if (hasValidShortCjkBoundary(textLower, idx, idx + needle.length)) return true;
    idx = textLower.indexOf(needle, idx + 1);
  }
  return false;
}

// ---------------------------------------------------------------------------
// 关键词提取
// ---------------------------------------------------------------------------

const EN_TOKEN = /[A-Za-z][A-Za-z0-9]*(?:[.+#-][A-Za-z0-9]+)*#?\+{0,2}/g;

function hasSynonymInMap(out: Map<string, number>, term: string): string | undefined {
  for (const alias of keywordAliases(term)) {
    for (const existing of out.keys()) {
      if (existing.toLowerCase() === alias.toLowerCase()) return existing;
    }
  }
  return undefined;
}

function extractEnglishTokens(text: string, out: Map<string, number>) {
  const slashPieces = new Set<string>();
  for (const term of TECH_TERMS) {
    if (!term.includes("/")) continue;
    if (!text.toLowerCase().includes(term.toLowerCase())) continue;
    for (const p of term.split("/")) slashPieces.add(p.toLowerCase());
  }
  for (const m of text.matchAll(EN_TOKEN)) {
    let tok = m[0];
    if (tok.length < 2) continue;
    const lower = tok.toLowerCase();
    if (ENGLISH_STOPWORDS.has(lower)) continue;
    if (slashPieces.has(lower)) continue;
    const canonical = TECH_TERMS.find((t) => t.toLowerCase() === lower);
    if (canonical) tok = canonical;
    if (out.has(tok) || hasSynonymInMap(out, tok)) continue;
    let isFragment = false;
    for (const key of out.keys()) {
      if (
        key.length > tok.length &&
        textHasSingleTerm(key.toLowerCase(), tok)
      ) {
        isFragment = true;
        break;
      }
    }
    if (isFragment) continue;
    out.set(tok, 1);
  }
}

function extractLexiconHits(text: string, out: Map<string, number>) {
  const lower = text.toLowerCase();
  const raw = new Map<string, number>();
  for (const term of SORTED_TERMS) {
    const count = countTermInText(lower, term);
    if (count > 0) raw.set(term, count);
  }

  // 子串归并（仅当长词本身完整包含了短词，如 Spring Boot 包含 Spring、A/B测试 含测试）
  const terms = [...raw.keys()].sort((a, b) => b.length - a.length);
  const dropped = new Set<string>();
  for (const long of terms) {
    if (dropped.has(long)) continue;
    for (const short of terms) {
      if (short === long || dropped.has(short)) continue;
      if (
        isAsciiKeyword(short)
          ? textHasSingleTerm(long.toLowerCase(), short)
          : long.toLowerCase().includes(short.toLowerCase())
      ) {
        // 仅当短词所有出现都落在长词内部时才丢弃；若独立出现则保留
        const longCount = raw.get(long) ?? 0;
        const shortCount = raw.get(short) ?? 0;
        if (shortCount <= longCount) dropped.add(short);
      }
    }
  }

  const slashCombos = lower.match(/[a-z0-9.+#-]+\/[a-z0-9.+#/一-龥-]+/gi) ?? [];
  for (const combo of slashCombos) {
    const comboInLexicon = SORTED_TERMS.some(
      (t) => t.toLowerCase() === combo.toLowerCase()
    );
    if (!comboInLexicon) continue;
    for (const piece of combo.split("/")) {
      const hit = terms.find(
        (t) => t.toLowerCase() === piece.toLowerCase() && !dropped.has(t)
      );
      if (hit) dropped.add(hit);
    }
  }

  for (const [term, count] of raw) {
    if (dropped.has(term)) continue;
    const existingSyn = hasSynonymInMap(out, term);
    if (existingSyn) {
      out.set(existingSyn, Math.max(out.get(existingSyn) ?? 0, count));
      continue;
    }
    out.set(term, Math.max(out.get(term) ?? 0, count));
  }
}

function extractChineseNgrams(text: string, out: Map<string, number>) {
  const gramCount = new Map<string, number>();
  for (const match of text.matchAll(/[一-龥]+/g)) {
    const seg = match[0];
    const segStart = match.index ?? 0;
    if (seg.length < 2) continue;
    for (const n of [4, 3, 2]) {
      for (let i = 0; i + n <= seg.length; i++) {
        const gram = seg.slice(i, i + n);
        if (!isMeaningfulGram(gram)) continue;
        if (n === 2 && !hasValidShortCjkBoundary(text, segStart + i, segStart + i + 2)) {
          continue;
        }
        gramCount.set(gram, (gramCount.get(gram) ?? 0) + 1);
      }
    }
  }
  const candidates = [...gramCount.entries()].filter(([, c]) => c >= 2);
  const keep = new Map<string, number>();
  candidates.sort((a, b) => b[0].length - a[0].length || b[1] - a[1]);
  for (const [gram, count] of candidates) {
    let subsumed = false;
    for (const [kept, keptCount] of keep) {
      if (kept.includes(gram) && keptCount >= count) {
        subsumed = true;
        break;
      }
    }
    if (!subsumed) keep.set(gram, count);
    if (keep.size >= 20) break;
  }
  for (const [gram, count] of keep) {
    if (STOPWORDS.has(gram) || LOW_SIGNAL_TERMS.has(gram)) continue;
    if (hasSynonymInMap(out, gram)) continue;
    let dup = false;
    for (const key of out.keys()) {
      if (key.includes(gram) || gram.includes(key)) {
        dup = true;
        break;
      }
    }
    if (!dup) out.set(gram, (out.get(gram) ?? 0) + count);
  }
}

export function extractJdKeywords(jdText: string, maxKeywords = 30): string[] {
  const freq = new Map<string, number>();
  extractLexiconHits(jdText, freq);
  extractEnglishTokens(jdText, freq);
  extractChineseNgrams(jdText, freq);

  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, maxKeywords)
    .map(([kw]) => kw);
}

// ---------------------------------------------------------------------------
// 简历全文拼接与按模块溯源切片
// ---------------------------------------------------------------------------

interface ResumeCorpusChunk {
  sectionId: string;
  sectionType: SectionType | "basics";
  sourceSection: string;
  itemId?: string;
  textLower: string;
}

const SECTION_FALLBACK_LABELS: Record<SectionType, string> = {
  work: "工作经历",
  project: "项目经历",
  education: "教育经历",
  skill: "专业技能",
  selfEvaluation: "自我评价",
  certificates: "证书与荣誉",
  custom: "其他模块",
};

const SOURCE_PRIORITY: Record<SectionType | "basics", number> = {
  work: 1,
  project: 2,
  skill: 3,
  custom: 4,
  selfEvaluation: 5,
  certificates: 6,
  education: 7,
  basics: 8,
};

function buildResumeChunks(resume: Resume): ResumeCorpusChunk[] {
  const chunks: ResumeCorpusChunk[] = [];
  const b = resume.basics;
  if (b) {
    const basicParts: string[] = [
      b.name,
      b.label,
      b.location,
      b.status,
      htmlToText(b.summary || ""),
    ];
    for (const f of b.customFields ?? []) {
      if (f.visible !== false) basicParts.push(f.label, f.value);
    }
    const text = basicParts.filter(Boolean).join("\n").toLowerCase();
    if (text) {
      chunks.push({
        sectionId: "basics",
        sectionType: "basics",
        sourceSection: "基本信息",
        textLower: text,
      });
    }
  }

  for (const section of resume.sections) {
    if (section.visible === false) continue;
    const sourceSection = section.title.trim() || SECTION_FALLBACK_LABELS[section.type];
    const titleLower = section.title.trim().toLowerCase();
    if (titleLower) {
      chunks.push({
        sectionId: section.id,
        sectionType: section.type,
        sourceSection,
        textLower: titleLower,
      });
    }
    for (const item of section.items) {
      if (item.visible === false) continue;
      const itemText = [
        item.heading ?? "",
        item.subheading ?? "",
        item.major ?? "",
        item.degree ?? "",
        item.gpa ?? "",
        htmlToText(item.text || ""),
      ]
        .filter(Boolean)
        .join("\n")
        .toLowerCase();
      if (itemText) {
        chunks.push({
          sectionId: section.id,
          sectionType: section.type,
          sourceSection,
          itemId: item.id,
          textLower: itemText,
        });
      }
    }
  }

  return chunks;
}

export function buildResumeCorpus(resume: Resume): string {
  return buildResumeChunks(resume)
    .map((chunk) => chunk.textLower)
    .filter(Boolean)
    .join("\n");
}

function locateKeywordSource(
  chunks: ResumeCorpusChunk[],
  keyword: string
): JdMatchedKeyword | null {
  const hits = chunks.filter((chunk) => corpusHas(chunk.textLower, keyword));
  if (hits.length === 0) return null;
  const ordered = [...hits].sort(
    (a, b) => SOURCE_PRIORITY[a.sectionType] - SOURCE_PRIORITY[b.sectionType]
  );
  const sources = [...new Set(ordered.map((chunk) => chunk.sourceSection))];
  const primary = ordered[0];
  return {
    keyword,
    sourceSection: primary.sourceSection,
    sourceLabel: `来源：${primary.sourceSection}`,
    sources,
    sectionId: primary.sectionId,
    ...(primary.itemId ? { itemId: primary.itemId } : {}),
  };
}

// ---------------------------------------------------------------------------
// 匹配度计算
// ---------------------------------------------------------------------------

/** 关键词命中判据：支持同义词归一化与英文词边界校验 */
export function corpusHas(corpus: string, keyword: string): boolean {
  for (const alias of keywordAliases(keyword)) {
    if (textHasSingleTerm(corpus, alias)) return true;
  }
  return false;
}

const SECTION_HEADING_RE =
  /(岗位职责|工作职责|职位职责|工作内容|任职要求|岗位要求|职位要求|基本要求|资格要求|加分项|优先条件|preferred\s+qualifications?|nice\s+to\s+have|bonus\s+points?|requirements?|qualifications?|what\s+we(?:'re|\s+are)\s+looking\s+for|responsibilities|what\s+you(?:'ll|\s+will)\s+do)\s*[:：]?/gi;

function requirementLevel(line: string, current: JdRequirementLevel): JdRequirementLevel {
  if (/(加分项|优先条件|优先考虑|加分|preferred|nice\s+to\s+have|bonus)/i.test(line)) {
    return "preferred";
  }
  if (/(任职要求|岗位要求|职位要求|基本要求|资格要求|requirements?|qualifications?|what\s+we(?:'re|\s+are)\s+looking\s+for)/i.test(line)) {
    return "must";
  }
  if (/(岗位职责|工作职责|职位职责|工作内容|responsibilities|what\s+you(?:'ll|\s+will)\s+do)/i.test(line)) {
    return "responsibility";
  }
  return current;
}

function splitSentences(text: string): string[] {
  // 按中文句号/分号/换行或英文句末句点（排除 Node.js、3.5 等词内点）切句
  return text
    .split(/(?:[\n。；;]+|(?<![A-Za-z0-9])\.(?=\s|$)|(?<=[a-z]{2})\.(?=\s+[A-Z]|\s*$))/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

interface EvidenceUnit {
  text: string;
  sourceLabel: string;
}

function resumeEvidenceUnits(resume: Resume): EvidenceUnit[] {
  const units: EvidenceUnit[] = [];
  const summaryText = htmlToText(resume.basics?.summary || "").trim();
  if (summaryText) {
    for (const sentence of splitSentences(summaryText)) {
      units.push({
        text: sentence,
        sourceLabel: "来源：基本信息",
      });
    }
  }
  for (const section of resume.sections) {
    if (section.visible === false) continue;
    const sourceSection = section.title.trim() || SECTION_FALLBACK_LABELS[section.type];
    const sourceLabel = `来源：${sourceSection}`;
    for (const item of section.items) {
      if (item.visible === false) continue;
      const prefix = [item.heading, item.subheading].filter(Boolean).join(" · ");
      const structuredLine = [item.major, item.degree, item.gpa ? `GPA ${item.gpa}` : ""]
        .filter(Boolean)
        .join(" · ");
      if (structuredLine) {
        units.push({
          text: prefix ? `${prefix}：${structuredLine}` : structuredLine,
          sourceLabel,
        });
      }
      for (const sentence of splitSentences(htmlToText(item.text || ""))) {
        units.push({
          text: prefix ? `${prefix}：${sentence}` : sentence,
          sourceLabel,
        });
      }
    }
  }
  return units;
}

function findEvidence(
  units: EvidenceUnit[],
  keywords: string[]
): { evidence: string | null; sourceLabel: string | null } {
  let best: { unit: EvidenceUnit; hits: number } | null = null;
  for (const unit of units) {
    const lower = unit.text.toLowerCase();
    const hits = keywords.filter((keyword) => corpusHas(lower, keyword)).length;
    if (hits > 0 && (!best || hits > best.hits)) best = { unit, hits };
  }
  if (!best) return { evidence: null, sourceLabel: null };
  const text = best.unit.text;
  return {
    evidence: text.length > 120 ? `${text.slice(0, 117)}…` : text,
    sourceLabel: best.unit.sourceLabel,
  };
}

function analyzeRequirements(
  jdText: string,
  resume: Resume,
  corpus: string,
  globalKeywords: readonly string[]
): JdRequirementMatch[] {
  const normalized = jdText.replace(SECTION_HEADING_RE, "\n$1：");
  const lines = splitSentences(normalized);
  const units = resumeEvidenceUnits(resume);
  const requirements: JdRequirementMatch[] = [];
  let level: JdRequirementLevel = "other";

  for (const raw of lines) {
    level = requirementLevel(raw, level);
    const text = raw
      .replace(
        /^(?:岗位职责|工作职责|职位职责|工作内容|任职要求|岗位要求|职位要求|基本要求|资格要求|加分项|优先条件|preferred\s+qualifications?|nice\s+to\s+have|bonus\s+points?|requirements?|qualifications?|what\s+we(?:'re|\s+are)\s+looking\s+for|responsibilities|what\s+you(?:'ll|\s+will)\s+do)\s*[:：]?/i,
        ""
      )
      .trim();
    if (text.length < 6) continue;
    const textLower = text.toLowerCase();
    const localKeywords = extractJdKeywords(text, 10);
    const keywordSet = new Set(localKeywords);
    for (const globalKw of globalKeywords) {
      if (keywordSet.size >= 10) break;
      if (!keywordSet.has(globalKw) && corpusHas(textLower, globalKw)) {
        keywordSet.add(globalKw);
      }
    }
    const keywords = [...keywordSet];
    if (keywords.length === 0) continue;
    const matchedKeywords = keywords.filter((keyword) => corpusHas(corpus, keyword));
    const found = findEvidence(units, matchedKeywords);
    requirements.push({
      text: text.length > 140 ? `${text.slice(0, 137)}…` : text,
      level,
      keywords,
      matchedKeywords,
      coverage: Math.round((matchedKeywords.length / keywords.length) * 100),
      evidence: found.evidence,
      sourceLabel: found.sourceLabel,
    });
    if (requirements.length >= 12) break;
  }
  return requirements;
}

export function analyzeJdMatch(jdText: string, resume: Resume): JdMatchResult | null {
  const cleaned = jdText.replace(/\s+/g, "").trim();
  if (cleaned.length < 30) return null;

  const jdKeywords = extractJdKeywords(jdText);
  const chunks = buildResumeChunks(resume);
  const corpus = chunks.map((chunk) => chunk.textLower).join("\n");
  const requirements = analyzeRequirements(jdText, resume, corpus, jdKeywords);

  const matched: string[] = [];
  const matchedDetails: JdMatchedKeyword[] = [];
  const missing: string[] = [];
  for (const kw of jdKeywords) {
    const detail = locateKeywordSource(chunks, kw);
    if (detail) {
      matched.push(kw);
      matchedDetails.push(detail);
    } else {
      missing.push(kw);
    }
  }

  const keywordScore =
    jdKeywords.length === 0
      ? 0
      : Math.round((matched.length / jdKeywords.length) * 100);

  const weights: Record<JdRequirementLevel, number> = {
    must: 2,
    responsibility: 1.25,
    preferred: 0.75,
    other: 1,
  };
  const totalWeight = requirements.reduce((sum, item) => sum + weights[item.level], 0);
  const requirementScore = totalWeight
    ? requirements.reduce(
        (sum, item) => sum + item.coverage * weights[item.level],
        0
      ) / totalWeight
    : keywordScore;
  const score = Math.round(
    requirements.length >= 2
      ? requirementScore * 0.7 + keywordScore * 0.3
      : keywordScore
  );

  return { score, matched, matchedDetails, missing, jdKeywords, requirements };
}
