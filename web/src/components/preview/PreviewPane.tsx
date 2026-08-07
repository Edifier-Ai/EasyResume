"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { ResumePreview } from "./ResumePreview";
import type { Resume } from "@/lib/types";

const A4_WIDTH = 794; // A4 @ 96dpi
const A4_HEIGHT = 1123;

/**
 * 预览面板：以 A4 比例渲染简历并缩放适配容器宽度。
 * 实时预览（E1.3）：store 更新即重渲染，< 100ms 反映。
 */
export function PreviewPane({ resume }: { resume: Resume }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.6);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const width = el.clientWidth;
      if (width > 0) setScale(Math.min(1, (width - 8) / A4_WIDTH));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="w-full">
      <motion.div
        key={resume.meta.templateId}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        className="relative mx-auto"
        style={{ width: A4_WIDTH * scale, height: A4_HEIGHT * scale }}
      >
        <div
          className="resume-page absolute left-0 top-0 origin-top-left overflow-hidden rounded-sm shadow-lg ring-1 ring-border/50"
          style={{
            width: A4_WIDTH,
            height: A4_HEIGHT,
            transform: `scale(${scale})`,
          }}
        >
          <ResumePreview resume={resume} />
        </div>
      </motion.div>
    </div>
  );
}
