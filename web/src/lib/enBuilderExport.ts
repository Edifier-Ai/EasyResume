import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  TabStopPosition,
  TabStopType,
  TextRun,
} from "docx";

export type EnTemplateId = "classic" | "minimal" | "executive";

export interface EnExperienceEntry {
  id: string;
  role: string;
  company: string;
  location: string;
  dates: string;
  bullets: string;
}

export interface EnProjectEntry {
  id: string;
  name: string;
  stack: string;
  dates: string;
  bullets: string;
}

export interface EnEducationEntry {
  id: string;
  school: string;
  degree: string;
  dates: string;
  details: string;
}

export interface EnResumeData {
  template: EnTemplateId;
  accentHex: string;
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  summary: string;
  skills: string;
  experience: EnExperienceEntry[];
  projects: EnProjectEntry[];
  education: EnEducationEntry[];
}

export function enResumeToPlainText(data: EnResumeData): string {
  const parts: string[] = [
    data.fullName,
    data.headline,
    [data.email, data.phone, data.location, data.website].filter(Boolean).join(" | "),
    data.summary,
    "Experience",
    ...data.experience.flatMap((e) => [
      `${e.role} at ${e.company} (${e.dates})`,
      ...e.bullets.split(/\r?\n/).filter((l) => l.trim()),
    ]),
    "Projects",
    ...data.projects.flatMap((p) => [
      `${p.name} (${p.stack})`,
      ...p.bullets.split(/\r?\n/).filter((l) => l.trim()),
    ]),
    "Education",
    ...data.education.map((ed) => `${ed.degree}, ${ed.school} (${ed.dates}) ${ed.details}`),
    `Skills: ${data.skills}`,
  ];
  return parts.filter(Boolean).join("\n");
}

function splitBullets(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\-\*•▪◦\s]+/, "").trim())
    .filter(Boolean);
}

