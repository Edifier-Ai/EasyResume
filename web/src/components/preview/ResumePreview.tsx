"use client";

/* eslint-disable @next/next/no-img-element -- Resume assets are local data URLs rendered at print-accurate dimensions. */

import { createContext, useContext, useLayoutEffect, useRef, useState } from "react";
import type { Basics, ContentItem, LayoutSettings, Resume, Section } from "@/lib/types";
import { itemGap, sectionGap, webFontStack, A4_WIDTH_PX, A4_HEIGHT_PX } from "@/lib/layout";
import { FieldIcon } from "@/lib/icons";
import { sanitizeRichTextHtml } from "@/lib/sanitizeRichText";
import { GithubContribution } from "@/components/shared/GithubContribution";

/**
 * 简历预览模板（Web）。与 PDF 模板（lib/pdf.tsx）视觉一致。
 * 4 模板 + 排版细调 + 证件照设置 + 基础字段管理 + 自定义字段 + 图标模式 +
 * 副标题居中 / 长标题模式 + GitHub 贡献图 + 证书作品 + 自动一页纸。
 * 富文本正文即使来自导入/旧存储，也会在迁移与最终渲染两层清洗。
 *
 * I3：interactive 模式下 SectionBlock/ItemBody 透传 data-section-id/data-item-id
 * 并可点击定位回编辑器；编辑区聚焦时对应区块淡色描边（active*Id 驱动）。
 * 该联动只用于编辑器内 PreviewPane（未被分享页/PDF 复用）；
 * 模板缩略图等场景 interactive 保持 false。
 */

export const FIELD_LABELS: Record<string, string> = {
  name: "姓名",
  label: "求职意向",
  status: "状态",
  birthDate: "生日",
  email: "邮箱",
  phone: "电话",
  location: "所在城市",
  url: "个人主页",
  summary: "个人简介",
};

interface Sty {
  l: LayoutSettings;
  accent: string;
  font: string;
  base: number;
  sGap: number;
  iGap: number;
  headerSize: number;
  subheaderSize: number;
}

/** I3：预览 ↔ 编辑联动的上下文（仅编辑器 PreviewPane 传 interactive=true） */
const PreviewCtx = createContext<{
  interactive: boolean;
  activeSectionId?: string;
  activeItemId?: string;
  onLocate?: (sectionId?: string, itemId?: string) => void;
}>({ interactive: false });

/** 编辑区聚焦 / 点击联动时的淡色描边（纸张恒为浅色，直接用 primary 稀释色） */
const SECTION_ACTIVE_STYLE: React.CSSProperties = {
  outline: "2px solid rgba(37, 99, 235, 0.45)",
  outlineOffset: 4,
  borderRadius: 6,
};
const ITEM_ACTIVE_STYLE: React.CSSProperties = {
  outline: "1.5px solid rgba(37, 99, 235, 0.35)",
  outlineOffset: 2,
  borderRadius: 4,
};

function useSty(resume: Resume): Sty {
  const l = resume.meta.layout;
  return {
    l,
    accent: resume.meta.theme.accentColor,
    font: webFontStack(l.fontFamily),
    base: l.fontSize,
    sGap: sectionGap(l),
    iGap: itemGap(l),
    headerSize: l.headerSize,
    subheaderSize: l.subheaderSize,
  };
}

function photoRadius(resume: Resume): number {
  const c = resume.basics.photoConfig;
  if (c.borderRadius === "medium") return 8;
  if (c.borderRadius === "full") return 9999;
  if (c.borderRadius === "custom") return c.customBorderRadius;
  return 0;
}

function Photo({ resume, scale = 1, light = false }: { resume: Resume; scale?: number; light?: boolean }) {
  const c = resume.basics.photoConfig;
  if (!resume.basics.photo || !c.visible) return null;
  return (
    <img
      src={resume.basics.photo}
      alt="证件照"
      style={{
        width: c.width * scale,
        height: c.height * scale,
        objectFit: "cover",
        borderRadius: photoRadius(resume) * scale,
      }}
      className={`shrink-0 ${light ? "ring-1 ring-white/30" : "ring-1 ring-black/10"}`}
    />
  );
}

function fmtDate(v?: string) {
  if (!v) return "至今";
  const [y, m] = v.split("-");
  return m ? `${y}.${m.padStart(2, "0")}` : y;
}

