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

/** 数字锚点：含「从/由…到」或英文「from … to … / reduced … by …」说明有基线，视为有锚点 */
export const ANCHOR_PATTERN =
  /(?:从|由)[^，。；\n]{0,20}(?:到|至|→)|\bfrom\s+[^,.;\n]{1,24}\s+to\s+\S+|\b(?:reduced|decreased|cut|improved|increased|boosted|grew|saved|lowered|raised)\b[^,.;\n]{0,28}\b(?:by|from)\s+\$?\d/i;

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
