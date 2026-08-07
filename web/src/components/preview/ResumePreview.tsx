import type { ContentItem, LayoutSettings, Resume, Section } from "@/lib/types";
import { itemGap, sectionGap, webFontStack } from "@/lib/layout";

/**
 * 简历预览模板（Web）。与 PDF 模板（lib/pdf.tsx）视觉一致。
 * 支持 4 模板（classic/modern/minimal/elegant）+ 排版细调 + 证件照。
 * 富文本正文来自 Tiptap（用户自有内容，Local First，无跨用户注入风险）。
 */

interface Sty {
  l: LayoutSettings;
  accent: string;
  font: string;
  base: number;
  sGap: number;
  iGap: number;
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
  };
}

function DateRange({ item, sty }: { item: ContentItem; sty: Sty }) {
  if (!item.dates?.start) return null;
  const fmt = (v?: string) => {
    if (!v) return "至今";
    const [y, m] = v.split("-");
    return m ? `${y}.${m.padStart(2, "0")}` : y;
  };
  return (
    <span
      className="shrink-0 text-muted-foreground tabular-nums"
      style={{ fontSize: sty.base * 0.85 }}
    >
      {fmt(item.dates.start)} – {fmt(item.dates.end)}
    </span>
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

function ItemBody({ item, sty, light = false }: { item: ContentItem; sty: Sty; light?: boolean }) {
  const muted = light ? "rgba(255,255,255,0.8)" : undefined;
  return (
    <>
      {(item.heading || item.subheading) && (
        <div className="flex items-baseline justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-x-2">
            {item.heading && (
              <span className="font-semibold" style={{ fontSize: sty.base * 1.05, color: light ? "#fff" : undefined }}>
                {item.heading}
              </span>
            )}
            {item.subheading && (
              <span style={{ fontSize: sty.base * 0.95, color: muted ?? "var(--muted-foreground)" }}>
                {item.subheading}
              </span>
            )}
          </div>
          {light ? null : <DateRange item={item} sty={sty} />}
        </div>
      )}
      {item.text && <RichBody html={item.text} sty={sty} color={muted} />}
    </>
  );
}

function SectionTitle({ title, sty, light = false, center = false }: { title: string; sty: Sty; light?: boolean; center?: boolean }) {
  return (
    <h2
      className={`font-bold uppercase tracking-wide ${center ? "text-center" : ""}`}
      style={{
        fontSize: sty.base * 1.1,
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

function SectionBlock({ section, sty }: { section: Section; sty: Sty }) {
  return (
    <section>
      <SectionTitle title={section.title} sty={sty} />
      <div style={{ display: "grid", gap: sty.iGap * 1.5 }}>
        {section.items.map((item) => (
          <ItemBody key={item.id} item={item} sty={sty} />
        ))}
      </div>
    </section>
  );
}

function Photo({ resume, size, rounded = false }: { resume: Resume; size: number; rounded?: boolean }) {
  if (!resume.basics.photo) return null;
  return (
    <img
      src={resume.basics.photo}
      alt="证件照"
      style={{ width: size, height: size * 1.3, objectFit: "cover", borderRadius: rounded ? "50%" : 6 }}
      className="shrink-0 ring-1 ring-black/10"
    />
  );
}

// ---------------------------------------------------------------------------
// 经典单栏
// ---------------------------------------------------------------------------
function ClassicTemplate({ resume, sty }: { resume: Resume; sty: Sty }) {
  const b = resume.basics;
  const contact = [b.email, b.phone, b.location, b.url].filter(Boolean).join("  ·  ");
  return (
    <div style={{ padding: sty.l.pageMargin, fontFamily: sty.font }}>
      <header className="flex items-start justify-between gap-4" style={{ marginBottom: sty.sGap }}>
        <div>
          <h1 style={{ fontSize: sty.base * 2.1, fontWeight: 700, lineHeight: 1.2 }}>{b.name || "你的姓名"}</h1>
          {b.label && <p style={{ fontSize: sty.base * 1.15, color: "var(--muted-foreground)", marginTop: 2 }}>{b.label}</p>}
          {contact && <p style={{ fontSize: sty.base * 0.9, color: "var(--muted-foreground)", marginTop: 6 }}>{contact}</p>}
        </div>
        <Photo resume={resume} size={sty.base * 6} />
      </header>
      {b.summary && <p style={{ fontSize: sty.base, lineHeight: sty.l.lineHeight, marginBottom: sty.sGap }}>{b.summary}</p>}
      <div style={{ display: "grid", gap: sty.sGap }}>
        {resume.sections.map((s) => <SectionBlock key={s.id} section={s} sty={sty} />)}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 现代双栏
// ---------------------------------------------------------------------------
const SIDEBAR_TYPES = new Set(["skill", "education"]);
function ModernTemplate({ resume, sty }: { resume: Resume; sty: Sty }) {
  const b = resume.basics;
  const sidebar = resume.sections.filter((s) => SIDEBAR_TYPES.has(s.type));
  const main = resume.sections.filter((s) => !SIDEBAR_TYPES.has(s.type));
  return (
    <div className="flex h-full" style={{ fontFamily: sty.font }}>
      <aside style={{ width: `${sty.l.sidebarWidthPct}%`, backgroundColor: sty.accent, color: "#fff", padding: sty.l.pageMargin * 0.7 }}>
        <Photo resume={resume} size={sty.base * 5.5} rounded />
        <h1 style={{ fontSize: sty.base * 1.8, fontWeight: 700, marginTop: 8 }}>{b.name || "你的姓名"}</h1>
        {b.label && <p style={{ fontSize: sty.base * 0.95, opacity: 0.9, marginTop: 2 }}>{b.label}</p>}
        <div style={{ marginTop: sty.iGap * 2, display: "grid", gap: 3, fontSize: sty.base * 0.85, opacity: 0.9 }}>
          {[b.email, b.phone, b.location, b.url].filter(Boolean).map((x) => <p key={x} className="break-all">{x}</p>)}
        </div>
        {b.summary && <p style={{ marginTop: sty.iGap * 2, fontSize: sty.base * 0.9, lineHeight: sty.l.lineHeight, opacity: 0.9 }}>{b.summary}</p>}
        <div style={{ marginTop: sty.sGap, display: "grid", gap: sty.sGap }}>
          {sidebar.map((s) => (
            <section key={s.id}>
              <SectionTitle title={s.title} sty={sty} light />
              <div style={{ display: "grid", gap: sty.iGap }}>
                {s.items.map((it) => <ItemBody key={it.id} item={it} sty={sty} light />)}
              </div>
            </section>
          ))}
        </div>
      </aside>
      <main style={{ flex: 1, padding: sty.l.pageMargin * 0.8 }}>
        <div style={{ display: "grid", gap: sty.sGap }}>
          {main.map((s) => <SectionBlock key={s.id} section={s} sty={sty} />)}
        </div>
      </main>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 极简（超 ATS，无彩色，细线分隔）
// ---------------------------------------------------------------------------
function MinimalTemplate({ resume, sty }: { resume: Resume; sty: Sty }) {
  const b = resume.basics;
  const contact = [b.email, b.phone, b.location, b.url].filter(Boolean).join(" | ");
  return (
    <div style={{ padding: sty.l.pageMargin, fontFamily: sty.font }}>
      <header style={{ marginBottom: sty.sGap, textAlign: "center" }}>
        {resume.basics.photo && (
          <div style={{ display: "flex", justifyContent: "center", marginBottom: sty.iGap }}>
            <Photo resume={resume} size={sty.base * 5} rounded />
          </div>
        )}
        <h1 style={{ fontSize: sty.base * 1.9, fontWeight: 600, letterSpacing: 2 }}>{b.name || "你的姓名"}</h1>
        {b.label && <p style={{ fontSize: sty.base, color: "var(--muted-foreground)", marginTop: 2 }}>{b.label}</p>}
        {contact && <p style={{ fontSize: sty.base * 0.85, color: "var(--muted-foreground)", marginTop: 4 }}>{contact}</p>}
      </header>
      {b.summary && <p style={{ fontSize: sty.base, lineHeight: sty.l.lineHeight, marginBottom: sty.sGap, textAlign: "center" }}>{b.summary}</p>}
      <div style={{ display: "grid", gap: sty.sGap }}>
        {resume.sections.map((s) => (
          <section key={s.id}>
            <h2 style={{ fontSize: sty.base * 0.95, fontWeight: 600, letterSpacing: 3, textTransform: "uppercase", borderBottom: "1px solid var(--border)", paddingBottom: 3, marginBottom: sty.iGap }}>
              {s.title}
            </h2>
            <div style={{ display: "grid", gap: sty.iGap * 1.5 }}>
              {s.items.map((it) => <ItemBody key={it.id} item={it} sty={sty} />)}
            </div>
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
  const b = resume.basics;
  const contact = [b.email, b.phone, b.location, b.url].filter(Boolean).join("  ·  ");
  return (
    <div style={{ padding: sty.l.pageMargin, fontFamily: sty.font }}>
      <header className="flex items-center justify-between gap-4" style={{ marginBottom: sty.sGap, borderBottom: `2px solid ${sty.accent}`, paddingBottom: sty.iGap }}>
        <div>
          <h1 style={{ fontSize: sty.base * 2.2, fontWeight: 700 }}>{b.name || "你的姓名"}</h1>
          {b.label && <p style={{ fontSize: sty.base * 1.1, color: sty.accent, marginTop: 2 }}>{b.label}</p>}
          {contact && <p style={{ fontSize: sty.base * 0.9, color: "var(--muted-foreground)", marginTop: 4 }}>{contact}</p>}
        </div>
        <Photo resume={resume} size={sty.base * 6} />
      </header>
      {b.summary && <p style={{ fontSize: sty.base, lineHeight: sty.l.lineHeight, marginBottom: sty.sGap, fontStyle: "italic" }}>{b.summary}</p>}
      <div style={{ display: "grid", gap: sty.sGap }}>
        {resume.sections.map((s) => <SectionBlock key={s.id} section={s} sty={sty} />)}
      </div>
    </div>
  );
}

export function ResumePreview({ resume }: { resume: Resume }) {
  const sty = useSty(resume);
  switch (resume.meta.templateId) {
    case "modern":
      return <ModernTemplate resume={resume} sty={sty} />;
    case "minimal":
      return <MinimalTemplate resume={resume} sty={sty} />;
    case "elegant":
      return <ElegantTemplate resume={resume} sty={sty} />;
    default:
      return <ClassicTemplate resume={resume} sty={sty} />;
  }
}
