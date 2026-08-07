"use client";

import {
  Document,
  Page,
  View,
  Text,
  Image,
  Font,
  pdf,
} from "@react-pdf/renderer";
import type { Resume, Section, ContentItem } from "./types";
import { htmlToLines } from "./richtext";
import { itemGap, sectionGap, pdfFontFamily } from "./layout";

/**
 * PDF 导出（@react-pdf/renderer，客户端渲染）。
 * 4 模板 + 排版细调 + 证件照；文字层为真实 <Text>（ATS 友好）。
 * 中文：Noto Sans SC / Noto Serif SC（bundled）。
 */

if (typeof window !== "undefined") {
  Font.register({
    family: "NotoSansSC",
    fonts: [
      { src: "/fonts/NotoSansSC-Regular.otf", fontWeight: "normal" },
      { src: "/fonts/NotoSansSC-Bold.otf", fontWeight: "bold" },
    ],
  });
  Font.register({
    family: "NotoSerifSC",
    fonts: [
      { src: "/fonts/NotoSerifSC-Regular.otf", fontWeight: "normal" },
      { src: "/fonts/NotoSerifSC-Bold.otf", fontWeight: "bold" },
    ],
  });
  Font.registerHyphenationCallback((word) => [word]);
}

interface PSty {
  family: string;
  base: number;
  lh: number;
  margin: number;
  sGap: number;
  iGap: number;
  accent: string;
  sidebarPct: number;
}

function sty(resume: Resume): PSty {
  const l = resume.meta.layout;
  return {
    family: pdfFontFamily(l.fontFamily),
    base: l.fontSize,
    lh: l.lineHeight,
    margin: l.pageMargin,
    sGap: sectionGap(l),
    iGap: itemGap(l),
    accent: resume.meta.theme.accentColor,
    sidebarPct: l.sidebarWidthPct,
  };
}

function fmtDate(v?: string): string {
  if (!v) return "至今";
  const [y, m] = v.split("-");
  return m ? `${y}.${m.padStart(2, "0")}` : y;
}

function ItemLines({ item, s }: { item: ContentItem; s: PSty }) {
  const lines = htmlToLines(item.text);
  return (
    <>
      {(item.heading || item.subheading) && (
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
          <Text style={{ fontSize: s.base * 1.05, fontWeight: "bold" }}>
            {item.heading}
            {item.subheading ? `  ·  ${item.subheading}` : ""}
          </Text>
          {item.dates?.start ? (
            <Text style={{ fontSize: s.base * 0.85, color: "#888" }}>
              {fmtDate(item.dates.start)} – {fmtDate(item.dates.end)}
            </Text>
          ) : null}
        </View>
      )}
      {lines.map((line, i) => (
        <Text key={i} style={{ fontSize: s.base, lineHeight: s.lh, marginTop: 1 }}>
          {line}
        </Text>
      ))}
    </>
  );
}

function SectionView({ section, s }: { section: Section; s: PSty }) {
  return (
    <View style={{ marginBottom: s.sGap }}>
      <Text
        style={{
          fontSize: s.base * 1.1,
          fontWeight: "bold",
          color: s.accent,
          borderBottom: `1 solid ${s.accent}33`,
          paddingBottom: 3,
          marginBottom: s.iGap,
        }}
      >
        {section.title}
      </Text>
      {section.items.map((it) => (
        <View key={it.id} style={{ marginBottom: s.iGap * 1.5 }}>
          <ItemLines item={it} s={s} />
        </View>
      ))}
    </View>
  );
}

function PhotoImg({ resume, width, rounded = false }: { resume: Resume; width: number; rounded?: boolean }) {
  if (!resume.basics.photo) return null;
  return (
    <Image
      src={resume.basics.photo}
      style={{ width, height: width * 1.3, objectFit: "cover", borderRadius: rounded ? width / 2 : 4 }}
    />
  );
}

