import { useLayoutEffect, useRef, useState } from "react";
import type { Basics, ContentItem, LayoutSettings, Resume, Section } from "@/lib/types";
import { itemGap, sectionGap, webFontStack, A4_WIDTH_PX, A4_HEIGHT_PX } from "@/lib/layout";
import { FieldIcon } from "@/lib/icons";
import { GithubContribution } from "@/components/shared/GithubContribution";

/**
 * 简历预览模板（Web）。与 PDF 模板（lib/pdf.tsx）视觉一致。
 * 4 模板 + 排版细调 + 证件照设置 + 基础字段管理 + 自定义字段 + 图标模式 +
 * 副标题居中 / 长标题模式 + GitHub 贡献图 + 证书作品 + 自动一页纸。
 * 富文本正文来自 Tiptap（用户自有内容，Local First，无跨用户注入风险）。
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

function DateRange({ item, sty }: { item: ContentItem; sty: Sty }) {
  if (!item.dates?.start) return null;
  return (
    <span className="shrink-0 text-muted-foreground tabular-nums" style={{ fontSize: sty.base * 0.85 }}>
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
  return (
    <div
      className="[&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4 [&_p]:my-0.5"
      style={{ fontSize: sty.base, lineHeight: sty.l.lineHeight, color }}
      dangerouslySetInnerHTML={{ __html: html }}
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

function ItemBody({ item, sty, light = false, sectionType }: { item: ContentItem; sty: Sty; light?: boolean; sectionType: Section["type"] }) {
  const muted = light ? "rgba(255,255,255,0.8)" : undefined;
  const sub = sectionType === "education" ? eduLine(item) : item.subheading;
  const headerSize = sty.subheaderSize;
  const inline = sty.l.centerSubtitle;

  return (
    <>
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
            <DateRange item={item} sty={sty} />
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
    </>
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

function CertificatesBlock({ section, sty }: { section: Section; sty: Sty }) {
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
      <section>
        <SectionTitle title={section.title} sty={sty} />
        <CertificatesBlock section={section} sty={sty} />
      </section>
    );
  }
  const items = section.items.filter((i) => i.visible ?? true);
  return (
    <section>
      <SectionTitle title={section.title} sty={sty} />
      <div style={{ display: "grid", gap: sty.iGap * 1.5 }}>
        {items.map((item) => (
          <ItemBody key={item.id} item={item} sty={sty} sectionType={section.type} />
        ))}
      </div>
    </section>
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
    <div className="flex h-full" style={{ fontFamily: sty.font }}>
      <aside
        style={{
          width: `${sty.l.sidebarWidthPct}%`,
          backgroundColor: sty.accent,
          color: "#fff",
          padding: sty.l.pageMargin * 0.7,
        }}
      >
        <BasicsBlock resume={resume} sty={sty} light alignOverride="center" />
        <div style={{ marginTop: sty.sGap, display: "grid", gap: sty.sGap }}>
          {sidebar.map((s) => (
            <section key={s.id}>
              <SectionTitle title={s.title} sty={sty} light />
              {s.type === "certificates" ? (
                <CertificatesBlock section={s} sty={sty} />
              ) : (
                <div style={{ display: "grid", gap: sty.iGap }}>
                  {s.items.filter((i) => i.visible ?? true).map((it) => (
                    <ItemBody key={it.id} item={it} sty={sty} light sectionType={s.type} />
                  ))}
                </div>
              )}
            </section>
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
        <BasicsBlock resume={resume} sty={sty} alignOverride="center" />
      </div>
      <div style={{ display: "grid", gap: sty.sGap }}>
        {sections.map((s) => (
          <section key={s.id}>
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
            {s.type === "certificates" ? (
              <CertificatesBlock section={s} sty={sty} />
            ) : (
              <div style={{ display: "grid", gap: sty.iGap * 1.5 }}>
                {s.items.filter((i) => i.visible ?? true).map((it) => (
                  <ItemBody key={it.id} item={it} sty={sty} sectionType={s.type} />
                ))}
              </div>
            )}
          </section>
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

/** 自动一页纸：内容超高时整体缩放（宽度反向补偿，缩放后仍铺满页宽） */
function AutoOnePage({ enabled, children }: { enabled: boolean; children: React.ReactNode }) {
  const innerRef = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(1);

  useLayoutEffect(() => {
    if (!enabled) {
      setK(1);
      return;
    }
    const measure = () => {
      const el = innerRef.current;
      if (!el) return;
      const h = el.scrollHeight;
      const next = h > A4_HEIGHT_PX ? Math.max(0.6, A4_HEIGHT_PX / h) : 1;
      setK((prev) => (Math.abs(prev - next) > 0.01 ? next : prev));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (innerRef.current) ro.observe(innerRef.current);
    return () => ro.disconnect();
  }, [enabled, children]);

  if (!enabled) return <>{children}</>;
  return (
    <div style={{ width: A4_WIDTH_PX, height: A4_HEIGHT_PX, overflow: "hidden" }}>
      <div style={{ transform: `scale(${k})`, transformOrigin: "top left", width: A4_WIDTH_PX / k }}>
        <div ref={innerRef}>{children}</div>
      </div>
    </div>
  );
}

export function ResumePreview({ resume }: { resume: Resume }) {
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
    default:
      body = <ClassicTemplate resume={resume} sty={sty} />;
  }
  return <AutoOnePage enabled={resume.meta.layout.autoOnePage}>{body}</AutoOnePage>;
}
