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
  title: "ATS 简历检查：网申系统解析原理与排版避坑",
  description:
    "简历自动筛选系统（ATS）如何解析你的 PDF 简历？本文说明网申文本提取原理、Easy Resume 的自动检查项，以及双栏文字串行、纯图标联系方式等 5 类常见解析失败案例。",
  path: "/ats-resume-check",
  ogDescription:
    "网申系统怎么读你的简历？解析原理、自动检查项与 5 类常见排版避坑清单。",
  keywords: ["ATS 简历检查", "简历自动筛选系统", "网申简历排版", "ATS 简历优化", "双栏简历网申"],
});

const FAILURES = [
  {
    title: "双栏或侧边栏文字左右串行",
    bad: "左栏写工作经历、右栏写专业技能时，部分网申系统按同一水平高度从左往右拼接文字，把公司名和技能词混进同一行，打乱经历结构。",
    fix: "官网网申统一选用单栏模板；双栏模板留给直接发 HR 邮箱或打印带去面试。",
  },
  {
    title: "用纯图标代替联系方式文字",
    bad: "电话、邮箱只放图标不写字段或把文字做成图片，解析器跳过图标后联系方式直接缺失。",
    fix: "电话、邮箱、城市保留可直接复制的文字；Easy Resume 开启联系方式图标时仍完整保留可读文本。",
  },
  {
    title: "日期格式混杂或漏写四位年份",
    bad: "同一份简历混用「2022.03」「22 年 3 月」或只写「3 月至今」，系统无法统一识别起止月份，容易误判为经历断档。",
    fix: "全文统一使用「YYYY.MM」四位年份格式，仍在职写「至今」。",
  },
  {
    title: "关键信息放进图片或页眉页脚",
    bad: "把姓名、电话塞进文档页眉，或把项目数据截图贴进简历当正文。多数网申解析器会直接忽略页眉页脚与图片区域。",
    fix: "所有文字信息写在正文主区域；证件照之外不使用图片承载经历说明。",
  },
  {
    title: "用自创标题替代通用模块名",
    bad: "把「工作经历」改成「我的征途」或「成长足迹」，系统无法匹配预设分类，导致整段工作履历归档失败。",
    fix: "使用「工作经历 / 项目经历 / 教育经历 / 专业技能 / 证书与荣誉」等标准模块标题。",
  },
];

