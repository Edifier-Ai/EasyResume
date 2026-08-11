/**
 * JD 关键词匹配分析（纯本地、确定性，零 LLM 成本）。
 *
 * 思路与体检引擎一致：词表驱动 + 简单规则，不引入重型分词库。
 * 关键词来源三路并集：
 *   1. 技能词表最长匹配（技术栈 + 通用岗位技能，见 SKILL_LEXICON）
 *   2. 英文/数字技术 token（正则提取，含 React、C++、K8s 这类形态）
 *   3. 中文 2-4 gram 滑窗：对 JD 去停用词后的高频片段做候选，
 *      过滤孤立单字与纯虚词组合，只保留在 JD 中出现 ≥2 次的实义片段
 * 匹配度 = 简历全文命中的关键词数 / JD 提取的关键词总数。
 */

import type { Resume } from "../types";
import { htmlToText } from "../richtext";

export interface JdMatchResult {
  /** 匹配度 0-100 */
  score: number;
  /** 简历已覆盖的关键词 */
  matched: string[];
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
}

// ---------------------------------------------------------------------------
// 技能词表（技术 + 通用岗位技能；最长匹配优先）
// ---------------------------------------------------------------------------

/**
 * 常见技术词。长短混排，匹配时按长度降序做最长匹配，
 * 避免 "Java" 抢在 "JavaScript" 前面命中。
 */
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
  "数据分析", "数据挖掘", "统计分析", "AB测试", "A/B测试", "特征工程",
  // 运维 / 云 / 工程效能
  "Linux", "Docker", "Kubernetes", "K8s", "Jenkins", "GitLab CI", "CI/CD",
  "GitHub Actions", "DevOps", "AWS", "阿里云", "腾讯云", "华为云", "Azure", "GCP",
  "Nginx", "Tomcat", "Git", "SVN", "Shell", "Bash", "Ansible", "Terraform",
  "Prometheus", "Grafana", "ELK", "日志采集", "监控告警", "性能优化", "性能调优",
  "单元测试", "集成测试", "自动化测试", "测试用例", "压测", "JMeter", "Selenium",
  "pytest", "Jest", "Vitest", "Playwright", "Cypress", "代码评审", "Code Review",
  // 设计 / 产品 / 运营通用技能
  "Photoshop", "PS", "Illustrator", "AI软件", "Figma", "Sketch", "XD",
  "Axure", "墨刀", "即时设计", "PRD", "MRD", "BRD", "原型设计", "交互设计",
  "用户研究", "用研", "竞品分析", "需求分析", "数据分析能力", "增长黑客",
  "SQL查询", "Excel", "VBA", "PPT", "Word", "Xmind", "思维导图",
  "项目管理", "PMP", "敏捷", "Agile", "Scrum", "看板", "OKR", "KPI",
  "跨部门协作", "沟通协调", "团队协作", "owner意识", "自驱", "抗压",
  "英语", "英语口语", "英语读写", "CET-4", "CET-6", "雅思", "托福",
  // 学历 / 资质硬词
  "本科", "硕士", "博士", "研究生", "统招", "全日制", "985", "211", "双一流",
  "软考", "PMP证书", "CPA", "CFA", "教师资格证",
] as const;

/** 在招聘 JD 语境下无鉴别力的泛词（单字/双字高频噪声），命中也剔除。 */
const LOW_SIGNAL_TERMS = new Set([
  "前端", "后端", "开发", "产品", "经验", "优先", "以上", "以下", "落地",
  "生态", "技术", "业务", "项目", "设计", "测试", "分析", "管理", "软件",
  "系统", "平台", "服务", "应用", "工具", "框架", "语言", "本科", "硕士",
]);

/**
 * 词表按长度降序（最长匹配优先）。模块加载时排序一次即可。
 * 先剔除低鉴别力词，避免 "ES"（ElasticSearch 缩写）、"Java"（JavaScript 子串）这类误伤。
 */
const SORTED_TERMS = [...TECH_TERMS]
  .filter((t) => !LOW_SIGNAL_TERMS.has(t))
  .sort((a, b) => b.length - a.length);

// ---------------------------------------------------------------------------
// 停用词（中文虚词 + JD 模板话术高频字）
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
  "使用", "利用", "基于", "针对", "通过", "包括", "含", "等", "各大",
]);

