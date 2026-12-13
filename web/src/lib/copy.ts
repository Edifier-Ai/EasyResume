import type { Provider } from "./settings";
import type { ApplicationStatus } from "./types";

/** 预览态统一标识（未配置个人 API 密钥时全站唯一口径） */
export const PREVIEW_MODE_LABEL = "效果预览（未调用模型）" as const;

/** 改写应用前的真实性确认勾选文案 */
export const AUTHENTICITY_CONFIRM_LABEL =
  "我已确认建议中的经历、职责与数据均属实" as const;

/** 首筛与陪练核心术语单一来源 */
export const SCREENING_FEATURE_NAME = "5 种招聘视角首筛" as const;
export const AI_COACH_BRAND_NAME = "AI 简历陪练" as const;
export const API_KEY_TERM = "个人 API 密钥" as const;
export const API_KEY_FIRST_MENTION = "个人 API 密钥（API Key）" as const;

/** 扣分标签统一格式化：总分 -N */
export function formatTotalPenaltyLabel(penalty: number): string {
  const normalized = Math.max(1, Math.round(Math.abs(penalty)));
  return `总分 -${normalized}`;
}

export interface KeyRequiredFeature {
  id:
    | "deep-checkup"
    | "coach-chat"
    | "jd-semantic"
    | "hr-screening"
    | "application-kit";
  name: string;
  summary: string;
}

/** 全站唯一需要配置个人 API 密钥的功能清单（共 5 项，首页 / FAQ / 设置 / 弹层共享） */
export const KEY_REQUIRED_FEATURES: readonly KeyRequiredFeature[] = [
  {
    id: "deep-checkup",
    name: "深度体检",
    summary: "通读整份简历，检查岗位方向是否匹配、经历写得有没有说服力",
  },
  {
    id: "coach-chat",
    name: "对话改写",
    summary: "一问一答补齐项目细节，生成修改前后对比清晰的改写稿",
  },
  {
    id: "jd-semantic",
    name: "JD 语义分析",
    summary: "拆解岗位硬性要求与加分项，找出简历漏写的能力点并给出改法",
  },
  {
    id: "hr-screening",
    name: "5 种招聘视角首筛与追问",
    summary: "模拟 5 类招聘视角给简历打分点评，支持二、三轮面试追问",
  },
  {
    id: "application-kit",
    name: "求职配套文案与双语翻译",
    summary: "生成求职打招呼、求职信、自我介绍、投递邮件与中英双语译本",
  },
] as const;

export interface ByokFreeQuotaGuide {
  provider: Provider;
  name: string;
  freeQuotaSummary: string;
  estimatedCostPerScreening: string;
  recommendedModel: string;
  guideUrl: string;
  docsUrl: string;
  steps: readonly string[];
  recommendedForBeginners?: boolean;
}

