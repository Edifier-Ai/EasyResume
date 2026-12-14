"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileUp,
  Loader2,
  Lock,
  Target,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { analyzeJdMatch, type JdMatchResult } from "@/lib/checkup/jdMatch";
import { extractPdfText } from "@/lib/pdfExtract";
import { createContentItem, createResume, createSection } from "@/lib/schema";
import { trackWorkspaceEvent } from "@/lib/workspaceEvents";
import type { Resume } from "@/lib/types";

const JD_SAMPLES = [
  {
    id: "fe",
    label: "前端开发样例",
    resume:
      "3 年前端开发经验，熟练使用 React、TypeScript 与 Next.js。主导电商下单链路性能优化，首屏加载耗时由 3.2s 降至 1.1s；搭建 40+ 组件的企业级组件库，使用 Git 与 Vite 提升构建速度。",
    jd: "岗位职责：负责核心 Web 应用前端架构设计与性能优化。\n任职要求：\n1. 熟练掌握 TypeScript、React、Next.js 及 TailwindCSS；\n2. 具备前端工程化经验，熟悉 Vite 或 Webpack 构建调优；\n3. 熟悉自动化测试（Playwright / Vitest）与 CI/CD 流程者优先；\n4. 了解 Node.js 服务端渲染（SSR）与接口性能排查。",
  },
  {
    id: "pm",
    label: "产品经理样例",
    resume:
      "4 年 B 端产品经理经验，负责 CRM 与数据看板产品线。完成 200+ 客户需求调研，编写 PRD 原型并推进研发交付；上线客户分层功能后线索转化率提升 22%，年续约率提高 9 个百分点。",
    jd: "岗位职责：负责企业级 SaaS 产品规划、需求分析与版本迭代。\n任职要求：\n1. 熟练编写 PRD、原型设计（Figma / Axure）并主导跨部门协作；\n2. 具备 SQL 数据分析与 AB测试 能力，能用漏斗分析定位转化瓶颈；\n3. 熟悉 CRM 或供应链业务场景，关注续费率与客户成功指标。",
  },
  {
    id: "ops",
    label: "内容运营样例",
    resume:
      "2 年新媒体与用户运营经验，独立运营小红书与公众号账号，半年粉丝增长 6.5 万。策划老带新裂变活动带来 4.2 万新增注册，优化首周留存引导后次日留存提升至 41%。",
    jd: "岗位职责：负责小红书与知乎渠道的内容运营、SEO 关键词布局与达人投放。\n任职要求：\n1. 熟悉新媒体运营、活动策划与私域运营打法；\n2. 具备数据分析能力，能独立追踪曝光、转化率与 ROI；\n3. 有冷启动增长与裂变活动经验，擅长撰写高收藏图文。",
  },
] as const;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildTempResume(text: string): Resume {
  const resume = createResume("classic");
  resume.basics.summary = text.slice(0, 300);
  const html = text
    .split(/\n+/)
    .filter((line) => line.trim())
    .map((line) => `<p>${escapeHtml(line.trim())}</p>`)
    .join("");
  resume.sections = [
    createSection("work", {
      items: [createContentItem({ heading: "经历正文", text: html })],
    }),
  ];
  return resume;
}

