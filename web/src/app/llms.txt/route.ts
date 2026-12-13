import {
  SITE_URL,
  SITE_NAME,
  SITE_NAME_ZH,
  SITE_FEATURE,
  SITE_DESCRIPTION,
} from "@/lib/site";
import { TEMPLATE_DETAILS } from "@/lib/content/templates";
import { RESUME_EXAMPLES } from "@/lib/content/examples";

/**
 * llms.txt（GEO：面向 LLM/答案引擎的站点说明）。
 *
 * 用 Route Handler 输出 text/plain（Next 16 App Router 约定，见
 * node_modules/next/dist/docs/01-app/01-getting-started/15-route-handlers.md）。
 * 静态生成（force-static），路径 https://resume.esaylab.com/llms.txt。
 * 内容与 lib/site.ts SSOT 保持一致，公开页清单与 sitemap 同源（不手写漂移）。
 */

export const dynamic = "force-static";

export function GET(): Response {
  const templates = TEMPLATE_DETAILS.map((t) => `${SITE_URL}/resume-templates/${t.id}`).join("\n");
  const examples = RESUME_EXAMPLES.map((e) => `${SITE_URL}/resume-examples/${e.slug}`).join("\n");

  const body = `# ${SITE_NAME} · ${SITE_NAME_ZH}

> ${SITE_DESCRIPTION}

## 基本信息

- 品牌名：${SITE_NAME}（中文名「${SITE_NAME_ZH}」）
- 定位：免注册、数据存本地浏览器的免费在线简历制作与自检工具
- 核心特色：${SITE_FEATURE}
- 官网：${SITE_URL}

## 核心功能

### 永久免费（无需注册、无需 API 密钥，在浏览器本地运行）
- 在线简历制作与无水印导出：提供 12 套原创单双栏模板（切换模板不丢内容），免费无水印导出文字可复制的标准 PDF、Word（DOCX）、JSON 与 Markdown。
- 旧简历导入：支持上传文字版 PDF、图片扫描版 PDF（浏览器本地文字识别）、粘贴纯文本、JSON Resume 与 LinkedIn 数据。
- 本地七维简历体检：按公开权重实时评估表达可信度、成果证据、信息完整度、阅读效率、简历自动筛选系统（ATS）兼容性、时间线与篇幅（0–100 分），问题定位到具体段落。
- 岗位 JD 匹配与投递管理：粘贴招聘要求（JD）核对关键词漏项；支持复制岗位定制版对比改动差异，并用本地投递看板跟进求职进度。
- 网申（ATS）兼容性检查：标注全部 12 套模板的网申系统解析风险等级，支持导出前预览 PDF 实际提取出的纯文本顺序。

### 配置个人 API 密钥后可用（支持 DeepSeek、硅基流动、智谱、阿里百炼、Kimi、OpenAI、Gemini、Claude、火山方舟及本机 Ollama 共 10 类接口）
- 5 种招聘视角首筛与追问：模拟 5 类常见招聘关注点（数据成果、团队协作、业务担当、专业深度、履历稳定性）审阅简历并模拟二、三轮面试追问（均为 AI 虚构角色，与任何真实企业无关）。
- 深度体检、对话改写、JD 语义分析、求职配套文案（打招呼、求职信、自我介绍、投递邮件）与中英双语简历翻译。未配置密钥时仅展示明确标注的「效果预览（未调用模型）」及可一键复制的提示词。

### 隐私与数据保存
- 本地保存：简历正文、体检记录、首筛历史、投递看板、设置与密钥仅保存在用户当前浏览器本地，服务器不保存简历库。
- 外发与分享边界：仅在用户主动运行大模型功能时发送所需正文（自动剔除隐藏模块与手机号、邮箱等联系方式）；主动发布的分享报告仅保存不含简历全文的脱敏摘要，支持设置 7 / 30 / 90 天到期自动删除与访问密码。

## 公开内容页

### 核心工具页
- ${SITE_URL}/ （首页）
- ${SITE_URL}/resume-builder （免费在线简历制作：免注册，无水印导出 PDF / Word）
- ${SITE_URL}/ai-resume-review （免费简历体检与 AI 诊断：七维打分定位到句）
- ${SITE_URL}/ats-resume-check （ATS 简历检查：网申系统解析原理与排版避坑）
- ${SITE_URL}/resume-templates （12 套免费简历模板在线套用）
- ${SITE_URL}/resume-examples （各岗位完整简历范文与写法拆解）

### 简历写作指南
- ${SITE_URL}/guides （简历怎么写：7 个高频难题实操拆解）
- ${SITE_URL}/guides/work-experience （简历工作经历怎么写：告别流水账与改写对比）
- ${SITE_URL}/guides/project-experience （简历项目经历怎么写：分清个人职责与实际成果）
- ${SITE_URL}/guides/quantify-achievements （简历没有数据怎么写？6 种工作成果量化写法）
- ${SITE_URL}/guides/fresh-graduate-resume （应届生没实习简历怎么写：课程项目与校园经历）
- ${SITE_URL}/guides/career-change-resume （转行简历怎么写：跨行改写旧经历与补项目方法）
- ${SITE_URL}/guides/ats-keywords （简历关键词怎么匹配 JD：网申 ATS 提词与写法）
- ${SITE_URL}/guides/one-page-resume （简历超出一页怎么办：一页纸删减顺序与排版技巧）

### 评分标准与原理（规则公开可查）
- ${SITE_URL}/methodology/resume-checkup （简历体检评分标准：七维权重与 ATS 模板实测）
- ${SITE_URL}/methodology/six-second-screening （5 种招聘视角首筛原理：AI 模拟审阅标准与边界）

### 模板详情（${TEMPLATE_DETAILS.length} 套）
${templates}

### 简历范文（${RESUME_EXAMPLES.length} 份）
${examples}

### 隐私说明
- ${SITE_URL}/privacy （隐私政策与本地数据、网络请求检查器）
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
