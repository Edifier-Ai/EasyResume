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
    <div className="flex h-full w-full bg-white text-neutral-800" style={{ fontFamily: "'Noto Sans SC','PingFang SC','Microsoft YaHei',system-ui,sans-serif" }}>
      {/* 侧栏 */}
      <div className="flex w-[34%] shrink-0 flex-col bg-[#2563eb] px-7 py-8 text-white">
        <div className="flex size-16 items-center justify-center rounded-full bg-white/20 text-xl font-bold">
          王
        </div>
        <p className="mt-4 text-[26px] font-bold leading-tight">王晓明</p>
        <p className="mt-1 text-[13px] opacity-90">前端工程师</p>
        <div className="mt-6 space-y-1.5 text-[11px] opacity-90">
          <p>xiaoming@example.com</p>
          <p>138-0000-0000</p>
          <p>上海 · 在职 · 看机会</p>
        </div>
        <p className="mt-7 border-b border-white/30 pb-1.5 text-[13px] font-bold tracking-wider">
          技能
        </p>
        <div className="mt-3 space-y-2.5 text-[11px]">
          {["TypeScript", "React", "Node.js", "性能优化"].map((s, i) => (
            <div key={s}>
              <p>{s}</p>
              <div className="mt-1 h-1 rounded-full bg-white/25">
                <div
                  className="h-full rounded-full bg-white/90"
                  style={{ width: `${90 - i * 12}%` }}
                />
              </div>
            </div>
          ))}
        </div>
        <p className="mt-7 border-b border-white/30 pb-1.5 text-[13px] font-bold tracking-wider">
          教育经历
        </p>
        <p className="mt-3 text-[12px] font-semibold">某大学</p>
        <p className="text-[11px] opacity-90">计算机科学与技术 · 本科</p>
        <p className="text-[10px] opacity-75">2015.09 – 2019.06</p>
      </div>

      {/* 主栏 */}
      <div className="flex-1 px-8 py-8">
        <p className="border-b border-[#2563eb]/25 pb-1.5 text-[14px] font-bold tracking-wider text-[#2563eb]">
          工作经历
        </p>
        <div className="mt-4 space-y-5">
          <div>
            <div className="flex items-baseline justify-between">
              <p className="text-[13px] font-semibold">
                某互联网公司 <span className="font-normal text-neutral-500">· 高级前端工程师</span>
              </p>
              <p className="text-[10px] tabular-nums text-neutral-400">2022.03 – 至今</p>
            </div>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-neutral-600">
              <li>主导交易链路前端架构升级，首屏 3.2s → 1.1s，转化率 +18%</li>
              <li>搭建组件库与设计系统，覆盖 40+ 业务组件</li>
              <li>推动 CI/CD 流程改造，发布效率提升 60%</li>
            </ul>
          </div>
          <div>
            <div className="flex items-baseline justify-between">
              <p className="text-[13px] font-semibold">
                某创业公司 <span className="font-normal text-neutral-500">· 前端工程师</span>
              </p>
              <p className="text-[10px] tabular-nums text-neutral-400">2019.07 – 2022.02</p>
            </div>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-neutral-600">
              <li>从 0 到 1 搭建 SaaS 产品前端，独立完成管理后台与数据看板</li>
            </ul>
          </div>
        </div>

        <p className="mt-7 border-b border-[#2563eb]/25 pb-1.5 text-[14px] font-bold tracking-wider text-[#2563eb]">
          项目经历
        </p>
        <div className="mt-4">
          <div className="flex items-baseline justify-between">
            <p className="text-[13px] font-semibold">
              开源可视化组件库 <span className="font-normal text-neutral-500">· 作者 / 维护者</span>
            </p>
            <p className="text-[10px] tabular-nums text-neutral-400">2021.01 – 至今</p>
          </div>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-neutral-600">
            <li>GitHub 2.3k stars，被 30+ 企业项目采用</li>
          </ul>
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

        {/* 5种视角正在看 —— 浮在左上角 */}
        <div className="absolute -left-3 top-6 flex items-center gap-2 rounded-full border border-border bg-background/95 py-1.5 pl-2 pr-3 shadow-lg backdrop-blur sm:-left-8">
          <AgentAvatarGroup active size={24} />
          <span className="text-xs font-medium text-muted-foreground">
            正在六秒首筛…
          </span>
        </div>

        {/* 结果徽章 —— 浮在右下角 */}
        <div className="absolute -right-2 bottom-8 flex items-center gap-2 rounded-xl border border-border bg-background/95 px-3 py-2 shadow-lg backdrop-blur sm:-right-6">
          <CheckCircle2 className="size-4 text-success" />
          <div className="leading-tight">
            <p className="text-sm font-semibold tabular-nums">4/5 通过初筛</p>
            <p className="text-[11px] text-muted-foreground">第一印象均分 78</p>
          </div>
        </div>
      </div>
    </div>
  );
}