/** 这些短词单独出现时噪声大（"等优先""及以上"），不进入 n-gram 候选。 */
function isMeaningfulGram(gram: string): boolean {
  if (gram.length < 2) return false;
  // 纯停用词组合
  if ([...gram].every((ch) => STOPWORDS.has(ch))) return false;
  // 含数字/标点的不收（n-gram 段已在分句时切开，这里兜底）
  if (/[\d\s，。；：、（）()【】\[\]！!？?]/.test(gram)) return false;
  return true;
}

// ---------------------------------------------------------------------------
// 关键词提取
// ---------------------------------------------------------------------------

/** 英文/混合技术 token：字母开头，可含 .+# 与数字（React、C++、K8s、Vue3）。
 *  故意不含 "/"：JD 里 "JavaScript/TypeScript" 是分隔符而非词的一部分。 */
const EN_TOKEN = /[A-Za-z][A-Za-z0-9]*(?:[.+#-][A-Za-z0-9]+)*#?\+{0,2}/g;

/** 英文 token 至少 2 字符才收（滤掉孤立单字母），C++/C# 这类由词表覆盖。 */
function extractEnglishTokens(text: string, out: Map<string, number>) {
  // 命中的复合斜杠词（CI/CD、A/B测试）的 "/" 碎片，避免 "CI"/"CD" 各自成词
  const slashPieces = new Set<string>();
  for (const term of TECH_TERMS) {
    if (!term.includes("/")) continue;
    if (!text.toLowerCase().includes(term.toLowerCase())) continue;
    for (const p of term.split("/")) slashPieces.add(p.toLowerCase());
  }
  for (const m of text.matchAll(EN_TOKEN)) {
    let tok = m[0];
    if (tok.length < 2) continue;
    // 常见非技术词过滤（JD 模板里的 "and/or/the" 等）
    const lower = tok.toLowerCase();
    if (["and", "or", "the", "with", "for", "etc", "vs", "to", "of", "in", "on"].includes(lower)) continue;
    // 复合斜杠词的碎片（CI、CD）不单独成词
    if (slashPieces.has(lower)) continue;
    // 词表命中时归一到词表写法（大小写统一）
    const canonical = TECH_TERMS.find((t) => t.toLowerCase() === lower);
    if (canonical) tok = canonical;
    // 已被词表收录的 token 跳过（避免与词表路重复计数）
    if (out.has(tok)) continue;
    // 若该 token 是某个已命中更长关键词的一部分（Cloud ⊂ Spring Cloud、
    // Boot ⊂ Spring Boot、Spring ⊂ Spring Boot），视为碎片丢弃
    let isFragment = false;
    for (const key of out.keys()) {
      if (key.length > tok.length && key.toLowerCase().includes(lower)) {
        isFragment = true;
        break;
      }
    }
    if (isFragment) continue;
    out.set(tok, 1);
  }
}

/**
 * 词表最长匹配：扫描 JD 文本，命中即记频。
 * 两条防误伤规则：
 *  - 短缩写（≤2 字符，如 ES、PS、Go、R）按「词边界」匹配，前后不得是字母/数字，
 *    避免 "ES" 命中 "RES"、"Go" 命中 "Google"；
 *  - 子串归并：若 A 是 B 的子串（Java ⊂ JavaScript、Node ⊂ Node.js），
 *    两者同现说明 JD 写的是长词，丢弃短词。
 */
function extractLexiconHits(text: string, out: Map<string, number>) {
  const lower = text.toLowerCase();
  const raw = new Map<string, number>();
  for (const term of SORTED_TERMS) {
    const needle = term.toLowerCase();
    const needBoundary = /^[a-z]/i.test(term) && term.length <= 2;
    let count = 0;
    if (needBoundary) {
      const re = new RegExp(`(?<![a-z0-9])${needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z0-9])`, "gi");
      count = (lower.match(re) ?? []).length;
    } else {
      let idx = lower.indexOf(needle);
      while (idx !== -1) {
        count += 1;
        idx = lower.indexOf(needle, idx + needle.length);
      }
    }
    if (count > 0) raw.set(term, count);
  }
  // 子串归并：长词已命中则短词不重复计。
  // 含 "/" 的复合词（CI/CD、A/B测试）：若整串在原文出现，丢弃两侧的 "/" 碎片（CI、CD）。
  const terms = [...raw.keys()].sort((a, b) => b.length - a.length);
  const dropped = new Set<string>();
  for (const long of terms) {
    if (dropped.has(long)) continue;
    for (const short of terms) {
      if (short === long || dropped.has(short)) continue;
      if (long.toLowerCase().includes(short.toLowerCase())) dropped.add(short);
    }
  }
  // 整串斜杠词命中校验：仅当复合词（如 "CI/CD"、"A/B测试"）本身在词表中，
  // 才把 "/" 两侧的短碎片（CI、CD）视为切分残留丢弃；
  // "JavaScript/TypeScript" 这类复合词不在词表，两侧都是完整技能词，保留。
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
    if (!dropped.has(term)) out.set(term, Math.max(out.get(term) ?? 0, count));
  }
}

/** 中文 n-gram（2-4）高频片段：仅保留在 JD 中出现 ≥2 次的实义组合。 */
function extractChineseNgrams(text: string, out: Map<string, number>) {
  // 只取中文字符段，按非中文切句
  const segments = text.match(/[一-龥]+/g) ?? [];
  const gramCount = new Map<string, number>();
  for (const seg of segments) {
    if (seg.length < 2) continue;
    for (const n of [4, 3, 2]) {
      for (let i = 0; i + n <= seg.length; i++) {
        const gram = seg.slice(i, i + n);
        if (!isMeaningfulGram(gram)) continue;
        gramCount.set(gram, (gramCount.get(gram) ?? 0) + 1);
      }
    }
  }
  // 频次阈值 ≥2；随后做子串归并：若长 gram 频次 ≥ 其任一子 gram，则保留长的、丢弃子的
  const candidates = [...gramCount.entries()].filter(([, c]) => c >= 2);
  const keep = new Map<string, number>();
  // 长 gram 优先登记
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
    if (keep.size >= 20) break; // n-gram 路只作补充，设上限防爆
  }
  for (const [gram, count] of keep) {
    // 整词停用（"使用""基于"等逐字不在停用表但整词无意义）+ 低鉴别力泛词
    // + 已被词表/英文路覆盖的跳过（避免重复）
    if (STOPWORDS.has(gram) || LOW_SIGNAL_TERMS.has(gram)) continue;
    let dup = false;
    for (const key of out.keys()) {
      if (key.includes(gram) || gram.includes(key)) { dup = true; break; }
    }
    if (!dup) out.set(gram, (out.get(gram) ?? 0) + count);
  }
}

