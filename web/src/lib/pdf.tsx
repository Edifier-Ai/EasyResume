"use client";

import {
  Document,
  Page,
  View,
  Text,
  StyleSheet,
  Font,
  pdf,
} from "@react-pdf/renderer";
import type { Resume, Section } from "./types";
import { htmlToLines } from "./richtext";

/**
 * PDF 导出（@react-pdf/renderer，客户端渲染）。
 * - A4 分页正确、无内容截断（react-pdf 自动分页）
 * - 文字层全部为真实 <Text>，可选可复制（ATS 解析友好）
 * - 中文字体：Noto Sans SC（bundled），注册 Regular + Bold
 */

// 注册中文字体（只需注册一次）
if (typeof window !== "undefined") {
  Font.register({
    family: "NotoSansSC",
    fonts: [
      { src: "/fonts/NotoSansSC-Regular.otf", fontWeight: "normal" },
      { src: "/fonts/NotoSansSC-Bold.otf", fontWeight: "bold" },
    ],
  });
  // 连字符会打断中文排版
  Font.registerHyphenationCallback((word) => [word]);
}

const styles = StyleSheet.create({
  page: {
    fontFamily: "NotoSansSC",
    fontSize: 9,
    color: "#1a1a1a",
    lineHeight: 1.45,
    padding: "36 40",
  },
  name: { fontSize: 20, fontWeight: "bold", marginBottom: 2 },
  label: { fontSize: 11, color: "#555", marginBottom: 4 },
  contact: { fontSize: 8.5, color: "#666", marginBottom: 2 },
  summary: { fontSize: 9, color: "#333", marginTop: 6, marginBottom: 4 },
  sectionTitle: {
    fontSize: 10.5,
    fontWeight: "bold",
    textTransform: "uppercase",
    marginTop: 12,
    marginBottom: 4,
    paddingBottom: 2,
    borderBottom: "1 solid #e2e2e2",
  },
  item: { marginBottom: 8 },
  itemHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
  },
  itemHeading: { fontSize: 9.5, fontWeight: "bold" },
  itemSubheading: { fontSize: 9, color: "#555", marginLeft: 6 },
  itemDates: { fontSize: 8, color: "#888" },
  line: { marginTop: 1 },
  // modern
  modernRow: { flexDirection: "row", minHeight: "100%" },
  sidebar: {
    width: "32%",
    padding: "28 20",
    color: "#ffffff",
  },
  sidebarSectionTitle: {
    fontSize: 9.5,
    fontWeight: "bold",
    textTransform: "uppercase",
    marginTop: 12,
    marginBottom: 4,
    borderBottom: "1 solid rgba(255,255,255,0.4)",
    paddingBottom: 2,
  },
  main: { flex: 1, padding: "30 26" },
});

function fmtDate(v?: string): string {
  if (!v) return "至今";
  const [y, m] = v.split("-");
  return m ? `${y}.${m.padStart(2, "0")}` : y;
}

function ItemBlock({ item, accent }: { item: Section["items"][number]; accent: string }) {
  const lines = htmlToLines(item.text);
  const hasHeader = item.heading || item.subheading || item.dates?.start;
  return (
    <View style={styles.item}>
      {hasHeader && (
        <View style={styles.itemHeaderRow}>
          <View style={{ flexDirection: "row", alignItems: "baseline" }}>
            {item.heading ? <Text style={styles.itemHeading}>{item.heading}</Text> : null}
            {item.subheading ? (
              <Text style={styles.itemSubheading}>{item.subheading}</Text>
            ) : null}
          </View>
          {item.dates?.start ? (
            <Text style={styles.itemDates}>
              {fmtDate(item.dates.start)} – {fmtDate(item.dates.end)}
            </Text>
          ) : null}
        </View>
      )}
      {lines.map((line, i) => (
        <Text key={i} style={styles.line}>
          {line}
        </Text>
      ))}
    </View>
  );
}

