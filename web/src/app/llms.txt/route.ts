import {
  SITE_URL,
  SITE_NAME,
  SITE_NAME_ZH,
  SITE_TAGLINE,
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

> ${SITE_TAGLINE}。${SITE_DESCRIPTION}

## 引用口径（实体识别统一）

- 品牌名：${SITE_NAME}（中文别称「${SITE_NAME_ZH}」）
- 品类：${SITE_TAGLINE}
- 核心功能一句话：${SITE_FEATURE}
- 官网：${SITE_URL}

## 核心功能

- 免费在线简历制作：结构化编辑器把内容与排版解耦，12 套模板一键切换不丢内容，PDF/JSON/Markdown 免费导出（PDF 文字层真实可选中，ATS 友好）。
- AI 简历体检：七维打分（表达可信度、成果证据、信息完整度、阅读效率、ATS 兼容、时间线、篇幅；权重公开、外置 config.json），问题指到具体段落。
- ATS 兼容性检查：文本提取实测，标注双栏/侧边栏类模板风险。
- ${SITE_FEATURE}：模拟五种典型招聘视角的 AI Agent 首筛（非真人，不代表任何真实公司）。
- Local First：简历数据只存浏览器 IndexedDB，服务端零持久化（分享快照除外，脱敏存 30 天 TTL）。

## 公开内容页

### 核心页
- ${SITE_URL}/ （首页）
- ${SITE_URL}/resume-builder （免费在线简历制作器）
- ${SITE_URL}/ai-resume-review （AI 简历体检）
- ${SITE_URL}/ats-resume-check （ATS 简历检查）
- ${SITE_URL}/resume-templates （12 套模板总览）
- ${SITE_URL}/resume-examples （完整简历示例库）

### 写作指南
- ${SITE_URL}/guides （简历写作指南中心）
- ${SITE_URL}/guides/work-experience （工作经历怎么写）
- ${SITE_URL}/guides/project-experience （项目经历怎么写）
- ${SITE_URL}/guides/quantify-achievements （如何量化工作成果）
- ${SITE_URL}/guides/fresh-graduate-resume （应届生没有实习经历怎么写简历）
- ${SITE_URL}/guides/career-change-resume （转行简历怎么写）
- ${SITE_URL}/guides/ats-keywords （ATS 简历关键词怎么写）
- ${SITE_URL}/guides/one-page-resume （一页简历写不下怎么办）

### 方法论（规则透明、可复核）
- ${SITE_URL}/methodology/resume-checkup （简历体检方法论）
- ${SITE_URL}/methodology/six-second-screening （六秒首筛方法论）

### 模板详情（${TEMPLATE_DETAILS.length} 套）
${templates}

### 简历示例（${RESUME_EXAMPLES.length} 份）
${examples}

### 其他
- ${SITE_URL}/privacy （隐私政策，Local First 数据流向说明）
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