function DateRange({ item, sty, light }: { item: ContentItem; sty: Sty; light?: boolean }) {
  if (!item.dates?.start) return null;
  return (
    <span
      className={`shrink-0 tabular-nums ${light ? "" : "text-muted-foreground"}`}
      style={{ fontSize: sty.base * 0.85, color: light ? "rgba(255,255,255,0.8)" : undefined }}
    >
      {fmtDate(item.dates.start)} – {fmtDate(item.dates.end)}
    </span>
  );
}

function LinkText({ url, label, sty, light }: { url: string; label?: string; sty: Sty; light?: boolean }) {
  let href = url.trim();
  if (!href) return null;
  if (!/^https?:\/\//i.test(href)) href = `https://${href}`;
  let text = label?.trim() || "";
  if (!text) {
    try {
      text = new URL(href).hostname.replace(/^www\./, "");
    } catch {
      text = href;
    }
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      style={{ fontSize: sty.base * 0.9, color: light ? "#fff" : sty.accent }}
      className="underline underline-offset-2 break-all"
    >
      {text}
    </a>
  );
}

function RichBody({ html, sty, color }: { html: string; sty: Sty; color?: string }) {
  const safeHtml = sanitizeRichTextHtml(html);
  return (
    <div
      className="[&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4 [&_p]:my-0.5"
      style={{ fontSize: sty.base, lineHeight: sty.l.lineHeight, color }}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
}

/** 基础信息行内条目（图标模式 / 标签模式） */
function BasicEntry({
  value,
  icon,
  labelText,
  sty,
  light,
}: {
  value: string;
  icon: string;
  labelText?: string;
  sty: Sty;
  light?: boolean;
}) {
  const muted = light ? "rgba(255,255,255,0.85)" : "var(--muted-foreground)";
  const isUrl = /^https?:\/\//i.test(value);
  const body = isUrl ? (
    <a href={value} target="_blank" rel="noreferrer" className="underline underline-offset-2 break-all">
      {value}
    </a>
  ) : (
    value
  );
  return (
    <span className="inline-flex items-center gap-1" style={{ fontSize: sty.base * 0.9, color: muted }}>
      {sty.l.useIconMode ? (
        <FieldIcon name={icon} className="size-3 shrink-0" />
      ) : labelText ? (
        <span>{labelText}: </span>
      ) : null}
      {body}
    </span>
  );
}

/** 姓名 + 意向 + 字段行 + 自定义字段 + 简介，按布局三选排布 */
function BasicsBlock({
  resume,
  sty,
  light = false,
  alignOverride,
}: {
  resume: Resume;
  sty: Sty;
  light?: boolean;
  alignOverride?: Basics["layout"];
}) {
  const b = resume.basics;
  const align = alignOverride ?? b.layout;
  const muted = light ? "rgba(255,255,255,0.85)" : "var(--muted-foreground)";

  const entries = b.fieldOrder.filter(
    (f) => f.visible && f.key !== "name" && f.key !== "label" && f.key !== "summary" && (b[f.key] ?? "") !== ""
  );
  const customEntries = b.customFields.filter((c) => (c.visible ?? true) && c.value.trim() !== "");
  const showSummary = b.fieldOrder.find((f) => f.key === "summary")?.visible && b.summary;

  const nameBlock = (
    <>
      {(b.fieldOrder.find((f) => f.key === "name")?.visible ?? true) && (
        <h1 style={{ fontSize: sty.base * 2.1, fontWeight: 700, lineHeight: 1.2, color: light ? "#fff" : undefined }}>
          {b.name || "你的姓名"}
        </h1>
      )}
      {(b.fieldOrder.find((f) => f.key === "label")?.visible ?? true) && b.label && (
        <p style={{ fontSize: sty.base * 1.15, color: muted, marginTop: 2 }}>{b.label}</p>
      )}
    </>
  );

  const contactLines = (
    <>
      {(entries.length > 0 || customEntries.length > 0) && (
        <div className="flex flex-wrap gap-x-3 gap-y-1" style={{ marginTop: 6 }}>
          {entries.map((f) => (
            <BasicEntry key={f.key} value={b[f.key]} icon={f.icon} labelText={FIELD_LABELS[f.key]} sty={sty} light={light} />
          ))}
          {customEntries.map((c) => (
            <BasicEntry
              key={c.id}
              value={c.value}
              icon={c.icon}
              labelText={c.displayLabel ? c.label : undefined}
              sty={sty}
              light={light}
            />
          ))}
        </div>
      )}
      {showSummary && (
        <p style={{ fontSize: sty.base, lineHeight: sty.l.lineHeight, color: muted, marginTop: 6 }}>{b.summary}</p>
      )}
      {b.githubContributionsVisible && b.githubUsername && (
        <div style={{ marginTop: 8 }}>
          <GithubContribution token={b.githubKey} username={b.githubUsername} accent={light ? "#ffffff" : sty.accent} />
        </div>
      )}
    </>
  );

  if (align === "center") {
    return (
      <div className="flex flex-col items-center text-center">
        <Photo resume={resume} scale={sty.base / 16} light={light} />
        <div style={{ marginTop: 6 }}>{nameBlock}</div>
        <div className="flex flex-col items-center">{contactLines}</div>
      </div>
    );
  }
  if (align === "right") {
    return (
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          {nameBlock}
          {contactLines}
        </div>
        <Photo resume={resume} scale={sty.base / 16} light={light} />
      </div>
    );
  }
  return (
    <div className="flex items-start gap-4">
      <Photo resume={resume} scale={sty.base / 16} light={light} />
      <div className="min-w-0 flex-1">
        {nameBlock}
        {contactLines}
      </div>
    </div>
  );
}

/** 教育经历副标题行：专业 · 学历 · GPA */
function eduLine(item: ContentItem): string {
  return [item.major, item.degree, item.gpa ? `GPA ${item.gpa}` : ""]
    .filter(Boolean)
    .join(" · ");
}

/**
 * I3：条目容器透传 data-item-id；interactive 时点击定位回编辑器条目，
 * 点链接（<a>）保持跳转原语义、不触发定位。
 */
function ItemBody({
  item,
  sty,
  light = false,
  sectionType,
  sectionId,
}: {
  item: ContentItem;
  sty: Sty;
  light?: boolean;
  sectionType: Section["type"];
  sectionId: string;
}) {
  const ctx = useContext(PreviewCtx);
  const muted = light ? "rgba(255,255,255,0.8)" : undefined;
  const sub = sectionType === "education" ? eduLine(item) : item.subheading;
  const headerSize = sty.subheaderSize;
  const inline = sty.l.centerSubtitle;
  const active = ctx.activeItemId === item.id;

  return (
    <div
      data-item-id={item.id}
      className={ctx.interactive ? "cursor-pointer" : undefined}
      style={active ? ITEM_ACTIVE_STYLE : undefined}
      onClick={
        ctx.interactive
          ? (e) => {
              if (e.target instanceof Element && e.target.closest("a")) return;
              e.stopPropagation();
              ctx.onLocate?.(sectionId, item.id);
            }
          : undefined
      }
    >
      {(item.heading || sub || item.dates?.start) && (
        <div className="flex items-baseline gap-3">
          <div
            className="flex flex-wrap items-baseline gap-x-2"
            style={sty.l.flexibleHeaderLayout ? undefined : { flexGrow: 1.5, flexBasis: 0 }}
          >
            {item.heading && (
              <span className="font-semibold" style={{ fontSize: headerSize, color: light ? "#fff" : undefined }}>
                {item.heading}
              </span>
            )}
            {inline && sub && (
              <span style={{ fontSize: sty.base * 0.95, color: muted ?? "var(--muted-foreground)" }}>{sub}</span>
            )}
            {inline && sectionType === "project" && item.link && (
              <LinkText url={item.link} label={item.linkLabel} sty={sty} light={light} />
            )}
          </div>
          <div style={sty.l.flexibleHeaderLayout ? { marginLeft: "auto" } : { flexShrink: 0 }}>
            <DateRange item={item} sty={sty} light={light} />
          </div>
        </div>
      )}
      {!inline && sub && (
        <p style={{ fontSize: sty.base * 0.95, color: muted ?? "var(--muted-foreground)", marginTop: 1 }}>{sub}</p>
      )}
      {!inline && sectionType === "project" && item.link && (
        <p style={{ marginTop: 1 }}>
          <LinkText url={item.link} label={item.linkLabel} sty={sty} light={light} />
        </p>
      )}
      {item.text && <RichBody html={item.text} sty={sty} color={muted} />}
    </div>
  );
}

function SectionTitle({ title, sty, light = false, center = false }: { title: string; sty: Sty; light?: boolean; center?: boolean }) {
  return (
    <h2
      className={`font-bold tracking-wide ${center ? "text-center" : ""}`}
      style={{
        fontSize: sty.headerSize,
        color: light ? "#fff" : sty.accent,
        borderBottom: light ? "1px solid rgba(255,255,255,0.35)" : `1px solid ${sty.accent}33`,
        paddingBottom: 4,
        marginBottom: sty.iGap,
      }}
    >
      {title}
    </h2>
  );
}

/**
 * I3：分区容器统一透传 data-section-id；interactive 时可点击定位回编辑器，
 * 编辑区聚焦对应区块时淡色描边。四个模板共用，保证联动行为一致。
 */
function SectionShell({
  section,
  title,
  children,
}: {
  section: Section;
  title: React.ReactNode;
  children?: React.ReactNode;
}) {
  const ctx = useContext(PreviewCtx);
  const active = ctx.activeSectionId === section.id;
  return (
    <section
      data-section-id={section.id}
      className={ctx.interactive ? "cursor-pointer" : undefined}
      style={active ? SECTION_ACTIVE_STYLE : undefined}
      onClick={
        ctx.interactive
          ? (e) => {
              if (e.target instanceof Element && e.target.closest("a")) return;
              ctx.onLocate?.(section.id);
            }
          : undefined
      }
    >
      {title}
      {children}
    </section>
  );
}

function CertificatesBlock({ section }: { section: Section }) {
  const imgs = section.items.filter((i) => i.photoUrl && (i.visible ?? true));
  if (imgs.length === 0) return null;
  return (
    <div className="flex flex-wrap" style={{ gap: 8 }}>
      {imgs.map((i) => (
        <img
          key={i.id}
          src={i.photoUrl}
          alt="证书"
          style={{ width: `calc(${i.photoWidth ?? 100}% - 8px)`, objectFit: "cover", borderRadius: 4 }}
        />
      ))}
    </div>
  );
}

function SectionBlock({ section, sty }: { section: Section; sty: Sty }) {
  if (section.type === "certificates") {
    return (
      <SectionShell section={section} title={<SectionTitle title={section.title} sty={sty} />}>
        <CertificatesBlock section={section} />
      </SectionShell>
    );
  }
  const items = section.items.filter((i) => i.visible ?? true);
  return (
    <SectionShell section={section} title={<SectionTitle title={section.title} sty={sty} />}>
      <div style={{ display: "grid", gap: sty.iGap * 1.5 }}>
        {items.map((item) => (
          <ItemBody key={item.id} item={item} sty={sty} sectionType={section.type} sectionId={section.id} />
        ))}
      </div>
    </SectionShell>
  );
}

const SIDEBAR_TYPES = new Set(["skill", "education", "selfEvaluation"]);

// ---------------------------------------------------------------------------
// 经典单栏
// ---------------------------------------------------------------------------
function ClassicTemplate({ resume, sty }: { resume: Resume; sty: Sty }) {
  const sections = resume.sections.filter((s) => s.visible ?? true);
  return (
    <div style={{ padding: sty.l.pageMargin, fontFamily: sty.font }}>
      <div style={{ marginBottom: sty.sGap }}>
        <BasicsBlock resume={resume} sty={sty} />
      </div>
      <div style={{ display: "grid", gap: sty.sGap }}>
        {sections.map((s) => (
          <SectionBlock key={s.id} section={s} sty={sty} />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 现代双栏
// ---------------------------------------------------------------------------
function ModernTemplate({ resume, sty }: { resume: Resume; sty: Sty }) {
  const sections = resume.sections.filter((s) => s.visible ?? true);
  const sidebar = sections.filter((s) => SIDEBAR_TYPES.has(s.type));
  const main = sections.filter((s) => !SIDEBAR_TYPES.has(s.type));
  return (
    // minHeight 100%：开「自动一页纸」时测量内层为内容高（auto），
    // 无此约束侧栏彩底会被截短成内容高，无法拉通整页左右分栏
    <div className="flex h-full" style={{ fontFamily: sty.font, minHeight: "100%" }}>
      <aside
        style={{
          width: `${sty.l.sidebarWidthPct}%`,
          minHeight: "100%",
          backgroundColor: sty.accent,
          color: "#fff",
          padding: sty.l.pageMargin * 0.7,
        }}
      >
        <BasicsBlock resume={resume} sty={sty} light />
        <div style={{ marginTop: sty.sGap, display: "grid", gap: sty.sGap }}>
          {sidebar.map((s) => (
            <SectionShell key={s.id} section={s} title={<SectionTitle title={s.title} sty={sty} light />}>
              {s.type === "certificates" ? (
                <CertificatesBlock section={s} />
              ) : (
                <div style={{ display: "grid", gap: sty.iGap }}>
                  {s.items.filter((i) => i.visible ?? true).map((it) => (
                    <ItemBody key={it.id} item={it} sty={sty} light sectionType={s.type} sectionId={s.id} />
                  ))}
                </div>
              )}
            </SectionShell>
          ))}
        </div>
      </aside>
      <main style={{ flex: 1, padding: sty.l.pageMargin * 0.8 }}>
        <div style={{ display: "grid", gap: sty.sGap }}>
          {main.map((s) => (
            <SectionBlock key={s.id} section={s} sty={sty} />
          ))}
        </div>
      </main>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 极简（超 ATS，无彩色，细线分隔）
// ---------------------------------------------------------------------------
function MinimalTemplate({ resume, sty }: { resume: Resume; sty: Sty }) {
  const sections = resume.sections.filter((s) => s.visible ?? true);
  return (
    <div style={{ padding: sty.l.pageMargin, fontFamily: sty.font }}>
      <div style={{ marginBottom: sty.sGap }}>
        <BasicsBlock resume={resume} sty={sty} />
      </div>
      <div style={{ display: "grid", gap: sty.sGap }}>
        {sections.map((s) => (
          <SectionShell
            key={s.id}
            section={s}
            title={
              <h2
                style={{
                  fontSize: sty.headerSize,
                  fontWeight: 600,
                  letterSpacing: 3,
                  textTransform: "uppercase",
                  borderBottom: "1px solid var(--border)",
                  paddingBottom: 3,
                  marginBottom: sty.iGap,
                }}
              >
                {s.title}
              </h2>
            }
          >
            {s.type === "certificates" ? (
              <CertificatesBlock section={s} />
            ) : (
              <div style={{ display: "grid", gap: sty.iGap * 1.5 }}>
                {s.items.filter((i) => i.visible ?? true).map((it) => (
                  <ItemBody key={it.id} item={it} sty={sty} sectionType={s.type} sectionId={s.id} />
                ))}
              </div>
            )}
          </SectionShell>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 典雅（宋体 + 居中标题 + 发丝线）
// ---------------------------------------------------------------------------
function ElegantTemplate({ resume, sty }: { resume: Resume; sty: Sty }) {
  const sections = resume.sections.filter((s) => s.visible ?? true);
  return (
    <div style={{ padding: sty.l.pageMargin, fontFamily: sty.font }}>
      <div
        style={{
          marginBottom: sty.sGap,
          borderBottom: `2px solid ${sty.accent}`,
          paddingBottom: sty.iGap,
        }}
      >
        <BasicsBlock resume={resume} sty={sty} />
      </div>
      <div style={{ display: "grid", gap: sty.sGap }}>
        {sections.map((s) => (
          <SectionBlock key={s.id} section={s} sty={sty} />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 扩展模板（M1.5 风格族）
// 灵感取自用户提供的主流简历截图（≈公开产品形态，仅借鉴布局思路），
// 全部原创实现、跟随 accentColor，不做像素级复刻（PRD §3.2）。
// ---------------------------------------------------------------------------

/** 顶部分区标题（可选浅色横幅内 / 居中） */
function BandTitle({
  title,
  sty,
  light = false,
  center = false,
}: {
  title: string;
  sty: Sty;
  light?: boolean;
  center?: boolean;
}) {
  return (
    <h2
      className={center ? "text-center" : ""}
      style={{
        fontSize: sty.headerSize,
        fontWeight: 700,
        letterSpacing: 1,
        color: light ? "#fff" : sty.accent,
        borderBottom: light ? "1px solid rgba(255,255,255,0.35)" : `1px solid ${sty.accent}33`,
        paddingBottom: 4,
        marginBottom: sty.iGap,
      }}
    >
      {title}
    </h2>
  );
}

/** 通用分区体（证书作品走图片网格，其余走条目） */
function SectionItems({ section, sty, light = false }: { section: Section; sty: Sty; light?: boolean }) {
  if (section.type === "certificates") return <CertificatesBlock section={section} />;
  return (
    <div style={{ display: "grid", gap: sty.iGap * 1.5 }}>
      {section.items.filter((i) => i.visible ?? true).map((it) => (
        <ItemBody key={it.id} item={it} sty={sty} light={light} sectionType={section.type} sectionId={section.id} />
      ))}
    </div>
  );
}

/** 单栏分区流（body 区共用） */
function SectionFlow({ resume, sty, light = false }: { resume: Resume; sty: Sty; light?: boolean }) {
  const sections = resume.sections.filter((s) => s.visible ?? true);
  return (
    <div style={{ display: "grid", gap: sty.sGap }}>
      {sections.map((s) => (
        <SectionShell key={s.id} section={s} title={<BandTitle title={s.title} sty={sty} light={light} />}>
          <SectionItems section={s} sty={sty} light={light} />
        </SectionShell>
      ))}
    </div>
  );
}

/** 彩色通栏页眉 + 下方单栏正文。curve=true 时页眉底边做弧形（椭圆径向渐变）。 */
function BannerTemplate({ resume, sty, curve }: { resume: Resume; sty: Sty; curve: boolean }) {
  const m = sty.l.pageMargin;
  return (
    <div className="flex h-full flex-col" style={{ fontFamily: sty.font }}>
      <div style={{ position: "relative" }}>
        <div
          style={{
            backgroundColor: sty.accent,
            padding: `${m * 0.7}px ${m}px ${curve ? m * 1.1 : m * 0.7}px`,
            borderRadius: curve ? "0 0 50% 50% / 0 0 26px 26px" : undefined,
          }}
        >
          <BasicsBlock resume={resume} sty={sty} light />
        </div>
      </div>
      <div style={{ padding: `${m * 0.6}px ${m}px ${m}px` }}>
        <SectionFlow resume={resume} sty={sty} />
      </div>
    </div>
  );
}

/** 深色页眉（跟随主题色 accentColor，可在「设计·强调色」调整）+ 单栏正文。 */
function HeaderDarkTemplate({ resume, sty }: { resume: Resume; sty: Sty }) {
  const m = sty.l.pageMargin;
  return (
    <div className="flex h-full flex-col" style={{ fontFamily: sty.font }}>
      <div style={{ backgroundColor: sty.accent, padding: `${m * 0.7}px ${m}px` }}>
        <BasicsBlock resume={resume} sty={sty} light />
      </div>
      <div style={{ padding: `${m * 0.6}px ${m}px ${m}px` }}>
        <SectionFlow resume={resume} sty={sty} />
      </div>
    </div>
  );
}

/** 侧边栏骨架：彩色侧栏（技能/教育/自评）+ 对侧主栏。side=left 彩栏在左。 */
function SidebarSplitTemplate({ resume, sty, side }: { resume: Resume; sty: Sty; side: "left" | "right" }) {
  const m = sty.l.pageMargin;
  const sections = resume.sections.filter((s) => s.visible ?? true);
  const sidebar = sections.filter((s) => SIDEBAR_TYPES.has(s.type));
  const main = sections.filter((s) => !SIDEBAR_TYPES.has(s.type));
  const bar = (
    <aside
      style={{
        width: `${sty.l.sidebarWidthPct}%`,
        minHeight: "100%",
        backgroundColor: sty.accent,
        color: "#fff",
        padding: m * 0.7,
      }}
    >
      <BasicsBlock resume={resume} sty={sty} light />
      <div style={{ marginTop: sty.sGap, display: "grid", gap: sty.sGap }}>
        {sidebar.map((s) => (
          <SectionShell key={s.id} section={s} title={<BandTitle title={s.title} sty={sty} light />}>
            <SectionItems section={s} sty={sty} light />
          </SectionShell>
        ))}
      </div>
    </aside>
  );
  const body = (
    <main style={{ flex: 1, padding: `${m * 0.7}px ${m * 0.8}px` }}>
      <div style={{ display: "grid", gap: sty.sGap }}>
        {main.map((s) => (
          <SectionShell key={s.id} section={s} title={<BandTitle title={s.title} sty={sty} />}>
            <SectionItems section={s} sty={sty} />
          </SectionShell>
        ))}
      </div>
    </main>
  );
  return (
    // minHeight 100% 同 ModernTemplate：保证自动一页纸下彩底侧栏拉通整页
    <div className="flex h-full" style={{ fontFamily: sty.font, minHeight: "100%" }}>
      {side === "left" ? bar : body}
      {side === "left" ? body : bar}
    </div>
  );
}

/** 时间线条目：左侧圆点+竖线，右侧条目内容。 */
function TimelineItem({
  item,
  sty,
  sectionType,
  sectionId,
}: {
  item: ContentItem;
  sty: Sty;
  sectionType: Section["type"];
  sectionId: string;
}) {
  return (
    <div style={{ display: "flex", gap: 10 }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 4 }}>
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: 9999,
            backgroundColor: sty.accent,
            flexShrink: 0,
          }}
        />
        <span style={{ width: 1.5, flex: 1, backgroundColor: `${sty.accent}44`, marginTop: 2 }} />
      </div>
      <div style={{ minWidth: 0, flex: 1, paddingBottom: sty.iGap }}>
        <ItemBody item={item} sty={sty} sectionType={sectionType} sectionId={sectionId} />
      </div>
    </div>
  );
}

/** 时间线：单栏，分区条目左侧圆点时间线。 */
function TimelineTemplate({ resume, sty }: { resume: Resume; sty: Sty }) {
  const sections = resume.sections.filter((s) => s.visible ?? true);
  return (
    <div style={{ padding: sty.l.pageMargin, fontFamily: sty.font }}>
      <div style={{ marginBottom: sty.sGap, borderBottom: `2px solid ${sty.accent}`, paddingBottom: sty.iGap }}>
        <BasicsBlock resume={resume} sty={sty} />
      </div>
      <div style={{ display: "grid", gap: sty.sGap }}>
        {sections.map((s) => (
          <SectionShell key={s.id} section={s} title={<BandTitle title={s.title} sty={sty} />}>
            {s.type === "certificates" ? (
              <CertificatesBlock section={s} />
            ) : (
              <div>
                {s.items.filter((i) => i.visible ?? true).map((it) => (
                  <TimelineItem key={it.id} item={it} sty={sty} sectionType={s.type} sectionId={s.id} />
                ))}
              </div>
            )}
          </SectionShell>
        ))}
      </div>
    </div>
  );
}

/** 紧凑商务：小页边距 + 紧凑行距单栏。 */
function CompactTemplate({ resume, sty }: { resume: Resume; sty: Sty }) {
  const compact: Sty = { ...sty, sGap: Math.round(sty.sGap * 0.6), iGap: Math.round(sty.iGap * 0.6) };
  const m = Math.round(sty.l.pageMargin * 0.6);
  const sections = resume.sections.filter((s) => s.visible ?? true);
  return (
    <div style={{ padding: m, fontFamily: sty.font }}>
      <div style={{ marginBottom: compact.sGap, borderBottom: `2px solid ${sty.accent}`, paddingBottom: compact.iGap }}>
        <BasicsBlock resume={resume} sty={compact} />
      </div>
      <div style={{ display: "grid", gap: compact.sGap }}>
        {sections.map((s) => (
          <SectionShell key={s.id} section={s} title={<BandTitle title={s.title} sty={compact} />}>
            <SectionItems section={s} sty={compact} />
          </SectionShell>
        ))}
      </div>
    </div>
  );
}

/** 卡片分区：每个分区浅底圆角卡片。 */
function CardTemplate({ resume, sty }: { resume: Resume; sty: Sty }) {
  const m = sty.l.pageMargin;
  const sections = resume.sections.filter((s) => s.visible ?? true);
  return (
    <div style={{ padding: m, fontFamily: sty.font }}>
      <div
        style={{
          marginBottom: sty.sGap,
          backgroundColor: `${sty.accent}12`,
          border: `1px solid ${sty.accent}22`,
          borderRadius: 12,
          padding: m * 0.5,
        }}
      >
        <BasicsBlock resume={resume} sty={sty} />
      </div>
      <div style={{ display: "grid", gap: sty.sGap }}>
        {sections.map((s) => (
          <div
            key={s.id}
            style={{
              backgroundColor: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: 12,
              padding: m * 0.5,
            }}
          >
            <SectionShell section={s} title={<BandTitle title={s.title} sty={sty} />}>
              <SectionItems section={s} sty={sty} />
            </SectionShell>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * 自动一页纸：内容超高时整体缩放（宽度反向补偿，缩放后仍铺满页宽）。
 * I4：无论 enabled 与否都保留可测容器（ResizeObserver 测 scrollHeight），
 * 通过 onMeasure 上抛原始内容高度与当前缩放 k，供 PreviewPane 做超页提示。
 */
function AutoOnePage({
  enabled,
  children,
  onMeasure,
}: {
  enabled: boolean;
  children: React.ReactNode;
  onMeasure?: (contentHeight: number, scaleK: number) => void;
}) {
  const innerRef = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(1);

  useLayoutEffect(() => {
    const measure = () => {
      const el = innerRef.current;
      if (!el) return;
      const h = el.scrollHeight;
      if (enabled) {
        const next = h > A4_HEIGHT_PX ? Math.max(0.6, A4_HEIGHT_PX / h) : 1;
        setK((prev) => (Math.abs(prev - next) > 0.01 ? next : prev));
        onMeasure?.(h, next);
      } else {
        onMeasure?.(h, 1);
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (innerRef.current) ro.observe(innerRef.current);
    return () => ro.disconnect();
  }, [enabled, children, onMeasure]);

  // 无测量需求且未开启时保持旧行为（不额外包层）
  if (!enabled && !onMeasure) return <>{children}</>;
  // 关闭一页纸（但有测量需求）：h-full 把 PreviewPane 的固定 A4 高继续传下去，
  // 双栏模板的彩底侧栏才能拉通整页；否则本层退回内容高，侧栏随内容截短
  if (!enabled) {
    return (
      <div ref={innerRef} className="h-full">
        {children}
      </div>
    );
  }
  return (
    <div style={{ width: A4_WIDTH_PX, height: A4_HEIGHT_PX, overflow: "hidden" }}>
      {/* 缩放换宽层：width 反向补偿保证缩放后铺满页宽；height 同样反向补偿，
          否则本层无显式高度会被内容撑短，下游 % 高度全部解析到内容高而非页高，
          双栏模板的彩底侧栏就会被截短（无法拉通整页） */}
      <div
        style={{
          transform: `scale(${k})`,
          transformOrigin: "top left",
          width: A4_WIDTH_PX / k,
          height: A4_HEIGHT_PX / k,
        }}
      >
        <div ref={innerRef} className="h-full">
          {children}
        </div>
      </div>
    </div>
  );
}

export function ResumePreview({
  resume,
  interactive = false,
  activeSectionId,
  activeItemId,
  onLocate,
  onMeasure,
}: {
  resume: Resume;
  /** I3：仅编辑器 PreviewPane 传 true，启用点击定位与聚焦描边 */
  interactive?: boolean;
  /** 编辑区当前聚焦/联动的分区 id（淡色描边） */
  activeSectionId?: string;
  /** 编辑区当前聚焦/联动的条目 id（淡色描边） */
  activeItemId?: string;
  /** interactive 下点击预览区块的回调：(sectionId, itemId?) */
  onLocate?: (sectionId?: string, itemId?: string) => void;
  /** I4：内容高度测量回调（原始内容高度 px 与自动一页纸缩放 k） */
  onMeasure?: (contentHeight: number, scaleK: number) => void;
}) {
  const sty = useSty(resume);
  let body: React.ReactNode;
  switch (resume.meta.templateId) {
    case "modern":
      body = <ModernTemplate resume={resume} sty={sty} />;
      break;
    case "minimal":
      body = <MinimalTemplate resume={resume} sty={sty} />;
      break;
    case "elegant":
      body = <ElegantTemplate resume={resume} sty={sty} />;
      break;
    case "banner-curve":
      body = <BannerTemplate resume={resume} sty={sty} curve />;
      break;
    case "banner-flat":
      body = <BannerTemplate resume={resume} sty={sty} curve={false} />;
      break;
    case "header-dark":
      body = <HeaderDarkTemplate resume={resume} sty={sty} />;
      break;
    case "sidebar-left":
      body = <SidebarSplitTemplate resume={resume} sty={sty} side="left" />;
      break;
    case "sidebar-right":
      body = <SidebarSplitTemplate resume={resume} sty={sty} side="right" />;
      break;
    case "timeline":
      body = <TimelineTemplate resume={resume} sty={sty} />;
      break;
    case "compact":
      body = <CompactTemplate resume={resume} sty={sty} />;
      break;
    case "card":
      body = <CardTemplate resume={resume} sty={sty} />;
      break;
    default:
      body = <ClassicTemplate resume={resume} sty={sty} />;
  }
  return (
    <PreviewCtx.Provider value={{ interactive, activeSectionId, activeItemId, onLocate }}>
      <AutoOnePage enabled={resume.meta.layout.autoOnePage} onMeasure={onMeasure}>
        {body}
      </AutoOnePage>
    </PreviewCtx.Provider>
  );
}