function safeFilename(fullName: string, ext: string): string {
  const slug = fullName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug || "resume"}-ats.${ext}`;
}

/**
 * Generate a watermark-free, ATS-friendly Word (.docx) file directly in the browser.
 */
export async function exportEnResumeDocx(data: EnResumeData): Promise<void> {
  const font = data.template === "executive" ? "Georgia" : "Calibri";
  const accent = data.template === "minimal" ? "111827" : data.accentHex.replace(/^#/, "").toUpperCase();
  const muted = "4B5563";
  const contactLine = [data.email, data.phone, data.location, data.website]
    .map((v) => v.trim())
    .filter(Boolean)
    .join("  |  ");

  const sectionHeading = (title: string) =>
    new Paragraph({
      spacing: { before: 220, after: 80 },
      border: {
        bottom: {
          color: accent,
          space: 4,
          style: BorderStyle.SINGLE,
          size: 6,
        },
      },
      children: [
        new TextRun({
          text: title.toUpperCase(),
          bold: true,
          size: 21,
          color: accent,
          font,
        }),
      ],
    });

  const children: Paragraph[] = [
    new Paragraph({
      alignment: data.template === "executive" ? AlignmentType.CENTER : AlignmentType.LEFT,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: data.fullName.trim() || "Your Name",
          bold: true,
          size: 36,
          color: "0F172A",
          font,
        }),
      ],
    }),
  ];

  if (data.headline.trim()) {
    children.push(
      new Paragraph({
        alignment: data.template === "executive" ? AlignmentType.CENTER : AlignmentType.LEFT,
        spacing: { after: 60 },
        children: [
          new TextRun({
            text: data.headline.trim(),
            size: 22,
            color: accent,
            font,
          }),
        ],
      })
    );
  }

  if (contactLine) {
    children.push(
      new Paragraph({
        alignment: data.template === "executive" ? AlignmentType.CENTER : AlignmentType.LEFT,
        spacing: { after: 140 },
        children: [
          new TextRun({
            text: contactLine,
            size: 19,
            color: muted,
            font,
          }),
        ],
      })
    );
  }

  if (data.summary.trim()) {
    children.push(sectionHeading("Summary"));
    children.push(
      new Paragraph({
        spacing: { after: 100, line: 276 },
        children: [new TextRun({ text: data.summary.trim(), size: 20, font, color: "1F2937" })],
      })
    );
  }

  if (data.experience.length > 0) {
    children.push(sectionHeading("Experience"));
    for (const exp of data.experience) {
      if (!exp.role.trim() && !exp.company.trim()) continue;
      children.push(
        new Paragraph({
          spacing: { before: 100, after: 40 },
          tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
          children: [
            new TextRun({ text: exp.role.trim(), bold: true, size: 21, font, color: "0F172A" }),
            ...(exp.company.trim()
              ? [new TextRun({ text: ` — ${exp.company.trim()}`, size: 21, font, color: "334155" })]
              : []),
            ...(exp.dates.trim()
              ? [new TextRun({ text: `\t${exp.dates.trim()}`, size: 19, color: muted, font })]
              : []),
          ],
        })
      );
      if (exp.location.trim()) {
        children.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [new TextRun({ text: exp.location.trim(), italics: true, size: 18, color: muted, font })],
          })
        );
      }
      for (const bullet of splitBullets(exp.bullets)) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 45, line: 268 },
            children: [new TextRun({ text: bullet, size: 20, font, color: "1F2937" })],
          })
        );
      }
    }
  }

  const nonEmptyProjects = data.projects.filter((p) => p.name.trim() || p.bullets.trim());
  if (nonEmptyProjects.length > 0) {
    children.push(sectionHeading("Projects"));
    for (const proj of nonEmptyProjects) {
      children.push(
        new Paragraph({
          spacing: { before: 90, after: 40 },
          tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
          children: [
            new TextRun({ text: proj.name.trim(), bold: true, size: 21, font, color: "0F172A" }),
            ...(proj.stack.trim()
              ? [new TextRun({ text: ` | ${proj.stack.trim()}`, size: 19, color: muted, font })]
              : []),
            ...(proj.dates.trim()
              ? [new TextRun({ text: `\t${proj.dates.trim()}`, size: 19, color: muted, font })]
              : []),
          ],
        })
      );
      for (const bullet of splitBullets(proj.bullets)) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 45, line: 268 },
            children: [new TextRun({ text: bullet, size: 20, font, color: "1F2937" })],
          })
        );
      }
    }
  }

  const nonEmptyEdu = data.education.filter((e) => e.school.trim() || e.degree.trim());
  if (nonEmptyEdu.length > 0) {
    children.push(sectionHeading("Education"));
    for (const edu of nonEmptyEdu) {
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 40 },
          tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
          children: [
            new TextRun({ text: edu.school.trim(), bold: true, size: 21, font, color: "0F172A" }),
            ...(edu.degree.trim()
              ? [new TextRun({ text: ` — ${edu.degree.trim()}`, size: 20, font, color: "334155" })]
              : []),
            ...(edu.dates.trim()
              ? [new TextRun({ text: `\t${edu.dates.trim()}`, size: 19, color: muted, font })]
              : []),
          ],
        })
      );
      if (edu.details.trim()) {
        children.push(
          new Paragraph({
            spacing: { after: 60 },
            children: [new TextRun({ text: edu.details.trim(), size: 19, color: muted, font })],
          })
        );
      }
    }
  }

  if (data.skills.trim()) {
    children.push(sectionHeading("Skills"));
    children.push(
      new Paragraph({
        spacing: { after: 80, line: 276 },
        children: [new TextRun({ text: data.skills.trim(), size: 20, font, color: "1F2937" })],
      })
    );
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: 12240, height: 15840 }, // US Letter 8.5 x 11 in
            margin: { top: 864, right: 936, bottom: 864, left: 936 },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, safeFilename(data.fullName, "docx"));
}

/**
 * Generate a real selectable-text, ATS-friendly vector PDF in the browser using built-in
 * PDF standard fonts (Helvetica / Times-Roman) with 0 KB external font download.
 */
export async function exportEnResumePdf(data: EnResumeData): Promise<void> {
  const React = await import("react");
  const { Document: PdfDocument, Page, StyleSheet, Text, View, pdf } = await import(
    "@react-pdf/renderer"
  );

  const isSerif = data.template === "executive";
  const fontRegular = isSerif ? "Times-Roman" : "Helvetica";
  const fontBold = isSerif ? "Times-Bold" : "Helvetica-Bold";
  const accent = data.template === "minimal" ? "#111827" : data.accentHex;
  const centered = data.template === "executive";

  const styles = StyleSheet.create({
    page: {
      paddingTop: 34,
      paddingBottom: 34,
      paddingHorizontal: 40,
      fontFamily: fontRegular,
      fontSize: 9.8,
      lineHeight: 1.4,
      color: "#1f2937",
    },
    header: {
      marginBottom: 10,
      alignItems: centered ? "center" : "flex-start",
    },
    name: {
      fontFamily: fontBold,
      fontSize: 19,
      color: "#0f172a",
      marginBottom: 3,
    },
    headline: {
      fontSize: 10.5,
      color: accent,
      marginBottom: 4,
    },
    contact: {
      fontSize: 9,
      color: "#4b5563",
    },
    section: {
      marginTop: 10,
    },
    sectionTitle: {
      fontFamily: fontBold,
      fontSize: 10,
      color: accent,
      textTransform: "uppercase",
      letterSpacing: 0.8,
      borderBottomWidth: 1,
      borderBottomColor: accent,
      paddingBottom: 2,
      marginBottom: 5,
    },
    entryHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "baseline",
      marginTop: 4,
      marginBottom: 2,
    },
    entryTitle: {
      fontFamily: fontBold,
      fontSize: 10,
      color: "#0f172a",
    },
    entrySub: {
      fontSize: 9.5,
      color: "#334155",
    },
    entryDates: {
      fontSize: 8.8,
      color: "#4b5563",
    },
    bulletRow: {
      flexDirection: "row",
      marginBottom: 2.2,
      paddingLeft: 4,
    },
    bulletDot: {
      width: 10,
      fontSize: 9.8,
      color: accent,
    },
    bulletText: {
      flex: 1,
      fontSize: 9.6,
    },
  });

  const contactText = [data.email, data.phone, data.location, data.website]
    .map((v) => v.trim())
    .filter(Boolean)
    .join("  |  ");

  const docElement = React.createElement(
    PdfDocument,
    { title: `${data.fullName || "Resume"} - ATS Resume` },
    React.createElement(
      Page,
      { size: "LETTER", style: styles.page },
      React.createElement(
        View,
        { style: styles.header },
        React.createElement(Text, { style: styles.name }, data.fullName.trim() || "Your Name"),
        data.headline.trim()
          ? React.createElement(Text, { style: styles.headline }, data.headline.trim())
          : null,
        contactText ? React.createElement(Text, { style: styles.contact }, contactText) : null
      ),
      data.summary.trim()
        ? React.createElement(
            View,
            { style: styles.section },
            React.createElement(Text, { style: styles.sectionTitle }, "Summary"),
            React.createElement(Text, null, data.summary.trim())
          )
        : null,
      data.experience.some((e) => e.role.trim() || e.company.trim())
        ? React.createElement(
            View,
            { style: styles.section },
            React.createElement(Text, { style: styles.sectionTitle }, "Experience"),
            ...data.experience
              .filter((e) => e.role.trim() || e.company.trim())
              .map((exp) =>
                React.createElement(
                  View,
                  { key: exp.id, style: { marginBottom: 5 } },
                  React.createElement(
                    View,
                    { style: styles.entryHeader },
                    React.createElement(
                      Text,
                      null,
                      React.createElement(Text, { style: styles.entryTitle }, exp.role.trim()),
                      exp.company.trim()
                        ? React.createElement(
                            Text,
                            { style: styles.entrySub },
                            ` — ${exp.company.trim()}${exp.location.trim() ? ` (${exp.location.trim()})` : ""}`
                          )
                        : null
                    ),
                    exp.dates.trim()
                      ? React.createElement(Text, { style: styles.entryDates }, exp.dates.trim())
                      : null
                  ),
                  ...splitBullets(exp.bullets).map((b, idx) =>
                    React.createElement(
                      View,
                      { key: `${exp.id}-b-${idx}`, style: styles.bulletRow },
                      React.createElement(Text, { style: styles.bulletDot }, "•"),
                      React.createElement(Text, { style: styles.bulletText }, b)
                    )
                  )
                )
              )
          )
        : null,
      data.projects.some((p) => p.name.trim() || p.bullets.trim())
        ? React.createElement(
            View,
            { style: styles.section },
            React.createElement(Text, { style: styles.sectionTitle }, "Projects"),
            ...data.projects
              .filter((p) => p.name.trim() || p.bullets.trim())
              .map((proj) =>
                React.createElement(
                  View,
                  { key: proj.id, style: { marginBottom: 4 } },
                  React.createElement(
                    View,
                    { style: styles.entryHeader },
                    React.createElement(
                      Text,
                      null,
                      React.createElement(Text, { style: styles.entryTitle }, proj.name.trim()),
                      proj.stack.trim()
                        ? React.createElement(Text, { style: styles.entrySub }, ` | ${proj.stack.trim()}`)
                        : null
                    ),
                    proj.dates.trim()
                      ? React.createElement(Text, { style: styles.entryDates }, proj.dates.trim())
                      : null
                  ),
                  ...splitBullets(proj.bullets).map((b, idx) =>
                    React.createElement(
                      View,
                      { key: `${proj.id}-b-${idx}`, style: styles.bulletRow },
                      React.createElement(Text, { style: styles.bulletDot }, "•"),
                      React.createElement(Text, { style: styles.bulletText }, b)
                    )
                  )
                )
              )
          )
        : null,
      data.education.some((e) => e.school.trim() || e.degree.trim())
        ? React.createElement(
            View,
            { style: styles.section },
            React.createElement(Text, { style: styles.sectionTitle }, "Education"),
            ...data.education
              .filter((e) => e.school.trim() || e.degree.trim())
              .map((edu) =>
                React.createElement(
                  View,
                  { key: edu.id, style: { marginBottom: 3 } },
                  React.createElement(
                    View,
                    { style: styles.entryHeader },
                    React.createElement(
                      Text,
                      null,
                      React.createElement(Text, { style: styles.entryTitle }, edu.school.trim()),
                      edu.degree.trim()
                        ? React.createElement(Text, { style: styles.entrySub }, ` — ${edu.degree.trim()}`)
                        : null
                    ),
                    edu.dates.trim()
                      ? React.createElement(Text, { style: styles.entryDates }, edu.dates.trim())
                      : null
                  ),
                  edu.details.trim()
                    ? React.createElement(Text, { style: styles.entryDates }, edu.details.trim())
                    : null
                )
              )
          )
        : null,
      data.skills.trim()
        ? React.createElement(
            View,
            { style: styles.section },
            React.createElement(Text, { style: styles.sectionTitle }, "Skills"),
            React.createElement(Text, null, data.skills.trim())
          )
        : null
    )
  );

  const blob = await pdf(docElement).toBlob();
  triggerBlobDownload(blob, safeFilename(data.fullName, "pdf"));
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
