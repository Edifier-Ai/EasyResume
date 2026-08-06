import type { ContentItem, Resume, Section } from "@/lib/types";

/**
 * 简历预览模板（Web）。
 * 与 PDF 模板（components/pdf）保持视觉一致，但使用 DOM/Tailwind 渲染。
 * 富文本正文来自 Tiptap（用户自有内容，Local First，无跨用户注入风险）。
 */

function DateRange({ item }: { item: ContentItem }) {
  if (!item.dates?.start) return null;
  const fmt = (v?: string) => {
    if (!v) return "至今";
    const [y, m] = v.split("-");
    return m ? `${y}.${m.padStart(2, "0")}` : y;
  };
  return (
    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
      {fmt(item.dates.start)} – {fmt(item.dates.end)}
    </span>
  );
}

function ItemHeading({ item }: { item: ContentItem }) {
  if (!item.heading && !item.subheading) return null;
  return (
    <div className="flex items-baseline justify-between gap-3">
      <div className="flex flex-wrap items-baseline gap-x-2">
        {item.heading && (
          <span className="font-semibold text-[13px]">{item.heading}</span>
        )}
        {item.subheading && (
          <span className="text-[12px] text-muted-foreground">
            {item.subheading}
          </span>
        )}
      </div>
      <DateRange item={item} />
    </div>
  );
}

function ItemBody({ item }: { item: ContentItem }) {
  return (
    <>
      <ItemHeading item={item} />
      {item.text && (
        <div
          className="resume-rich text-[12px] leading-relaxed text-foreground/90 [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4 [&_p]:my-0.5"
          dangerouslySetInnerHTML={{ __html: item.text }}
        />
      )}
    </>
  );
}

function SectionBlock({
  section,
  accent,
  className = "",
  titleClassName = "",
}: {
  section: Section;
  accent: string;
  className?: string;
  titleClassName?: string;
}) {
  if (section.items.length === 0 && !section.title) return null;
  return (
    <section className={className}>
      <h2
        className={`mb-2 border-b pb-1 text-[13px] font-bold uppercase tracking-wide ${titleClassName}`}
        style={{ color: accent, borderColor: `${accent}33` }}
      >
        {section.title}
      </h2>
      <div className="space-y-3">
        {section.items.map((item) => (
          <div key={item.id} className="space-y-1">
            <ItemBody item={item} />
          </div>
        ))}
      </div>
    </section>
  );
}

function ContactLine({ resume }: { resume: Resume }) {
  const b = resume.basics;
  const parts = [b.email, b.phone, b.location, b.url].filter(Boolean);
  if (parts.length === 0) return null;
  return (
    <p className="text-[11px] text-muted-foreground">
      {parts.join("  ·  ")}
    </p>
  );
}

// ---------------------------------------------------------------------------
// 经典单栏（最 ATS 友好）
// ---------------------------------------------------------------------------

function ClassicTemplate({ resume }: { resume: Resume }) {
  const accent = resume.meta.theme.accentColor;
  const b = resume.basics;
  return (
    <div className="flex h-full flex-col p-10">
      <header className="mb-5">
        <h1 className="text-[26px] font-bold leading-tight">{b.name || "你的姓名"}</h1>
        {b.label && <p className="mt-0.5 text-[14px] text-muted-foreground">{b.label}</p>}
        <div className="mt-2">
          <ContactLine resume={resume} />
        </div>
        {b.summary && (
          <p className="mt-3 text-[12px] leading-relaxed text-foreground/90">{b.summary}</p>
        )}
      </header>
      <div className="space-y-5">
        {resume.sections.map((section) => (
          <SectionBlock key={section.id} section={section} accent={accent} />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 现代双栏
// ---------------------------------------------------------------------------

const SIDEBAR_TYPES = new Set(["skill", "education"]);

function ModernTemplate({ resume }: { resume: Resume }) {
  const accent = resume.meta.theme.accentColor;
  const b = resume.basics;
  const sidebar = resume.sections.filter((s) => SIDEBAR_TYPES.has(s.type));
  const main = resume.sections.filter((s) => !SIDEBAR_TYPES.has(s.type));

  return (
    <div className="flex h-full">
      {/* Sidebar */}
      <aside
        className="w-[34%] shrink-0 p-7 text-white"
        style={{ backgroundColor: accent }}
      >
        <h1 className="text-[22px] font-bold leading-tight">{b.name || "你的姓名"}</h1>
        {b.label && <p className="mt-1 text-[12px] opacity-90">{b.label}</p>}
        <div className="mt-4 space-y-1 text-[11px] opacity-90">
          {[b.email, b.phone, b.location, b.url].filter(Boolean).map((line) => (
            <p key={line} className="break-all">{line}</p>
          ))}
        </div>
        {b.summary && (
          <p className="mt-4 text-[11px] leading-relaxed opacity-90">{b.summary}</p>
        )}
        <div className="mt-5 space-y-5">
          {sidebar.map((section) => (
            <section key={section.id}>
              <h2 className="mb-2 border-b border-white/30 pb-1 text-[12px] font-bold uppercase tracking-wide text-white">
                {section.title}
              </h2>
              <div className="space-y-2">
                {section.items.map((item) => (
                  <div key={item.id} className="space-y-0.5">
                    {item.heading && (
                      <p className="text-[12px] font-semibold">{item.heading}</p>
                    )}
                    {item.subheading && (
                      <p className="text-[11px] opacity-80">{item.subheading}</p>
                    )}
                    {item.text && (
                      <div
                        className="text-[11px] leading-relaxed opacity-90 [&_ul]:list-disc [&_ul]:pl-4 [&_p]:my-0.5"
                        dangerouslySetInnerHTML={{ __html: item.text }}
                      />
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 p-8">
        <div className="space-y-5">
          {main.map((section) => (
            <SectionBlock key={section.id} section={section} accent={accent} />
          ))}
        </div>
      </main>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function ResumePreview({ resume }: { resume: Resume }) {
  if (resume.meta.templateId === "modern") {
    return <ModernTemplate resume={resume} />;
  }
  return <ClassicTemplate resume={resume} />;
}
