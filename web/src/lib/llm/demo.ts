import type { AgentPersona, Resume, ScreeningResult } from "../types";
import { htmlToText } from "../richtext";
import type { RoastLevel } from "./client";

/**
 * 效果预览模式结果生成器。
 * 仅在未配置个人 API 密钥时使用，UI 明确标注为效果预览（未调用模型）。
 * 点评仅针对简历写法、结构与信息完整性，不评价候选人个人。
 */

/**
 * 预览关键词只取技能项，不使用姓名、求职意向或条目标题，避免进入分享报告时泄露个人信息。
 */
const KEYWORD_SOURCES = [
  (r: Resume) => r.sections.find((s) => s.type === "skill")?.items[0]?.text,
  (r: Resume) => r.sections.find((s) => s.type === "skill")?.items[1]?.text,
  (r: Resume) => r.sections.find((s) => s.type === "skill")?.items[2]?.text,
];

function pickKeywords(resume: Resume, agent: AgentPersona): string[] {
  const kws = KEYWORD_SOURCES.map((f) => f(resume))
    .map((v) => (v ? htmlToText(v).slice(0, 12).trim() : ""))
    .filter((v) => v.length > 0);
  // 用 agent id 做偏移，制造各 Agent 关注点差异
  const offset = agent.id.length % Math.max(1, kws.length);
  const rotated = [...kws.slice(offset), ...kws.slice(0, offset)];
  return rotated.slice(0, 3);
}

function hasNumbers(resume: Resume): boolean {
  const text = resume.sections
    .flatMap((s) => s.items)
    .map((i) => htmlToText(i.text))
    .join(" ");
  return /\d/.test(text);
}

/** 犀利版：直指简历写法问题（默认档位） */
function sharpRoasts(numeric: boolean): Record<string, string> {
  return {
    "universe-factory": numeric
      ? "写了几个数字，但没交代业务盘子有多大，看不出实际体量与提升幅度。"
      : "扫完一整页没记住任何结果数据，满篇都是「负责」开头的日常事务罗列。",
    "penguin-factory": numeric
      ? "结果数据有了，但通篇只写单兵作战，看不出你在团队里和谁配合、推动了什么协作。"
      : "整份经历写成了日常待办清单，看不出跨角色配合与实际交付产出。",
    "orange-factory": numeric
      ? "结果列出来了，但没写面对业务难题时你是怎么拆解和推进落地的。"
      : "通篇都在写按部就班完成任务，看不出你主动推进了什么业务结果。",
    "foreign-capital": numeric
      ? "单点成果都能看到，但几段经历各写各的，缺少一条连贯的职业方向主线。"
      : "经历只列了岗位职责，缺少能体现专业深度的代表项目与决策细节。",
    "system-factory": numeric
      ? "主要经历都有了，但起止月份和衔接处还得逐段核对，有空窗期要提前写明原因。"
      : "基础履历要素不全，教育背景与各段经历的起止时间都需要补齐后才好进入评审。",
  };
}

/** 温和版：措辞克制，聚焦具体补充方向 */
function mildRoasts(numeric: boolean): Record<string, string> {
  return {
    "universe-factory": numeric
      ? "已经列出了部分成果数字，如果再补上业务规模和前后对比幅度，说服力会更强。"
      : "工作职责交代得比较清楚，建议在关键经历后补上处理规模或结果数据，方便快速抓住重点。",
    "penguin-factory": numeric
      ? "个人产出写得比较明确，建议再补充一两句跨部门配合或协同推进的细节。"
      : "目前侧重罗列日常职责，建议补充和团队配合解决具体问题的过程与产出。",
    "orange-factory": numeric
      ? "业务结果已经写出来了，建议再简要说明当时遇到的问题和拆解思路。"
      : "日常执行内容写得比较完整，建议挑一两个代表项目，写清你是怎么主动定位问题并推进落地的。",
    "foreign-capital": numeric
      ? "各段经历的产出都能看到，建议把前后经历往目标岗位方向收拢，让职业主线更清晰。"
      : "履历框架已经齐备，建议在核心项目中补充专业深度与具体决策细节，减少纯职责描述。",
    "system-factory": numeric
      ? "整体材料比较规整，建议再核对一遍各段经历的起止月份，空窗期可附一句简要说明。"
      : "主要经历已列出，建议把教育背景与每段经历的起止时间补齐，方便资格核验。",
  };
}

export function generateDemoResult(
  agent: AgentPersona,
  resume: Resume,
  roastLevel: RoastLevel = "sharp"
): ScreeningResult {
  const numeric = hasNumbers(resume);
  const itemCount = resume.sections.reduce((a, s) => a + s.items.length, 0);

  // 依据权重侧重给分：有数字利好 dataResults 型，条目多利好 stability/credentials 型
  const w = agent.weights;
  let score = 58;
  if (numeric) score += Math.round((w.dataResults + w.businessImpact) * 40);
  if (itemCount >= 3) score += Math.round((w.stability + w.credentials) * 30);
  score += (agent.id.charCodeAt(0) % 7) - 3; // 人格差异扰动
  score = Math.max(20, Math.min(95, score));
  const passed = score >= 60;

  const roasts = roastLevel === "mild" ? mildRoasts(numeric) : sharpRoasts(numeric);

  // 建议与档位无关：两档都是可直接执行的改进项
  const suggestions: Record<string, string> = {
    "universe-factory": "在核心经历后补上业务规模与前后对比：处理了多少量级、从多少提升到多少。",
    "penguin-factory": "补充团队协作细节：和哪些角色配合、你在其中承担的具体分工与交付物。",
    "orange-factory": "挑一段代表经历，按「遇到什么问题、怎么拆解推进、带来什么实际结果」改写。",
    "foreign-capital": "围绕目标岗位收拢各段经历重点，补充能体现专业深度的方案取舍或代表成果。",
    "system-factory": "补齐教育背景与精确到月的起止时间，超过 3 个月的空窗期可加一句说明。",
  };

  const targetSection = resume.sections.find((s) => s.items.length > 0);

  return {
    agentId: agent.id,
    rememberedKeywords: pickKeywords(resume, agent),
    firstImpressionScore: score,
    passed,
    roast: roasts[agent.id] ?? "简历有效信息偏少，建议补充具体负责的工作内容与实际产出。",
    suggestion: {
      text: suggestions[agent.id] ?? "补充具体动作与实际产出。",
      targetSectionId: targetSection?.id,
    },
  };
}