/** 覆盖全部 10 家服务商（含火山方舟与自定义兼容接口）的免费额度领取指南与单次费用参考 */
export const BYOK_FREE_QUOTA_GUIDES: readonly ByokFreeQuotaGuide[] = [
  {
    provider: "deepseek",
    name: "DeepSeek（深度求索）",
    freeQuotaSummary: "按量计费，注册充值 ¥1 够跑几十次 5 视角首筛",
    estimatedCostPerScreening: "约 ¥0.01–0.03 / 次",
    recommendedModel: "deepseek-chat",
    docsUrl: "https://platform.deepseek.com/api_keys",
    guideUrl: "https://api-docs.deepseek.com/zh-cn/quick_start/pricing",
    recommendedForBeginners: true,
    steps: [
      "打开 DeepSeek 开放平台并登录账号",
      "进入 API Keys 页面点击创建密钥并复制",
      "在本站设置中选择 DeepSeek 并粘贴密钥即可使用",
    ],
  },
  {
    provider: "siliconflow",
    name: "硅基流动（SiliconFlow）",
    freeQuotaSummary: "新用户注册送体验额度，多款开源模型可免费调用",
    estimatedCostPerScreening: "免费额度内 ¥0，超额约 ¥0.01–0.03 / 次",
    recommendedModel: "Qwen/Qwen2.5-72B-Instruct",
    docsUrl: "https://cloud.siliconflow.cn/account/ak",
    guideUrl: "https://cloud.siliconflow.cn/models",
    recommendedForBeginners: true,
    steps: [
      "注册并登录硅基流动控制台，领取新用户免费体验额度",
      "进入 API 密钥管理新建密钥",
      "回到设置页选择硅基流动并粘贴密钥",
    ],
  },
  {
    provider: "zhipu",
    name: "智谱清言（GLM）",
    freeQuotaSummary: "glm-4-flash 模型免费开放，不用充值就能试跑",
    estimatedCostPerScreening: "glm-4-flash 免费，高阶模型约 ¥0.02–0.05 / 次",
    recommendedModel: "glm-4-flash",
    docsUrl: "https://open.bigmodel.cn/usercenter/apikeys",
    guideUrl: "https://open.bigmodel.cn/pricing",
    recommendedForBeginners: true,
    steps: [
      "登录智谱开放平台并完成账号认证",
      "在 API Key 管理页面新增密钥",
      "在本站选择智谱清言，默认模型即 glm-4-flash",
    ],
  },
  {
    provider: "dashscope",
    name: "阿里云百炼（通义千问）",
    freeQuotaSummary: "新开通百炼服务可领百万 Token 免费体验额度",
    estimatedCostPerScreening: "体验包内 ¥0，超额约 ¥0.01–0.04 / 次",
    recommendedModel: "qwen-plus",
    docsUrl: "https://bailian.console.aliyun.com/",
    guideUrl: "https://help.aliyun.com/zh/model-studio/new-free-quota",
    steps: [
      "登录阿里云百炼控制台并开通模型服务",
      "在右上角 API-KEY 管理中创建密钥",
      "回到设置页选择阿里云百炼并粘贴密钥",
    ],
  },
  {
    provider: "moonshot",
    name: "Kimi（Moonshot）",
    freeQuotaSummary: "新注册账号送体验额度，适合长简历与整篇岗位要求分析",
    estimatedCostPerScreening: "体验金内 ¥0，常规约 ¥0.02–0.06 / 次",
    recommendedModel: "moonshot-v1-8k",
    docsUrl: "https://platform.moonshot.cn/console/api-keys",
    guideUrl: "https://platform.moonshot.cn/docs/pricing/chat",
    steps: [
      "登录 Moonshot 开放平台并查看账户赠送额度",
      "在 API Key 管理页新建密钥",
      "回到设置页选择 Kimi（Moonshot）并粘贴密钥",
    ],
  },
  {
    provider: "openai",
    name: "OpenAI（GPT）",
    freeQuotaSummary: "官方账户充值后按量计费，英文与双语简历改写稳定",
    estimatedCostPerScreening: "约 $0.005–0.02 / 次（gpt-4.1-mini）",
    recommendedModel: "gpt-4.1-mini",
    docsUrl: "https://platform.openai.com/api-keys",
    guideUrl: "https://openai.com/api/pricing/",
    steps: [
      "登录 OpenAI 控制台并在 Billing 页面添加余额",
      "在 API Keys 页面创建新密钥",
      "回到设置页选择 OpenAI（GPT）并填入密钥",
    ],
  },
  {
    provider: "gemini",
    name: "Google Gemini",
    freeQuotaSummary: "Google AI Studio 提供免费调用额度（有频率限制），适合日常自查",
    estimatedCostPerScreening: "免费层 $0，付费层约 $0.003–0.015 / 次",
    recommendedModel: "gemini-2.5-flash",
    docsUrl: "https://aistudio.google.com/apikey",
    guideUrl: "https://ai.google.dev/pricing",
    recommendedForBeginners: true,
    steps: [
      "访问 Google AI Studio 并使用 Google 账号登录",
      "点击 Create API key 生成以 AIza 开头的密钥",
      "回到设置页选择 Google Gemini 并粘贴密钥",
    ],
  },
  {
    provider: "anthropic",
    name: "Anthropic（Claude）",
    freeQuotaSummary: "按量计费，梳理复杂项目经历与逐句文字润色效果扎实",
    estimatedCostPerScreening: "约 $0.02–0.08 / 次",
    recommendedModel: "claude-opus-5-5",
    docsUrl: "https://console.anthropic.com/settings/keys",
    guideUrl: "https://www.anthropic.com/pricing",
    steps: [
      "登录 Anthropic 控制台并完成余额充值",
      "在 API Keys 页面创建以 sk-ant- 开头的密钥",
      "回到设置页选择 Anthropic（Claude）并粘贴密钥",
    ],
  },
  {
    provider: "coding-plan",
    name: "火山方舟（Coding Plan）",
    freeQuotaSummary: "火山方舟新用户含免费体验额度，已购 Coding Plan 套餐可直接复用",
    estimatedCostPerScreening: "套餐或体验额度内 ¥0，常规约 ¥0.01–0.03 / 次",
    recommendedModel: "deepseek-v4-flash",
    docsUrl: "https://console.volcengine.com/ark",
    guideUrl: "https://www.volcengine.com/docs/82379",
    steps: [
      "登录火山引擎火山方舟控制台并开通模型或 Coding Plan",
      "在 API Key 管理页面创建密钥",
      "回到设置页选择火山方舟（Coding Plan）并粘贴密钥",
    ],
  },
  {
    provider: "openai-compatible",
    name: "自定义接口（本机 Ollama / 第三方中转）",
    freeQuotaSummary: "连接电脑本机 Ollama 或 LM Studio 完全免费，数据不出本机",
    estimatedCostPerScreening: "本机模型 ¥0（仅消耗本地算力）",
    recommendedModel: "qwen2.5:14b",
    docsUrl: "https://ollama.com",
    guideUrl: "https://ollama.com",
    steps: [
      "在电脑上安装 Ollama，或准备好第三方中转接口地址",
      "接口地址填如 http://localhost:11434/v1，模型名填已下载的模型",
      "本机模型无需密钥，在密钥栏随便填几个字母即可测试连接",
    ],
  },
] as const;