function ClassicDoc({ resume, s }: { resume: Resume; s: PSty }) {
  const b = resume.basics;
  const contact = [b.email, b.phone, b.location, b.url].filter(Boolean).join("  ·  ");
  return (
    <Page size="A4" style={{ fontFamily: s.family, color: "#1a1a1a", padding: s.margin }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: s.sGap }}>
        <View>
          <Text style={{ fontSize: s.base * 2.1, fontWeight: "bold" }}>{b.name || "你的姓名"}</Text>
          {b.label ? <Text style={{ fontSize: s.base * 1.15, color: "#555", marginTop: 2 }}>{b.label}</Text> : null}
          {contact ? <Text style={{ fontSize: s.base * 0.9, color: "#666", marginTop: 4 }}>{contact}</Text> : null}
        </View>
        <PhotoImg resume={resume} width={s.base * 6} />
      </View>
      {b.summary ? <Text style={{ fontSize: s.base, lineHeight: s.lh, marginBottom: s.sGap }}>{b.summary}</Text> : null}
      {resume.sections.map((sec) => <SectionView key={sec.id} section={sec} s={s} />)}
    </Page>
  );
}

const SIDEBAR_TYPES = new Set(["skill", "education"]);
function ModernDoc({ resume, s }: { resume: Resume; s: PSty }) {
  const b = resume.basics;
  const sidebar = resume.sections.filter((x) => SIDEBAR_TYPES.has(x.type));
  const main = resume.sections.filter((x) => !SIDEBAR_TYPES.has(x.type));
  return (
    <Page size="A4" style={{ fontFamily: s.family, color: "#1a1a1a", padding: 0 }}>
      <View style={{ flexDirection: "row", minHeight: "100%" }}>
        <View style={{ width: `${s.sidebarPct}%`, backgroundColor: s.accent, color: "#fff", padding: s.margin * 0.7 }}>
          <PhotoImg resume={resume} width={s.base * 5.5} rounded />
          <Text style={{ fontSize: s.base * 1.8, fontWeight: "bold", marginTop: 6 }}>{b.name || "你的姓名"}</Text>
          {b.label ? <Text style={{ fontSize: s.base * 0.95, marginTop: 2 }}>{b.label}</Text> : null}
          <View style={{ marginTop: s.iGap, marginBottom: s.iGap }}>
            {[b.email, b.phone, b.location, b.url].filter(Boolean).map((x) => (
              <Text key={x} style={{ fontSize: s.base * 0.85, marginBottom: 1 }}>{x}</Text>
            ))}
          </View>
          {b.summary ? <Text style={{ fontSize: s.base * 0.9, lineHeight: s.lh, marginBottom: s.iGap }}>{b.summary}</Text> : null}
          {sidebar.map((sec) => (
            <View key={sec.id} style={{ marginBottom: s.sGap }}>
              <Text style={{ fontSize: s.base * 1.05, fontWeight: "bold", borderBottom: "1 solid rgba(255,255,255,0.4)", paddingBottom: 2, marginBottom: s.iGap }}>
                {sec.title}
              </Text>
              {sec.items.map((it) => (
                <View key={it.id} style={{ marginBottom: s.iGap }}>
                  {it.heading ? <Text style={{ fontSize: s.base * 0.95, fontWeight: "bold" }}>{it.heading}</Text> : null}
                  {it.subheading ? <Text style={{ fontSize: s.base * 0.85, opacity: 0.85 }}>{it.subheading}</Text> : null}
                  {htmlToLines(it.text).map((l2, i) => (
                    <Text key={i} style={{ fontSize: s.base * 0.9, lineHeight: s.lh, marginTop: 1 }}>{l2}</Text>
                  ))}
                </View>
              ))}
            </View>
          ))}
        </View>
        <View style={{ flex: 1, padding: s.margin * 0.8 }}>
          {main.map((sec) => <SectionView key={sec.id} section={sec} s={s} />)}
        </View>
      </View>
    </Page>
  );
}