/**
 * 从 JD 文本提取关键词（有序：词表命中 → 英文 token → 中文高频片段，
 * 各路内部按频次降序，整体截断到 maxKeywords）。
 */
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
// 简历全文拼接
// ---------------------------------------------------------------------------

/** 把简历所有可检索文本拼成一段小写语料（含 heading/subheading/专业/学位等）。 */
export function buildResumeCorpus(resume: Resume): string {
  const parts: string[] = [];
  const b = resume.basics;
  if (b) {
    parts.push(b.name, b.label, b.location, b.status);
    parts.push(htmlToText(b.summary || ""));
    for (const f of b.customFields ?? []) {
      if (f.visible !== false) parts.push(f.label, f.value);
    }
  }
  for (const section of resume.sections) {
    if (section.visible === false) continue;
    parts.push(section.title);
    for (const item of section.items) {
      if (item.visible === false) continue;
      parts.push(item.heading ?? "", item.subheading ?? "");
      parts.push(item.major ?? "", item.degree ?? "", item.gpa ?? "");
      parts.push(htmlToText(item.text || ""));
    }
  }
  return parts.filter(Boolean).join("\n").toLowerCase();
}

// ---------------------------------------------------------------------------
// 匹配度计算
// ---------------------------------------------------------------------------

/** 关键词命中判据：简历语料（已小写）包含该关键词（大小写不敏感）。 */
function corpusHas(corpus: string, keyword: string): boolean {
  return corpus.includes(keyword.toLowerCase());
}

