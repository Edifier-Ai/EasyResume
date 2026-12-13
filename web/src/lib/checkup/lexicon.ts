/**
 * 体检引擎词表（中英双语）。
 * AI味检测的 5 类模式（PRD Epic 2）+ 量化缺失弱动词 + 有效阅读字数换算。
 */

/** 空泛动词 / 黑话堆砌（无信息量的「互联网黑话」，已剔除链路/中台/解耦/矩阵/布局等正常专业术语并去重） */
export const BUZZWORDS = [
  "赋能",
  "抓手",
  "闭环",
  "打通",
  "沉淀",
  "拉齐",
  "对齐",
  "颗粒度",
  "组合拳",
  "心智",
  "底层逻辑",
  "顶层设计",
  "势能",
  "复利",
  "护城河",
  "生态",
  "反哺",
  "落地",
  "深耕",
  "串联",
  "激活",
  "重塑",
];

/** 过度形容词（真人很少这样密集地夸自己） */
export const OVER_ADJECTIVES = [
  "卓越",
  "出色",
  "优秀",
  "丰富",
  "显著",
  "突出",
  "极佳",
  "过硬",
  "扎实",
  "深厚",
  "全面",
  "高效",
  "优质",
  "完美",
  "一流",
];

/** 无主体成就词（有结果没动作 / 含糊成果） */
export const VAGUE_ACHIEVEMENTS = [
  "显著提升",
  "大幅提升",
  "明显提升",
  "良好效果",
  "积极影响",
  "显著成效",
  "较大贡献",
  "得到认可",
  "获得好评",
  "效果良好",
];

/** 量化缺失：这些中文动词后面如果没有证据/数字，通常需要补充具体动作与产出 */
export const WEAK_VERBS = [
  "负责",
  "参与",
  "完成",
  "协助",
  "配合",
  "跟进",
  "处理",
  "执行",
  "负责了",
  "参与了",
  "完成了",
];

/** 英文常见泛化弱动词短语（缺少可核对产出时提醒补充） */
export const ENGLISH_WEAK_VERBS = [
  "responsible for",
  "worked on",
  "participated in",
  "assisted with",
  "assisted in",
  "helped with",
  "involved in",
  "handled",
  "tasked with",
];