export function JdKeywordMatchClient() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [resumeText, setResumeText] = useState("");
  const [jdText, setJdText] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<JdMatchResult | null>(null);

  const runMatch = (nextResume: string, nextJd: string) => {
    setError(null);
    if (nextResume.trim().length < 15 || nextJd.trim().length < 15) {
      setError("请同时提供简历内容与目标岗位 JD（各至少 15 字）。");
      return;
    }
    const matched = analyzeJdMatch(nextJd.trim(), buildTempResume(nextResume.trim()));
    if (!matched) {
      setError("未能从目标 JD 中提取出有效技能词，请粘贴更完整的岗位职责与任职要求。");
      return;
    }
    setResult(matched);
    void trackWorkspaceEvent("tool_jd_matched");
  };

  const handleUploadPdf = async (file: File) => {
    setError(null);
    setExtracting(true);
    try {
      const text = await extractPdfText(file);
      if (text.replace(/\s+/g, "").length < 20) {
        setError("未能读取该 PDF 文字层，可能是图片扫描件；请改用粘贴正文或在工作台 OCR 导入。");
        return;
      }
      setResumeText(text);
      if (jdText.trim().length >= 15) {
        runMatch(text, jdText);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "读取 PDF 失败，请改用粘贴文本。");
    } finally {
      setExtracting(false);
    }
  };

  const handleOpenEditor = () => {
    if (resumeText.trim()) {
      try {
        window.sessionStorage.setItem("er:pending-try-text", resumeText.trim());
      } catch {
        // ignore
      }
      router.push("/dashboard?from=try");
      return;
    }
    router.push("/dashboard");
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">粘贴简历与目标岗位 JD，立刻核对关键词覆盖度</p>
          <div className="flex flex-wrap gap-1.5">
            {JD_SAMPLES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => {
                  setResumeText(sample.resume);
                  setJdText(sample.jd);
                  runMatch(sample.resume, sample.jd);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
              >
                <Wand2 className="size-3" aria-hidden /> {sample.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="jd-tool-resume" className="text-xs font-semibold text-foreground">
                1. 你的简历内容
              </label>
              <input
                ref={fileRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleUploadPdf(file);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                disabled={extracting}
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                {extracting ? (
                  <>
                    <Loader2 className="size-3 animate-spin" /> 读取中…
                  </>
                ) : (
                  <>
                    <FileUp className="size-3" /> 上传 PDF 提取
                  </>
                )}
              </button>
            </div>
            <Textarea
              id="jd-tool-resume"
              rows={8}
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              placeholder="粘贴你的自我评价、工作经历、项目经历与专业技能…"
              className="resize-y text-sm leading-relaxed"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="jd-tool-jd" className="block text-xs font-semibold text-foreground">
              2. 目标岗位招聘要求（JD）
            </label>
            <Textarea
              id="jd-tool-jd"
              rows={8}
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              placeholder="从招聘网站复制完整的「岗位职责」与「任职要求」粘贴至此…"
              className="resize-y text-sm leading-relaxed"
            />
          </div>
        </div>

        {error && <p className="mt-3 text-xs text-destructive">{error}</p>}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Lock className="size-3" aria-hidden />
            词表与同义词归一化全部在本地浏览器运行，不上传文本；
            <Link href="/guides/ats-keywords" className="text-primary hover:underline">
              查看关键词写法指南
            </Link>
          </p>
          <Button type="button" onClick={() => runMatch(resumeText, jdText)} className="px-6">
            <Target className="size-4" /> 开始匹配关键词
          </Button>
        </div>
      </div>

      {result && (
        <div className="space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
            <div>
              <p className="text-xs text-muted-foreground">岗位关键词匹配度</p>
              <p className="mt-1 font-mono text-3xl font-bold text-primary">
                {result.score}
                <span className="text-base font-normal text-muted-foreground"> / 100</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-3 text-xs">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-3 py-1 font-medium text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="size-3.5" /> 已命中 {result.matched.length} 个词
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-3 py-1 font-medium text-amber-700 dark:text-amber-300">
                <AlertTriangle className="size-3.5" /> 待核对缺失 {result.missing.length} 个词
              </span>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4">
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                简历已覆盖的 JD 关键词
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {result.matched.length > 0 ? (
                  result.matched.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-full border border-emerald-500/30 bg-background px-2.5 py-0.5 text-xs"
                    >
                      {kw}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-muted-foreground">暂无直接命中关键词</span>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                JD 要求中尚未出现的关键词（仅补充真实具备项）
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {result.missing.length > 0 ? (
                  result.missing.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-full border border-amber-500/35 bg-background px-2.5 py-0.5 text-xs"
                    >
                      {kw}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-muted-foreground">提取到的核心关键词均已覆盖</span>
                )}
              </div>
            </div>
          </div>

          {result.requirements.length > 0 && (
            <div className="space-y-2 border-t border-border pt-4">
              <p className="text-sm font-semibold">逐条岗位要求覆盖核对</p>
              <div className="space-y-2">
                {result.requirements.slice(0, 6).map((req, idx) => (
                  <div
                    key={`${idx}-${req.text.slice(0, 16)}`}
                    className="rounded-lg border border-border bg-muted/25 p-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="leading-relaxed text-foreground/90">{req.text}</p>
                      <span className="shrink-0 font-mono font-semibold text-primary">
                        {Math.round(req.coverage * 100)}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 p-4">
            <p className="text-sm text-foreground/90">
              进入工作台可为不同岗位创建定制版简历，并导出无水印 PDF 与 Word。
            </p>
            <Button size="sm" onClick={handleOpenEditor}>
              带内容进编辑器改写 <ArrowRight className="size-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
