import Link from "next/link";
import { ScanLine, XCircle, CheckCircle2, FileText } from "lucide-react";
import { seoPage } from "@/lib/seo";
import {
  ContentHero,
  SectionTitle,
  SubTitle,
  Prose,
  Byline,
  Tldr,
  ContentCta,
  RelatedLinks,
} from "@/components/content/ContentPage";
import { getStaticRouteLastModified } from "@/lib/site";

export const metadata = seoPage({
  title: "ATS 简历检查：原理、检测项与常见失败案例",
  description:
    "ATS（求职者追踪系统）如何解析你的简历？本文讲清 ATS 文本提取原理、Easy Resume 的自动体检覆盖项，以及双栏排版、图片文字等导致简历被误读的常见失败案例。",
  path: "/ats-resume-check",
  ogDescription:
    "ATS 怎么读你的简历？原理 + 真实检测项 + 常见失败案例，帮你避开简历被机器误读的坑。",
  keywords: ["ATS", "ATS 简历", "ATS 优化", "简历 ATS 检查", "求职者追踪系统"],
});

const FAILURES = [
  {
    title: "双栏/侧边栏被交错提取",
    bad: "左栏写经历、右栏写技能——部分 ATS 按「行」从左到右读，把公司名和技能词拼到同一行，经历结构被打乱。",
    fix: "网申统一改用经典单栏；双栏仅用于人对人发送的 PDF。",
  },
  {
    title: "用图标代替文字标签",
    bad: "电话、邮箱只画一个图标，不写文字。很多 ATS 不读图标，联系方式直接丢失。",
    fix: "关键字段（电话/邮箱/地点）保留文字，图标仅作装饰；Easy Resume 的图标模式会保留可读文本层。",
  },
  {
    title: "日期格式不统一或缺年份",
    bad: "一会写「2022.03」一会写「22年3月」，或只写「3月至今」。ATS 无法归一化时间，可能判为经历断层。",
    fix: "统一用「YYYY.MM」格式，起止都写全年份；至今留空或写「至今」。",
  },
  {
    title: "把关键信息塞进图片/页眉页脚",
    bad: "姓名、电话放在页眉，或把项目截图当正文。多数 ATS 跳过页眉页脚与图片。",
    fix: "关键信息放正文主区；图片仅作补充，不承载文字信息。",
  },
  {
    title: "用生僻词替代标准模块名",
    bad: "把「工作经历」写成「我的征途」。ATS 靠标准模块名归区，识别不了就会错配。",
    fix: "用「工作经历/项目经历/教育经历/技能」等标准标题；Easy Resume 模板默认采用标准命名。",
  },
];