/** 易被中文弱动词子串误伤的常见技术/岗位复合词（命中前先掩码） */
const WEAK_VERB_SAFE_COMPOUNDS = [
  /负责人/g,
  /(?:异常|数据|批|预|后|并发|异步|事务|消息|事件|订单|请求|流|图像|图片|视频|音频|信号|文本|自然语言|错误|容错|高并发|实时|离线)处理(?:器|机制|能力|逻辑|流程|引擎|链路|速度|耗时|性能)?/g,
  /处理(?:器|机制|能力|逻辑|流程|引擎|速度|耗时|性能)/g,
  /执行(?:力|器|效率|计划|引擎|环境|上下文|时间|耗时|速度)/g,
  /完成(?:度|率)/g,
  /参与(?:度|率|感|方|者)/g,
  /配合(?:度|默契)/g,
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * 在正文中查找弱动词：
 * - 先屏蔽「负责人」「异常处理」「数据处理」「执行效率」等正常复合词，避免子串误伤；
 * - 同时支持中文弱动词与英文弱动词短语（按词边界匹配）。
 */
export function findWeakVerb(
  text: string,
  zhVerbs: readonly string[] = WEAK_VERBS
): string | undefined {
  let masked = text;
  for (const safe of WEAK_VERB_SAFE_COMPOUNDS) {
    masked = masked.replace(safe, " ");
  }
  for (const verb of zhVerbs) {
    if (verb && masked.includes(verb)) return verb;
  }
  for (const phrase of ENGLISH_WEAK_VERBS) {
    const re = new RegExp(`(?<![a-z0-9])${escapeRegExp(phrase)}(?![a-z0-9])`, "i");
    if (re.test(masked)) return phrase;
  }
  return undefined;
}

/** 易被黑话词表误伤的常见技术/业务复合词（命中前先掩码） */
const BUZZWORD_SAFE_COMPOUNDS = [
  /(?:开源|技术|前端|后端|插件|应用|工具|云原生|软件|开发者|社区|硬件|芯片|模型|React|Vue|Node(?:\.js)?|Python|Java|Go|Rust|Linux|Android|iOS|鸿蒙|微信|小程序)\s*生态/gi,
  /(?:文本|文字|居中|左|右|两端|垂直|水平|像素|字节|内存|样式|网格|图标|数据|接口|字段|格式|坐标|基准)\s*对齐/g,
  /对齐(?:方式|规则|算法|模型|策略|检查)/g,
  /(?:技术方案|架构方案|方案|项目|功能|产品|需求|改造|策略|系统|服务|工程|模块|页面|模型|算法)\s*落地/g,
  /(?:用户|新客|账号|账户|设备|会员|卡片|功能|函数)?\s*激活(?:率|数|量|函数|状态|流程|链路|成本)?/g,
  /(?:电路|电阻|电池|接口|任务|流程|节点)\s*串联/g,
  /(?:知识|文档|组件|工具|经验|资产)\s*沉淀/g,
];

/** 英文高频空话 / 营销套话（按词边界匹配） */
export const ENGLISH_BUZZWORDS = [
  "synergy",
  "synergies",
  "thought leader",
  "game-changer",
  "game changer",
  "paradigm shift",
  "best-in-class",
  "world-class",
  "cutting-edge",
  "rockstar",
  "ninja",
  "guru",
  "leverage synergies",
  "move the needle",
  "boil the ocean",
];

/** 英文高频主观自评形容词（单条密集出现时提示改用具体事实） */
export const ENGLISH_OVER_ADJECTIVES = [
  "passionate",
  "results-driven",
  "self-motivated",
  "detail-oriented",
  "hardworking",
  "hard-working",
  "dynamic",
  "proactive",
  "innovative",
  "exceptional",
  "outstanding",
  "excellent",
  "strong",
  "proven",
];

/** 英文含糊成果短语 */
export const ENGLISH_VAGUE_ACHIEVEMENTS = [
  "significantly improved",
  "greatly improved",
  "dramatically improved",
  "positive impact",
  "great results",
  "well received",
  "widely recognized",
];

function matchEnglishTerms(text: string, terms: readonly string[]): string[] {
  const hits: string[] = [];
  for (const term of terms) {
    const re = new RegExp(`(?<![a-z0-9])${escapeRegExp(term)}(?![a-z0-9])`, "i");
    if (re.test(text)) hits.push(term);
  }
  return hits;
}

/** 查找空泛黑话（先掩码常见合法技术/业务复合词，同时支持中英文） */
export function findBuzzwords(text: string): string[] {
  let masked = text;
  for (const safe of BUZZWORD_SAFE_COMPOUNDS) {
    masked = masked.replace(safe, " ");
  }
  const zhHits = BUZZWORDS.filter((w) => masked.includes(w));
  const enHits = matchEnglishTerms(masked, ENGLISH_BUZZWORDS);
  return Array.from(new Set([...zhHits, ...enHits]));
}

/** 查找主观自评修饰词（支持中英文） */
export function findOverAdjectives(text: string): string[] {
  const zhHits = OVER_ADJECTIVES.filter((w) => text.includes(w));
  const enHits = matchEnglishTerms(text, ENGLISH_OVER_ADJECTIVES);
  return Array.from(new Set([...zhHits, ...enHits]));
}

/** 查找无主体笼统成就词（支持中英文） */
export function findVagueAchievements(text: string): string[] {
  const zhHits = VAGUE_ACHIEVEMENTS.filter((w) => text.includes(w));
  const enHits = matchEnglishTerms(text, ENGLISH_VAGUE_ACHIEVEMENTS);
  return Array.from(new Set([...zhHits, ...enHits]));
}

/** 无需前后对比锚点的绝对比例/达标率/排名语境 */
export const ABSOLUTE_RATIO_CONTEXT_RE =
  /(?:可用性|可用率|稳定性|SLA|SLO|覆盖率|测试覆盖|代码覆盖|准确率|精确率|召回率|通过率|命中率|好评率|满意度|达标率|完成率|准时率|按时交付|毛利率|净利率|留存率|续费率|复购率|完课率|占比|占总|排名前|前\s*\d|Top\s*\d|100%|99\.\d+%|uptime|availability|coverage|accuracy|precision|recall|retention|margin|pass\s*rate|hit\s*rate|on-time)/i;

/** 数字锚点：含「从/由…到/至/提升为/降低为」或英文「from … to … / reduced … by …」说明有基线，视为有锚点 */
export const ANCHOR_PATTERN =
  /(?:从|由)[^，。；\n]{0,24}(?:到|至|→|提升为|降低为|优化为|压缩为|缩短为|缩减为|增长为|降为|升为)|(?:翻倍|减半)|\bfrom\s+[^,.;\n]{1,24}\s+to\s+\S+|\b(?:reduced|decreased|cut|improved|increased|boosted|grew|saved|lowered|raised)\b[^,.;\n]{0,28}\b(?:by|from)\s+\$?\d/i;

/** 百分比数字（用于「数字无锚点」与量化检测） */
export const PERCENT_PATTERN = /\d+(?:\.\d+)?%/g;

/** 任意数字（含量化信号，兼容中英文及货币/量级单位） */
export const NUMBER_PATTERN =
  /(?:[$€£¥]\s*\d+(?:[.,]\d+)?(?:\s*[kKmMbB])?|\d+(?:\.\d+)?\s*(?:%|万|亿|倍|个|名|次|人|天|周|月|年|小时|分钟|秒|元|万元|亿元|k|K|m|M|b|B|w|W|x|X|ms|s|qps|tps|rps)\b)/;

/**
 * 折算有效阅读字数（中文等效字符数）：
 * - 中文/CJK 字符按 1 计；
 * - 英文/数字连续词按 1.6 中文字符等效（避免英文简历按纯字母数被误判超长或单段过密）；
 * - 其他非空白标点按 0.5 计。
 * 纯中文文本结果与旧版 `replace(/\s+/g, "").length` 保持一致。
 */
export function effectiveTextLength(text: string): number {
  if (!text) return 0;
  const cjk = (text.match(/[\u3400-\u9fff\uf900-\ufaff]/g) ?? []).length;
  const withoutCjk = text.replace(/[\u3400-\u9fff\uf900-\ufaff]/g, " ");
  const words = withoutCjk.match(/[A-Za-z0-9]+(?:[._'/-][A-Za-z0-9]+)*/g) ?? [];
  const rest = withoutCjk
    .replace(/[A-Za-z0-9]+(?:[._'/-][A-Za-z0-9]+)*/g, "")
    .replace(/\s+/g, "");
  return Math.round(cjk + words.length * 1.6 + rest.length * 0.5);
}
