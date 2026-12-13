import { FaqList } from "./FaqList";
import { JsonLd, faqPageJsonLd } from "@/lib/jsonld";
import {
  API_KEY_FIRST_MENTION,
  KEY_REQUIRED_FEATURES,
  PREVIEW_MODE_LABEL,
} from "@/lib/copy";

const KEY_FEATURE_LIST_TEXT = KEY_REQUIRED_FEATURES.map((f) => f.name).join("、");

/**
 * 常见问题（P0 §性能基线）。
 * FAQ 数据与区块标题在此 Server Component 中 SSR 进 HTML（可索引、利于 FAQ 富摘要）；
 * 仅「手风琴折叠」这一交互抽成客户端岛（FaqList）。
 */

export const FAQS: { q: string; a: string }[] = [
  {
    q: "Easy Resume 收费吗？",
    a: `核心功能与全部导出永久免费、无水印、永不自动续费。在线编辑、12 套模板、本地七维体检、JD 关键词匹配、旧简历导入、本地投递看板以及 PDF / DOCX / JSON / Markdown 导出全部开箱可用，无需注册。仅 ${KEY_REQUIRED_FEATURES.length} 项大模型功能需要配置${API_KEY_FIRST_MENTION}：${KEY_FEATURE_LIST_TEXT}。未配置密钥时展示${PREVIEW_MODE_LABEL}，也支持一键复制提示词到外部 AI 工具继续打磨。`,
  },
  {
    q: "我的简历数据存在哪里？安全吗？",
    a: "简历与投递记录默认保存在你当前浏览器本机，不建立云端简历库。只有你主动生成的脱敏分享报告会在服务端暂存，支持设置 7 / 30 / 90 天有效期与访问密码，到期自动删除。仅主动启用大模型功能时会外发任务所需正文，发送前自动剥离隐藏项与联系方式。工作台默认开启可随时关闭的匿名纯计数事件统计，仅统计功能使用次数，不含任何简历内容与个人信息。以上记录均可在隐私页的网络请求检查器随时核对。",
  },
  {
    q: "支持导出哪些格式？",
    a: "支持 PDF（浏览器本地渲染，文字层真实可选中与复制，对 ATS 友好）、Word（DOCX）、JSON（可随时重新导入备份）与 Markdown，全部免费且无水印。导出前还可查看 ATS 实际读取的文字层预览。",
  },
  {
    q: "5 种招聘视角是真人吗？",
    a: "它们是模拟 5 种常见招聘关注点（数据结果导向、协作与产品导向、业务落地导向、技术深度导向、稳定与合规导向）的 AI 模拟角色，与任何真实公司或个人无关。5 种招聘视角首筛结论仅供投递前自查参考。",
  },
  {
    q: "有几套模板？怎么选更适合应届生与网申？",
    a: "共 12 套模板，均标注了 ATS 风险等级（低风险·推荐 / 中风险 / 高风险）：经典单栏（应届生与通用网申首选）、极简、典雅（宋体居中）、弧形/平直/深色页眉、紧凑商务、卡片模块，以及现代双栏、时间线、左/右侧边栏。除极简为纯黑白无彩色外，其余 11 套均跟随强调色。切换模板保留全部内容，并支持证件照裁剪换底与细粒度排版调节。",
  },
];

export function Faq() {
  return (
    <section id="faq" className="mx-auto max-w-3xl px-4 py-16 sm:py-20">
      {/* FAQPage JSON-LD：富摘要（与 SSR 文本一致，mainEntity 由 FAQS 生成） */}
      <JsonLd data={faqPageJsonLd(FAQS)} />
      <div className="animate-enter-fade-up text-center">
        <h2 className="text-3xl font-bold tracking-tight">常见问题</h2>
      </div>
      <FaqList faqs={FAQS} />
    </section>
  );
}