export default function AtsResumeCheckPage() {
  const updated = getStaticRouteLastModified("/ats-resume-check");
  return (
    <div>
      <ContentHero
        badge="ATS 简历检查"
        title="ATS 简历检查：让机器先读懂，才轮到人"
        desc="很多简历不是被 HR 刷掉的，而是投进网申系统后文本提取错位，导致机器根本没正确归档你的经历。"
      />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <Byline
          updated={updated}
          method={
            <>
              风险分级来自 12 套模板 PDF 文本提取实测，见{" "}
              <Link href="/methodology/resume-checkup#ats-testing" className="text-primary hover:underline">
                文本提取实测方法
              </Link>
            </>
          }
          article={{ title: "ATS 简历检查：让机器先读懂，才轮到人", path: "/ats-resume-check" }}
        />

        <Tldr>
          ATS 会先剥掉排版只提纯文本，再按模块名归位——因此「单栏线性结构 + 标准模块名 +
          真实可选中文字层 + 关键信息不放图片」是投递网申的底线。网申优先单栏，双栏仅用于人对人发送。
        </Tldr>

        <section className="space-y-4">
          <SectionTitle>ATS 是怎么「读」简历的</SectionTitle>
          <Prose>
            <p>
              ATS（求职者追踪系统）收到你的 PDF 后，第一步不是「看」，而是
              <strong>提取纯文本</strong>：把排版、配色、图片全部剥掉，只留文字，
              再按规则把文字归到「姓名 / 联系方式 / 工作经历 / 教育」等字段里。
            </p>
            <p>
              问题就出在这一步：<strong>你眼里清晰的排版，机器眼里可能是一团乱序的文字。</strong>
              双栏、图标、页眉、图片里的文字，都可能被漏读或错配。简历先过机器这一关，
              才会被送到真人面前。
            </p>
          </Prose>
          <div className="rounded-xl border border-border bg-muted/40 p-5">
            <p className="text-sm font-semibold">一句话记住</p>
            <p className="mt-1 text-sm text-muted-foreground">
              ATS 友好 = 单栏线性结构 + 标准模块名 + 文字层真实可选中 + 关键信息不放图片/页眉。
              Easy Resume 导出的 PDF 文字层是真实可选中的文字，天然避免「整页图片型简历」。
            </p>
          </div>
        </section>

        <section className="space-y-4">
          <SectionTitle>Easy Resume 实际会帮你查哪些项目</SectionTitle>
          <Prose>
            <p className="text-sm text-muted-foreground">
              以下如实列出本地引擎会自动检测的维度与导出保障（时间线模板等装饰性提醒则在模板详情页与实测表中标注）：
            </p>
          </Prose>
          <ul className="grid gap-3 sm:grid-cols-2">
            {[
              {
                t: "ATS 维度：双栏模板自动预警",
                d: "引擎直接识别「现代双栏」「左侧边栏」「右侧边栏」3 套双栏模板，提示左右栏交错提取风险并建议网申改用单栏。",
              },
              {
                t: "导出保障：真实 PDF 文字层",
                d: "客户端原生排版导出 PDF，内置中文字体子集，保证姓名、日期、经历均可直接选中复制，非截图拼图。",
              },
              {
                t: "信息完整度维度：关键字段检查",
                d: "自动检查姓名、求职意向、至少一种可见联系方式以及核心经历条目是否缺失。",
              },
              {
                t: "时间线维度：日期自洽检查",
                d: "核对起止时间倒挂、未来入职日期与超过阈值且未说明的职业空窗（并兼容在读学生预计毕业时间）。",
              },
              {
                t: "结构默认：标准模块命名",
                d: "内置默认模块标题采用「工作经历 / 项目经历 / 教育经历 / 专业技能」等常规名称，方便招聘系统归类。",
              },
              {
                t: "阅读效率与篇幅维度",
                d: "检查字号、行高、单段密度与估算页数，避免排得过密或过长影响机器分段与 HR 扫读。",
              },
            ].map((c) => (
              <li key={c.t} className="rounded-xl border border-border bg-card p-4">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <ScanLine className="size-4 text-primary" /> {c.t}
                </p>
                <p className="mt-1.5 text-sm text-muted-foreground">{c.d}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-4">
          <SectionTitle>五个最常见的失败案例</SectionTitle>
          <div className="space-y-4">
            {FAILURES.map((f, i) => (
              <div key={f.title} className="rounded-xl border border-border bg-card p-5">
                <p className="font-semibold">
                  <span className="mr-2 font-mono text-sm text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                  {f.title}
                </p>
                <p className="mt-2 flex items-start gap-2 text-sm text-muted-foreground">
                  <XCircle className="mt-0.5 size-4 shrink-0 text-red-400" />
                  {f.bad}
                </p>
                <p className="mt-2 flex items-start gap-2 text-sm text-foreground/90">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                  {f.fix}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3 rounded-xl border border-border bg-muted/40 p-5">
          <SubTitle>
            <span className="inline-flex items-center gap-2">
              <FileText className="size-4 text-primary" /> 选模板时怎么权衡
            </span>
          </SubTitle>
          <p className="text-sm text-muted-foreground">
            网申走 ATS：优先「经典单栏 / 极简 / 紧凑商务」这类单栏模板（低风险）。
            人对人传递（发 HR 微信、现场面试）：可以用双栏/侧边栏换设计感。
            每套模板的实测 ATS 风险，见
            <Link href="/resume-templates" className="text-primary hover:underline"> 模板总览</Link>；
            实测过程见
            <Link href="/methodology/resume-checkup#ats-testing" className="text-primary hover:underline"> 文本提取实测方法</Link>。
          </p>
        </section>

        <ContentCta
          title="免费检查你的简历 ATS 兼容性"
          desc="本地七维体检、ATS 双栏检测与文字层预览永久免费，无需注册；配置个人 API 密钥（API Key）后可开启 5 种招聘视角首筛。"
        />

        <RelatedLinks
          links={[
            { href: "/resume-templates", label: "12 套模板的 ATS 风险实测" },
            { href: "/ai-resume-review", label: "本地七维简历体检" },
            { href: "/methodology/resume-checkup#ats-testing", label: "体检方法论与文本提取实测" },
            { href: "/resume-builder", label: "免费在线简历制作器" },
          ]}
        />
      </div>
    </div>
  );
}
