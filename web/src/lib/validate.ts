/**
 * 表单即时校验（编辑器 onBlur 提示）。
 * 纯函数、无依赖，规则集中在此便于维护与复用。
 * 约定：返回 string = 错误提示文案；返回 null = 通过（含空值，空值不报错交给必填语义）。
 */

/** 通用邮箱（够用即可，不追求 RFC 全量）：本地部分 + @ + 域名 + TLD */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** 中国大陆手机 11 位 1 开头，或带 +/空格/短横的国际号（7-15 位数字） */
const PHONE_RE = /^(\+?[\d][\d\s-]{5,14}[\d])$/;

export function validateEmail(value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  if (!EMAIL_RE.test(v)) return "邮箱格式看起来不对，例：name@example.com";
  return null;
}

export function validatePhone(value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  if (!PHONE_RE.test(v)) return "电话格式看起来不对，例：138 0000 0000";
  return null;
}

/**
 * YYYY-MM 字符串比较（字典序 = 时间序）。
 * start / end 任一空即跳过逻辑校验；end 早于 start 时报错。
 */
export function validateDateRange(start?: string, end?: string): string | null {
  const s = (start ?? "").trim();
  const e = (end ?? "").trim();
  if (!s || !e) return null;
  // 只接受 YYYY-MM（month input 的标准输出），宽松放行其余格式
  if (!/^\d{4}-\d{2}$/.test(s) || !/^\d{4}-\d{2}$/.test(e)) return null;
  if (e < s) return "结束时间早于开始时间，检查一下";
  return null;
}
