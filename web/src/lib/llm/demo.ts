import type { AgentPersona, Resume, ScreeningResult } from "../types";
import { htmlToText } from "../richtext";
import type { RoastLevel } from "./client";

/**
 * 演示模式结果生成器。
 * 仅在未配置任何 API Key（BYOK 关闭且代理无服务端密钥）时使用，
 * 让首筛全流程可被体验；UI 上会明确标注"演示结果"。
 * 结果由简历内容启发式生成，人格语气各异，非真实 LLM 输出。
 *
 * Q5：roast 文案按犀利度分两套——
 * sharp 保留毒舌本色；mild 去攻击性措辞，先肯定后建议（与 client.ts 的语气指令同义）。
 */

/**
 * 演示关键词只取技能项：技能是「HR 真正记住的东西」，且无个人识别性。
 * 绝不用 basics.name / basics.label / 条目标题（公司名/岗位名）——
 * 那些会随 rememberedKeywords 进分享快照，泄漏姓名/公司/岗位（P0 隐私）。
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

/** 犀利版：毒舌本色（默认档位） */
function sharpRoasts(numeric: boolean): Record<string, string> {
  return {
    "universe-factory": numeric
      ? "有点数据，但看不出你撬动了多大的盘子——体量呢？"
      : "6 秒扫完，一个数字都没记住，只看到一堆'负责'。",
    "penguin-factory": numeric
      ? "成果有了，但全文都是'我'，你的队友呢？"
      : "我看到的是一串任务清单，不是一个能协作的人。",
    "orange-factory": numeric
      ? "有结果，但看不到你怎么想的——方法论在哪？"
      : "'完成本职工作'不是卖点，我要的是把事当自己生意做的人。",
    "foreign-capital": numeric
      ? "I see results, but the narrative is fragmented——讲清楚你的主线。"
      : "I see a list of duties, not an engineer. Depth, please.",
    "system-factory": numeric
      ? "材料还行，但时间线我要逐月核一遍，空窗记得解释。"
      : "信息不够完整，经历和学历都得再补齐才能过会。",
  };
}

/** 温和版：去攻击性措辞，先肯定后建议（同一人格视角，不毒舌） */
function mildRoasts(numeric: boolean): Record<string, string> {
  return {
    "universe-factory": numeric
      ? "数字有了，这是好的开始——再补上体量和增幅，我能给到更高的分。"
      : "6 秒里我没抓到数字——补一点数据，这份简历会立刻精神起来。",
    "penguin-factory": numeric
      ? "成果看得到——再加一点团队协作的细节，故事会更动人。"
      : "目前读起来像一份任务清单——加一些和他人协作的瞬间，会更有温度。",
    "orange-factory": numeric
      ? "结果有了——如果能讲讲你当时的思路，会是加分项。"
      : "除了完成工作，我还想看到你如何定义和拆解问题——这才是亮点。",
    "foreign-capital": numeric
      ? "Results are visible——叙事线还可以更聚焦，一条主线会让我更容易记住你。"
      : "经历都列出来了，但主线还不够清晰——一条清楚的职业叙事会加分不少。",
    "system-factory": numeric
      ? "材料尚可——把时间线补完整、空窗说明一下，更容易过审。"
      : "信息还差一点——补齐学历和时间线，空窗处加一句说明即可。",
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
    "universe-factory": "给每条经历补上体量和增幅：从多少到多少、影响多少用户。",
    "penguin-factory": "把'我'换成团队视角：和谁协作、推动了什么共识。",
    "orange-factory": "写清你的方法论和 ownership：遇到什么问题、怎么拆解、带来什么业务结果。",
    "foreign-capital": "用一条清晰的职业主线串起经历，突出技术深度与 impact。",
    "system-factory": "补齐学历与完整时间线，超过 3 个月的空窗加一句说明。",
  };

  const targetSection = resume.sections.find((s) => s.items.length > 0);

  return {
    agentId: agent.id,
    rememberedKeywords: pickKeywords(resume, agent),
    firstImpressionScore: score,
    passed,
    roast: roasts[agent.id] ?? "简历信息还不够，让我看到更多干货。",
    suggestion: {
      text: suggestions[agent.id] ?? "补充量化结果与具体动作。",
      targetSectionId: targetSection?.id,
    },
  };
}
