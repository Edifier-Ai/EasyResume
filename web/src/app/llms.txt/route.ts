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

### 开箱免费可用（无需注册、无需 API 密钥，全部在浏览器本地运行）
- 结构化简历编辑：12 套模板一键切换不丢内容（极简为纯黑白无彩色，其余 11 套跟随强调色），PDF/JSON/Markdown 导出（PDF 文字层真实可选中）。
- 旧简历导入：支持粘贴纯文本、PDF 文本提取 + 扫描件本地 OCR 兜底，以及 JSON 备份恢复。
- 本地七维体检：按公开权重（config.json）评估表达可信度、成果证据、信息完整度、阅读效率、ATS 兼容、时间线与篇幅，问题定位到具体段落。
- JD 关键词匹配：对照目标岗位描述按词边界与同义词提取关键词覆盖度。
- ATS 兼容性检查：自动识别 3 套双栏模板（现代双栏、左侧边栏、右侧边栏）的交错提取风险，并提供 12 套模板的 PDF 文本提取实测风险等级。

### 配置个人 API 密钥后可用（未配置时仅展示明确标注的效果预览）
- ${SITE_FEATURE}：5 个模拟不同招聘关注点的 AI 角色并行扫读（非真人，不代表任何真实公司），并支持 HR 二/三轮面试式追问。
- 深度体检、JD 语义分析、对话式简历改写与单条经历润色（外发前自动剥离隐藏字段与联系方式，支持词级差异对比与一键撤销）。

### 隐私边界
- 隐私优先（Local First）：简历、首筛历史、追问记录、设置与密钥仅保存在浏览器本地；服务端零简历持久化（主动生成的分享快照除外，脱敏存储 30 天自动删除）。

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