function requirementLevel(line: string, current: JdRequirementLevel): JdRequirementLevel {
  if (/(加分项|优先条件|优先考虑|加分)/.test(line)) return "preferred";
  if (/(任职要求|岗位要求|职位要求|基本要求|资格要求)/.test(line)) return "must";
  if (/(岗位职责|工作职责|职位职责|工作内容)/.test(line)) return "responsibility";
  return current;
}

function resumeEvidenceUnits(resume: Resume): string[] {
  return resume.sections.flatMap((section) =>
    section.visible === false
      ? []
      : section.items.flatMap((item) => {
          if (item.visible === false) return [];
          const prefix = [section.title, item.heading, item.subheading].filter(Boolean).join(" · ");
          return htmlToText(item.text || "")
            .split(/[。；;\n]+/)
            .map((sentence) => sentence.trim())
            .filter(Boolean)
            .map((sentence) => `${prefix}：${sentence}`);
        })
  );
}

function findEvidence(units: string[], keywords: string[]): string | null {
  let best: { text: string; hits: number } | null = null;
  for (const unit of units) {
    const lower = unit.toLowerCase();
    const hits = keywords.filter((keyword) => lower.includes(keyword.toLowerCase())).length;
    if (hits > 0 && (!best || hits > best.hits)) best = { text: unit, hits };
  }
  if (!best) return null;
  return best.text.length > 120 ? `${best.text.slice(0, 117)}…` : best.text;
}

/**
 * 把 JD 标题语气转成 must / preferred / responsibility，并逐条给出简历证据。
 * 这不是语义模型：只在关键词确实命中时给证据，宁可标缺口也不臆测。
 */
function analyzeRequirements(jdText: string, resume: Resume, corpus: string): JdRequirementMatch[] {
  const normalized = jdText.replace(
    /(岗位职责|工作职责|职位职责|工作内容|任职要求|岗位要求|职位要求|基本要求|资格要求|加分项|优先条件)[:：]?/g,
    "\n$1："
  );
  const lines = normalized.split(/[\n。；;]+/).map((line) => line.trim()).filter(Boolean);
  const units = resumeEvidenceUnits(resume);
  const requirements: JdRequirementMatch[] = [];
  let level: JdRequirementLevel = "other";

  for (const raw of lines) {
    level = requirementLevel(raw, level);
    const text = raw
      .replace(/^(岗位职责|工作职责|职位职责|工作内容|任职要求|岗位要求|职位要求|基本要求|资格要求|加分项|优先条件)[:：]?/, "")
      .trim();
    if (text.length < 6) continue;
    const keywords = extractJdKeywords(text, 10);
    if (keywords.length === 0) continue;
    const matchedKeywords = keywords.filter((keyword) => corpusHas(corpus, keyword));
    requirements.push({
      text: text.length > 140 ? `${text.slice(0, 137)}…` : text,
      level,
      keywords,
      matchedKeywords,
      coverage: Math.round((matchedKeywords.length / keywords.length) * 100),
      evidence: findEvidence(units, matchedKeywords),
    });
    if (requirements.length >= 12) break;
  }
  return requirements;
}

/**
 * JD 匹配分析主入口。
 * 边界：
 *  - JD 有效字符 < 30 → 返回 null（调用方提示"JD 太短"）
 *  - 关键词提取不足 3 个 → 仍返回结果，但 jdKeywords 会很少，UI 给提示
 *  - 简历语料为空 → score 0，全部关键词进 missing（UI 提示先完善简历）
 */
export function analyzeJdMatch(jdText: string, resume: Resume): JdMatchResult | null {
  const cleaned = jdText.replace(/\s+/g, "").trim();
  if (cleaned.length < 30) return null;

  const jdKeywords = extractJdKeywords(jdText);
  const corpus = buildResumeCorpus(resume);
  const requirements = analyzeRequirements(jdText, resume, corpus);

  const matched: string[] = [];
  const missing: string[] = [];
  for (const kw of jdKeywords) {
    if (corpusHas(corpus, kw)) matched.push(kw);
    else missing.push(kw);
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
  const score = Math.round(requirements.length >= 2
    ? requirementScore * 0.7 + keywordScore * 0.3
    : keywordScore);

  return { score, matched, missing, jdKeywords, requirements };
}