function MinimalDoc({ resume, s }: { resume: Resume; s: PSty }) {
  const b = resume.basics;
  const contact = [b.email, b.phone, b.location, b.url].filter(Boolean).join(" | ");
  return (
    <Page size="A4" style={{ fontFamily: s.family, color: "#1a1a1a", padding: s.margin }}>
      <View style={{ alignItems: "center", marginBottom: s.sGap }}>
        {resume.basics.photo ? (
          <View style={{ marginBottom: s.iGap }}>
            <PhotoImg resume={resume} width={s.base * 5} rounded />
          </View>
        ) : null}
        <Text style={{ fontSize: s.base * 1.9, fontWeight: "bold", letterSpacing: 2 }}>{b.name || "你的姓名"}</Text>
        {b.label ? <Text style={{ fontSize: s.base, color: "#555", marginTop: 2 }}>{b.label}</Text> : null}
        {contact ? <Text style={{ fontSize: s.base * 0.85, color: "#666", marginTop: 3 }}>{contact}</Text> : null}
      </View>
      {b.summary ? <Text style={{ fontSize: s.base, lineHeight: s.lh, marginBottom: s.sGap, textAlign: "center" }}>{b.summary}</Text> : null}
      {resume.sections.map((sec) => (
        <View key={sec.id} style={{ marginBottom: s.sGap }}>
          <Text style={{ fontSize: s.base * 0.95, fontWeight: "bold", letterSpacing: 3, borderBottom: "1 solid #cccccc", paddingBottom: 3, marginBottom: s.iGap }}>
            {sec.title}
          </Text>
          {sec.items.map((it) => (
            <View key={it.id} style={{ marginBottom: s.iGap * 1.5 }}>
              <ItemLines item={it} s={s} />
            </View>
          ))}
        </View>
      ))}
    </Page>
  );
}

function ElegantDoc({ resume, s }: { resume: Resume; s: PSty }) {
  const b = resume.basics;
  const contact = [b.email, b.phone, b.location, b.url].filter(Boolean).join("  ·  ");
  return (
    <Page size="A4" style={{ fontFamily: s.family, color: "#1a1a1a", padding: s.margin }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", borderBottom: `2 solid ${s.accent}`, paddingBottom: s.iGap, marginBottom: s.sGap }}>
        <View>
          <Text style={{ fontSize: s.base * 2.2, fontWeight: "bold" }}>{b.name || "你的姓名"}</Text>
          {b.label ? <Text style={{ fontSize: s.base * 1.1, color: s.accent, marginTop: 2 }}>{b.label}</Text> : null}
          {contact ? <Text style={{ fontSize: s.base * 0.9, color: "#666", marginTop: 4 }}>{contact}</Text> : null}
        </View>
        <PhotoImg resume={resume} width={s.base * 6} />
      </View>
      {b.summary ? <Text style={{ fontSize: s.base, lineHeight: s.lh, marginBottom: s.sGap, fontStyle: "italic" }}>{b.summary}</Text> : null}
      {resume.sections.map((sec) => <SectionView key={sec.id} section={sec} s={s} />)}
    </Page>
  );
}

export function ResumePDFDocument({ resume }: { resume: Resume }) {
  const s = sty(resume);
  return (
    <Document title={`${resume.basics.name || "简历"}-简历`} author={resume.basics.name || "Easy Resume"}>
      {resume.meta.templateId === "modern" ? (
        <ModernDoc resume={resume} s={s} />
      ) : resume.meta.templateId === "minimal" ? (
        <MinimalDoc resume={resume} s={s} />
      ) : resume.meta.templateId === "elegant" ? (
        <ElegantDoc resume={resume} s={s} />
      ) : (
        <ClassicDoc resume={resume} s={s} />
      )}
    </Document>
  );
}

export async function exportResumePDF(resume: Resume): Promise<void> {
  const blob = await pdf(<ResumePDFDocument resume={resume} />).toBlob();
  const name = resume.basics.name?.trim() || "未命名";
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}-简历.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
