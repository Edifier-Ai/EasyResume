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
    a: `基础功能与全部导出永久免费、无水印、不自动续费。在线编辑、12 套模板、本地七维体检、岗位 JD 匹配、旧简历导入、本地投递看板以及 PDF / Word（DOCX）/ JSON / Markdown 导出均无需注册即可使用。仅 ${KEY_REQUIRED_FEATURES.length} 项大模型功能需要填写${API_KEY_FIRST_MENTION}：${KEY_FEATURE_LIST_TEXT}。未填密钥时展示${PREVIEW_MODE_LABEL}，也可一键复制提示词去常用 AI 工具继续修改。`,
  },
  {
    q: "我的简历数据存在哪里？安全吗？",
    a: "简历正文与投递记录默认保存在你当前浏览器本地，本站不设云端简历库。只有你主动点击发布的分享报告会在服务器暂存（不含简历全文），可设 7 / 30 / 90 天有效期与访问密码，到期自动删除。仅在你点击运行 AI 功能时才会发送所需正文，发送前自动剔除隐藏项与手机号、邮箱等联系方式。匿名统计默认只记录新建、导出等基础功能使用次数，不含任何简历内容与个人信息，可在设置或隐私页随时关闭并核对。",
  },
  {
    q: "支持导出哪些格式？",
    a: "支持免费无水印导出 PDF（文字可直接选中复制，方便简历自动筛选系统 ATS 识别）、Word（DOCX）、JSON（完整备份，可随时恢复）与 Markdown。导出前还可一键预览网申系统实际读到的纯文本顺序。",
  },
  {
    q: "5 种招聘视角是真人吗？",
    a: "均为按常见招聘侧重点（业务数据、团队协作、主动担当、专业深度、履历稳定性）设计的 AI 模拟角色，与任何真实企业或个人无关，结论供投递前自查参考。",
  },
  {
    q: "有几套模板？应届生和官网网申怎么选？",
    a: "共 12 套原创模板，每套均标明网申 ATS 解析风险等级（低风险·推荐 / 中风险 / 高风险）。应届生校招与企业官网网申优先选「经典单栏」；投国企、事业单位可选「典雅」（宋体居中）；直接发给 HR 或带去现场面试可选「现代双栏」「侧边栏」或「时间线」。中途换模板不会丢失任何内容，支持微调字号间距与证件照裁剪换底。",
  },
];

export function Faq() {
  return (
    <section id="faq" className="border-t border-border/80">
      <div className="mx-auto max-w-3xl px-4 py-16 sm:py-24">
        {/* FAQPage JSON-LD：富摘要（与 SSR 文本一致，mainEntity 由 FAQS 生成） */}
        <JsonLd data={faqPageJsonLd(FAQS)} />
        <div className="animate-enter-fade-up text-center">
          <p className="text-xs font-semibold tracking-wider text-primary">常见疑问</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">常见问题</h2>
        </div>
        <FaqList faqs={FAQS} />
      </div>
    </section>
  );
}