/** 投递看板状态中文标签 */
export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  saved: "已收藏",
  applied: "已投递",
  screening: "筛选中",
  interview: "面试中",
  offer: "已拿 Offer",
  rejected: "已结束",
};

export interface SponsorInfo {
  freePromiseTitle: string;
  freePromiseDescription: string;
  freeCapabilities: readonly string[];
  supportTitle: string;
  supportDescription: string;
  projectStoryUrl: string;
  sponsorNote: string;
}

/** 永久免费承诺与开源赞助说明单一事实来源 */
export const SPONSOR_INFO: SponsorInfo = {
  freePromiseTitle: "核心功能与全部导出永久免费",
  freePromiseDescription:
    "Easy Resume 不设会员墙、不加水印、不自动续费。在线编辑、体检、岗位匹配、投递看板与全部导出格式长期免费；AI 功能使用你自己的 API 密钥，按量直接与模型服务商结算。",
  freeCapabilities: [
    "在线简历编辑，12 套原创模板随时切换",
    "本地七维简历体检与岗位 JD 关键词匹配",
    "无水印导出 PDF、Word（DOCX）、JSON 与 Markdown",
    "多版本管理、岗位定制版对比与本地投递看板",
    "旧 PDF（含扫描件识别）与纯文本一键导入",
  ],
  supportTitle: "开源项目与社区支持",
  supportDescription:
    "如果这份工具帮到了你的求职，欢迎分享给正在找工作的朋友、反馈使用问题，或在项目主页查看开发计划与赞助方式。",
  projectStoryUrl: "https://summer2077.com/projects/easy-resume/",
  sponsorNote:
    "赞助仅用于承担服务器与域名费用，基础功能与导出格式永久免费。",
};