function ClassicDoc({ resume }: { resume: Resume }) {
  const accent = resume.meta.theme.accentColor;
  const b = resume.basics;
  const contact = [b.email, b.phone, b.location, b.url].filter(Boolean).join("  ·  ");
  return (
    <Page size="A4" style={styles.page}>
      <Text style={styles.name}>{b.name || "你的姓名"}</Text>
      {b.label ? <Text style={styles.label}>{b.label}</Text> : null}
      {contact ? <Text style={styles.contact}>{contact}</Text> : null}
      {b.summary ? <Text style={styles.summary}>{b.summary}</Text> : null}
      {resume.sections.map((section) => (
        <View key={section.id}>
          <Text style={[styles.sectionTitle, { color: accent }]}>{section.title}</Text>
          {section.items.map((item) => (
            <ItemBlock key={item.id} item={item} accent={accent} />
          ))}
        </View>
      ))}
    </Page>
  );
}

const SIDEBAR_TYPES = new Set(["skill", "education"]);

function ModernDoc({ resume }: { resume: Resume }) {
  const accent = resume.meta.theme.accentColor;
  const b = resume.basics;
  const sidebar = resume.sections.filter((s) => SIDEBAR_TYPES.has(s.type));
  const main = resume.sections.filter((s) => !SIDEBAR_TYPES.has(s.type));
  const contactLines = [b.email, b.phone, b.location, b.url].filter(Boolean);

  return (
    <Page size="A4" style={[styles.page, { padding: 0 }]}>
      <View style={styles.modernRow}>
        <View style={[styles.sidebar, { backgroundColor: accent }]}>
          <Text style={{ fontSize: 17, fontWeight: "bold" }}>{b.name || "你的姓名"}</Text>
          {b.label ? <Text style={{ fontSize: 9.5, marginTop: 3 }}>{b.label}</Text> : null}
          <View style={{ marginTop: 10 }}>
            {contactLines.map((line) => (
              <Text key={line} style={{ fontSize: 8, marginBottom: 1 }}>
                {line}
              </Text>
            ))}
          </View>
          {b.summary ? (
            <Text style={{ fontSize: 8.5, marginTop: 10 }}>{b.summary}</Text>
          ) : null}
          {sidebar.map((section) => (
            <View key={section.id}>
              <Text style={styles.sidebarSectionTitle}>{section.title}</Text>
              {section.items.map((item) => (
                <View key={item.id} style={{ marginBottom: 6 }}>
                  {item.heading ? (
                    <Text style={{ fontSize: 9, fontWeight: "bold" }}>{item.heading}</Text>
                  ) : null}
                  {item.subheading ? (
                    <Text style={{ fontSize: 8, opacity: 0.85 }}>{item.subheading}</Text>
                  ) : null}
                  {htmlToLines(item.text).map((line, i) => (
                    <Text key={i} style={{ fontSize: 8, marginTop: 1 }}>
                      {line}
                    </Text>
                  ))}
                </View>
              ))}
            </View>
          ))}
        </View>
        <View style={styles.main}>
          {main.map((section) => (
            <View key={section.id}>
              <Text style={[styles.sectionTitle, { color: accent }]}>{section.title}</Text>
              {section.items.map((item) => (
                <ItemBlock key={item.id} item={item} accent={accent} />
              ))}
            </View>
          ))}
        </View>
      </View>
    </Page>
  );
}

export function ResumePDFDocument({ resume }: { resume: Resume }) {
  return (
    <Document
      title={`${resume.basics.name || "简历"}-简历`}
      author={resume.basics.name || "Easy Resume"}
    >
      {resume.meta.templateId === "modern" ? (
        <ModernDoc resume={resume} />
      ) : (
        <ClassicDoc resume={resume} />
      )}
    </Document>
  );
}

/** 生成并下载 PDF（文件名默认"姓名-简历.pdf"） */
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
