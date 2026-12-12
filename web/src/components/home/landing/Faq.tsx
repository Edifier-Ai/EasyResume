import { FaqList } from "./FaqList";
import { JsonLd, faqPageJsonLd } from "@/lib/jsonld";

/**
 * 常见问题（P0 §性能基线）。
 * FAQ 数据与区块标题在此 Server Component 中 SSR 进 HTML（可索引、利于 FAQ 富摘要）；
 * 仅「手风琴折叠」这一交互抽成客户端岛（FaqList）。
 */

export const FAQS: { q: string; a: string }[] = [
  {
    q: "Easy Resume 收费吗？",
    a: "编辑排版、12 套模板、本地七维体检、JD 关键词匹配、PDF/OCR 导入以及 PDF/JSON/Markdown 导出全部开箱免费，无需注册或密钥。真实 AI 首筛、HR 二/三轮追问、深度体检与对话改写需要配置个人 API 密钥；未配置时仅展示明确标注的效果预览。",
  },
  {
    q: "我的简历数据存在哪里？安全吗？",
    a: "简历全部存在你当前浏览器的本地存储中，我们不建云端简历库。唯一例外是你主动生成的分享报告，会在服务端脱敏暂存 30 天后自动删除。只有主动运行真实 AI 时才会外发任务所需正文，发送前会自动剥离隐藏项和联系方式；你随时可在内置「网络请求检查器」里核对发了什么。",
  },
  {
    q: "支持导出哪些格式？",
    a: "支持 PDF（浏览器本地渲染，文字层真实可选中、可复制，对 ATS 友好）、JSON（可随时重新导入备份）和 Markdown。导出 PDF 时默认文件名可直接拿来投递。",
  },
  {
    q: "5 种招聘视角是真人吗？",
    a: "不是真人。它们是模拟 5 种典型招聘关注点（数据结果导向、协作与产品导向、业务落地导向、技术深度导向、稳定与合规导向）的 AI 模拟角色，不代表任何真实公司或个人，结论仅供你投递前自查参考。",
  },
  {
    q: "有几套模板？可以自定义排版吗？",
    a: "共 12 套模板：经典单栏（最 ATS 友好）、现代双栏、极简、典雅（宋体居中），以及弧形/平直/深色页眉、左/右侧边栏、时间线、紧凑商务、卡片分区。其中极简为纯黑白无彩色，其余 11 套均跟随强调色。一键切换不丢内容；字号、行高、页边距、侧栏宽度、强调色、黑体/宋体都能细调，也支持上传证件照。",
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
