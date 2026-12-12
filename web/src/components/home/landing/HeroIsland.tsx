"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { AgentAvatarGroup } from "@/components/shared/Animated";

/**
 * Hero 客户端岛（P0 §性能基线）。
 *
 * 首页 Hero 的静态文案（H1 / 副标 / CTA）已上移到 Server Component（Hero.tsx），
 * 这里只保留真正需要 JS 的两小块：
 * - HeroPreview：按容器宽度等比缩放的简历 mock + 浮动徽章（ResizeObserver）。
 * 文案与布局由父级 SSR，本岛只负责「动起来」，把 hydration 成本压到最小。
 */

const SHEET_W = 794;
const SHEET_H = 860;

function MiniResumeMock() {
  return (
    <div
      className="flex h-full w-full flex-col bg-white text-neutral-800"
      style={{ fontFamily: "'Noto Sans SC','PingFang SC','Microsoft YaHei',system-ui,sans-serif" }}
    >
      {/* 真实支持的「平直页眉」单栏版式（ATS 低风险、无虚假技能进度条） */}
      <div className="bg-[#2563eb] px-10 py-7 text-white">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <p className="text-[26px] font-bold leading-tight">王晓明</p>
            <p className="mt-1 text-[13px] opacity-90">高级前端工程师 · 6 年经验</p>
          </div>
          <div className="text-right text-[11px] leading-relaxed opacity-90">
            <p>xiaoming@example.com · 138-0000-0000</p>
            <p>上海 · github.com/xiaoming-demo</p>
          </div>
        </div>
      </div>

      {/* 单栏线性正文（与经典单栏/平直页眉真实渲染一致） */}
      <div className="flex-1 space-y-5 px-10 py-7">
        {/* 工作经历 */}
        <div>
          <p className="border-b border-[#2563eb]/25 pb-1.5 text-[14px] font-bold tracking-wider text-[#2563eb]">
            工作经历
          </p>
          <div className="mt-3.5 space-y-4">
            <div>
              <div className="flex items-baseline justify-between">
                <p className="text-[13px] font-semibold">
                  某互联网公司 <span className="font-normal text-neutral-500">· 高级前端工程师</span>
                </p>
                <p className="text-[10px] tabular-nums text-neutral-400">2022.03 – 至今</p>
              </div>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-neutral-600">
                <li>主导核心订单页前端架构升级，首屏加载从 3.2s 降至 1.1s，下单转化率提升 18%</li>
                <li>搭建跨团队组件库与设计规范，覆盖 40+ 业务组件，需求交付周期缩短 30%</li>
                <li>推动 CI/CD 自动化构建与灰度发布改造，版本发布效率提升 60%</li>
              </ul>
            </div>
            <div>
              <div className="flex items-baseline justify-between">
                <p className="text-[13px] font-semibold">
                  某科技公司 <span className="font-normal text-neutral-500">· 前端工程师</span>
                </p>
                <p className="text-[10px] tabular-nums text-neutral-400">2019.07 – 2022.02</p>
              </div>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-neutral-600">
                <li>从 0 到 1 搭建 B 端 SaaS 管理后台与实时数据看板，稳定支撑 200+ 企业客户</li>
              </ul>
            </div>
          </div>
        </div>

        {/* 项目经历 */}
        <div>
          <p className="border-b border-[#2563eb]/25 pb-1.5 text-[14px] font-bold tracking-wider text-[#2563eb]">
            项目经历
          </p>
          <div className="mt-3">
            <div className="flex items-baseline justify-between">
              <p className="text-[13px] font-semibold">
                开源可视化组件库 <span className="font-normal text-neutral-500">· 作者 / 维护者</span>
              </p>
              <p className="text-[10px] tabular-nums text-neutral-400">2021.01 – 至今</p>
            </div>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-neutral-600">
              <li>设计虚拟滚动与按需加载方案，GitHub 获得 2.3k stars，被 30+ 企业项目采用</li>
            </ul>
          </div>
        </div>

        {/* 教育经历 & 专业技能 */}
        <div className="grid grid-cols-2 gap-8">
          <div>
            <p className="border-b border-[#2563eb]/25 pb-1.5 text-[14px] font-bold tracking-wider text-[#2563eb]">
              教育经历
            </p>
            <div className="mt-3 text-[11px]">
              <p className="text-[12px] font-semibold">某理工大学</p>
              <p className="text-neutral-600">计算机科学与技术 · 本科</p>
              <p className="text-[10px] tabular-nums text-neutral-400">2015.09 – 2019.06</p>
            </div>
          </div>
          <div>
            <p className="border-b border-[#2563eb]/25 pb-1.5 text-[14px] font-bold tracking-wider text-[#2563eb]">
              专业技能
            </p>
            <p className="mt-3 text-[11px] leading-relaxed text-neutral-600">
              TypeScript、React、Next.js、Node.js、前端性能优化、工程化与组件库设计
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function HeroPreview() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.6);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const width = el.clientWidth;
      if (width > 0) setScale(Math.min(1, width / SHEET_W));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    // 兜底：个别环境下 ResizeObserver 回调不稳定，窗口 resize 再算一次
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <div ref={containerRef} className="relative mx-auto w-full max-w-2xl">
      {/* 背景点阵（纯 CSS，原创） */}
      <div
        aria-hidden
        className="absolute -inset-x-8 -top-10 bottom-10 -z-10 opacity-60 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_40%,black,transparent)]"
        style={{
          backgroundImage: "radial-gradient(var(--border) 1px, transparent 1px)",
          backgroundSize: "18px 18px",
        }}
      />

      <div
        className="animate-enter-fade-up-lg relative"
        style={{ height: SHEET_H * scale, animationDelay: "250ms" }}
      >
        {/* 简历纸张（装饰性示意图，对读屏隐藏；两个浮动徽章保留可读） */}
        <div
          aria-hidden
          className="absolute left-0 top-0 origin-top-left overflow-hidden rounded-lg shadow-2xl ring-1 ring-border/60"
          style={{
            width: SHEET_W,
            height: SHEET_H,
            transform: `scale(${scale})`,
          }}
        >
          <MiniResumeMock />
        </div>

        {/* 5 种招聘视角首筛示意 —— 浮在左上角 */}
        <div className="absolute -left-3 top-6 flex items-center gap-2 rounded-full border border-border bg-background/95 py-1.5 pl-2 pr-3 shadow-lg backdrop-blur sm:-left-8">
          <AgentAvatarGroup active size={24} />
          <span className="text-xs font-medium text-muted-foreground">
            5 种招聘视角六秒首筛
          </span>
        </div>

        {/* 结果徽章 —— 浮在右下角 */}
        <div className="absolute -right-2 bottom-8 flex items-center gap-2 rounded-xl border border-border bg-background/95 px-3 py-2 shadow-lg backdrop-blur sm:-right-6">
          <CheckCircle2 className="size-4 text-success" />
          <div className="leading-tight">
            <p className="text-sm font-semibold tabular-nums">4/5 通过初筛</p>
            <p className="text-[11px] text-muted-foreground">ATS 低风险 · 第一印象均分 78</p>
          </div>
        </div>
      </div>
    </div>
  );
}
