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
    a: "编辑、规则体检、JD 关键词匹配和 OCR 不需要注册或 API。真实 AI 首筛、深度体检、对话改写与语义分析需要在设置里配置自己的 API；无 Key 时只展示明确标注的功能预览。",
  },
  {
    q: "我的简历数据存在哪里？安全吗？",
    a: "简历全部存在你浏览器的 IndexedDB 里，我们不保存你的简历。唯一例外：你主动生成的分享报告会在服务端脱敏暂存 30 天后自动删除。只有主动运行真实 AI 时才发送任务所需内容，首筛与深度分析可能发送完整简历；预设模型通过无状态代理调用；你还可以用内置的网络请求检查器，亲眼确认每次 AI 调用发了什么。",
  },
  {
    q: "支持导出哪些格式？",
    a: "PDF（客户端渲染，文字层为真实可选中、可复制的文字，ATS 友好）、JSON（可随时重新导入）、Markdown。PDF 默认文件名是「姓名-简历.pdf」，拿来即投。",
  },
  {
    q: "5 位「大厂 HR」是真人吗？",
    a: "不是真人。它们是模拟五种典型招聘视角（互联网数据导向、协作导向、业务导向、外企深度导向、体制内稳定导向）的 AI Agent，基于对真实筛选流程的抽象而成，不代表任何真实公司或个人，结论仅供你参考与自查。",
  },
  {
    q: "有几套模板？可以自定义排版吗？",
    a: "12 套：经典单栏（最 ATS 友好）、现代双栏、极简、典雅（宋体），以及弧形/平直/深色页眉、左/右侧边栏、时间线、紧凑商务、卡片分区，全部跟随强调色。一键切换不丢内容；字号、行高、页边距、侧栏宽度、强调色、黑体/宋体都能细调，还能上传证件照。",
  },
];

export function Faq() {
  return (
    <section id="faq" className="mx-auto max-w-3xl px-4 py-16 sm:py-20">
      {/* FAQPage JSON-LD：富摘要（与 SSR 文本一致，mainEntity 由 FAQS 生成） */}
      <JsonLd data={faqPageJsonLd(FAQS)} />
      <div className="animate-enter-fade-up text-center">
        <h2 className="text-3xl font-bold tracking-tight">常见问题</h2>
        <p className="mt-3 text-muted-foreground">关于免费、隐私和模板，你可能想问的。</p>
      </div>
      <FaqList faqs={FAQS} />
    </section>
  );
}