export default function AtsResumeCheckPage() {
  const updated = getStaticRouteLastModified("/ats-resume-check");
  return (
    <div>
      <ContentHero
        badge="ATS 简历检查"
        title="ATS 简历检查：避开网申系统的排版误读"
        desc="排查双栏串行与漏读隐患"
      />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <Byline
          updated={updated}
          method={
            <>
              风险分级来自 12 套模板 PDF 文本提取实测，详见{" "}
              <Link href="/methodology/resume-checkup#ats-testing" className="text-primary hover:underline">
                模板文本提取实测
              </Link>
            </>
          }
          article={{
            title: "ATS 简历检查：避开网申系统的排版误读",
            path: "/ats-resume-check",
          }}
        />

        <Tldr>
          简历自动筛选系统（ATS）会剥离简历版式与配色，只提取纯文本并按模块标题归档信息。企业官网网申投递需满足 4 条标准：自上而下单栏排版、使用通用模块标题、PDF 文字可直接选中复制、关键信息不放进图片或页眉页脚。双栏与侧边栏模板建议仅在直接发给 HR 或现场面试时使用。
        </Tldr>

        <section className="space-y-4">
          <SectionTitle>网申系统怎么解析一份 PDF 简历</SectionTitle>
          <Prose>
            <p>
              企业招聘后台收到 PDF 简历后，会剥掉多栏布局、背景色块与装饰线条，提取出纯文本字符流，再按规则将内容切分填入「姓名、联系方式、工作经历、教育经历」等数据库字段。
            </p>
            <p>
              许多视觉精致的简历就折损在这一环：肉眼看着分区清楚的左右双栏、纯图标标签或页眉信息，提取成纯文本后可能左右串行、漏字或归错模块，在 HR 按关键词检索候选人库时因字段残缺而排在末尾。
            </p>
          </Prose>
          <div className="rounded-xl border border-border bg-muted/40 p-5">
            <p className="text-sm font-semibold">网申排版 4 条底线</p>
            <p className="mt-1 text-sm text-muted-foreground">
              自上而下单栏排版 + 通用模块标题 + 文字可直接选中复制 + 关键信息不放图片或页眉。Easy Resume 导出的 PDF 内置中文字体子集，全文可直接选中复制，避免整页变成图片导致解析器读出空白。
            </p>
          </div>
        </section>

        <section className="space-y-4">
          <SectionTitle>Easy Resume 自动检查与保障的项目</SectionTitle>
          <Prose>
            <p className="text-sm text-muted-foreground">
              以下为编辑器本地体检自动覆盖的检测项与 PDF 导出保障（时间线圆点等轻微装饰符号的影响已在各模板详情页单独标明）：
            </p>
          </Prose>
          <ul className="grid gap-3 sm:grid-cols-2">
            {[
              {
                t: "双栏模板风险预警",
                d: "自动识别「现代双栏」「左侧边栏」「右侧边栏」3 套双栏模板，提示左右栏文字串行风险，提醒网申切换为单栏模板。",
              },
              {
                t: "原生可复制文字 PDF",
                d: "浏览器本地直接排版生成 PDF，姓名、日期与经历文字均可选中复制；导出前还可打开解析预览核对纯文本读取顺序。",
              },
              {
                t: "必填信息完整度核对",
                d: "检查姓名、求职意向、至少一种可见联系方式以及核心经历条目是否缺失。",
              },
              {
                t: "起止月份自洽核对",
                d: "检查起止时间倒挂、未来入职月份与未说明的长期职业空窗，同时兼容在读学生预计毕业月份。",
              },
              {
                t: "默认通用模块标题",
                d: "内置模块默认使用「工作经历 / 项目经历 / 教育经历 / 专业技能 / 证书与荣誉」等标准名称，便于网申系统准确归类。",
              },
              {
                t: "阅读密度与页数控制",
                d: "检查字号、行高、单段字数与估算页数，防止排版过密影响系统切分段落与 HR 扫读。",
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
          <SectionTitle>五类常见网申解析失败案例</SectionTitle>
          <div className="space-y-4">
            {FAILURES.map((f, i) => (
              <div key={f.title} className="rounded-xl border border-border bg-card p-5">
                <p className="font-semibold">
                  <span className="mr-2 font-mono text-sm text-muted-foreground">
                    {String(i + 1).padStart(2, "0")}
                  </span>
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
              <FileText className="size-4 text-primary" /> 按投递渠道选模板
            </span>
          </SubTitle>
          <p className="text-sm text-muted-foreground">
            企业官网与招聘平台网申：优先选「经典单栏 / 极简 / 紧凑商务」等单栏低风险模板。直接发 HR 邮箱、猎头沟通或现场面试：可选双栏或侧边栏模板提升版面辨识度。12 套模板的实测结果见
            <Link href="/resume-templates" className="text-primary hover:underline"> 简历模板总览</Link>，
            测试样本与提取对比见
            <Link href="/methodology/resume-checkup#ats-testing" className="text-primary hover:underline"> 模板文本提取实测</Link>。
          </p>
        </section>

        <ContentCta title="免费检查简历的网申 ATS 兼容性" />

        <RelatedLinks
          links={[
            { href: "/resume-templates", label: "12 套免费简历模板与 ATS 风险分级" },
            { href: "/guides/ats-keywords", label: "简历关键词怎么匹配岗位 JD" },
            { href: "/ai-resume-review", label: "免费本地七维简历体检" },
            { href: "/methodology/resume-checkup#ats-testing", label: "模板文本提取实测方法" },
          ]}
        />
      </div>
    </div>
  );
}
