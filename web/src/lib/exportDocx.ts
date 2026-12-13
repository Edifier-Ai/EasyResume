import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  Packer,
  Paragraph,
  TabStopPosition,
  TabStopType,
  TextRun,
  UnderlineType,
  type IParagraphOptions,
  type ParagraphChild,
} from "docx";
import type { ContentItem, Resume, Section } from "./types";
import { parseRichTextBlocks, type RichTextAlign, type RichTextSpan } from "./richtext";

export const DOCX_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const A4_WIDTH_TWIPS = 11906; // 210mm
const A4_HEIGHT_TWIPS = 16838; // 297mm

function normalizeHexColor(color: string | undefined, fallback: string): string {
  if (!color) return fallback;
  const raw = color.trim().replace(/^#/, "");
  if (/^[0-9a-f]{6}$/i.test(raw)) return raw.toUpperCase();
  if (/^[0-9a-f]{3}$/i.test(raw)) {
    return raw
      .split("")
      .map((c) => `${c}${c}`)
      .join("")
      .toUpperCase();
  }
  return fallback;
}

function resolveDocxFontSpec(fontFamily: Resume["meta"]["layout"]["fontFamily"]) {
  if (fontFamily === "serif") {
    return {
      name: "SimSun",
      eastAsia: "SimSun",
      ascii: "Georgia",
      hAnsi: "Georgia",
      cs: "SimSun",
    };
  }
  return {
    name: "Microsoft YaHei",
    eastAsia: "Microsoft YaHei",
    ascii: "Calibri",
    hAnsi: "Calibri",
    cs: "Microsoft YaHei",
  };
}

function mapAlignment(align: RichTextAlign | undefined): (typeof AlignmentType)[keyof typeof AlignmentType] {
  switch (align) {
    case "center":
      return AlignmentType.CENTER;
    case "right":
      return AlignmentType.RIGHT;
    case "justify":
      return AlignmentType.JUSTIFIED;
    default:
      return AlignmentType.LEFT;
  }
}

function formatDateRange(item: ContentItem): string {
  const start = item.dates?.start?.trim();
  if (!start) return "";
  const fmt = (v: string) => {
    const [y, m] = v.split("-");
    return m ? `${y}.${m.padStart(2, "0")}` : y;
  };
  const startStr = fmt(start);
  if (item.dates?.end === undefined) return startStr;
  const end = item.dates.end.trim();
  return `${startStr} – ${end ? fmt(end) : "至今"}`;
}

function educationSubtitle(item: ContentItem): string {
  return [item.major, item.degree, item.gpa ? `GPA ${item.gpa}` : ""]
    .filter(Boolean)
    .join(" · ");
}

function safeExternalUrl(url: string): string | null {
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

function spansToDocxChildren(
  spans: RichTextSpan[],
  font: ReturnType<typeof resolveDocxFontSpec>,
  sizeHalfPoints: number,
  accentHex: string
): ParagraphChild[] {
  const children: ParagraphChild[] = [];
  for (const span of spans) {
    const colorHex = span.href
      ? accentHex
      : span.color
        ? normalizeHexColor(span.color, "1F2937")
        : "1F2937";
    const lines = span.text.split("\n");
    const runs = lines.map(
      (part, index) =>
        new TextRun({
          text: part,
          break: index > 0 ? 1 : undefined,
          bold: Boolean(span.bold),
          italics: Boolean(span.italic),
          underline: span.underline || span.href ? { type: UnderlineType.SINGLE } : undefined,
          color: colorHex,
          size: sizeHalfPoints,
          font,
        })
    );
    const href = span.href ? safeExternalUrl(span.href) : null;
    if (href) {
      children.push(
        new ExternalHyperlink({
          link: href,
          children: runs,
        })
      );
    } else {
      children.push(...runs);
    }
  }
  return children;
}

function buildSectionParagraphs(
  section: Section,
  font: ReturnType<typeof resolveDocxFontSpec>,
  baseHalfPoints: number,
  accentHex: string
): Paragraph[] {
  const items = section.items.filter((i) => i.visible ?? true);
  if (items.length === 0) return [];

  const paragraphs: Paragraph[] = [];

  // 模块标题（底部细线 + keepNext 防止孤行）
  paragraphs.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      keepNext: true,
      spacing: { before: 220, after: 100 },
      border: {
        bottom: {
          color: accentHex,
          space: 4,
          style: BorderStyle.SINGLE,
          size: 8,
        },
      },
      children: [
        new TextRun({
          text: section.title,
          bold: true,
          color: accentHex,
          size: baseHalfPoints + 6,
          font,
        }),
      ],
    })
  );

  for (const item of items) {
    const sub = section.type === "education" ? educationSubtitle(item) : item.subheading?.trim() || "";
    const heading = item.heading?.trim() || "";
    const dateRange = formatDateRange(item);

    if (heading || sub || dateRange) {
      const headerChildren: ParagraphChild[] = [];
      if (heading) {
        headerChildren.push(
          new TextRun({
            text: heading,
            bold: true,
            color: "111827",
            size: baseHalfPoints + 2,
            font,
          })
        );
      }
      if (sub) {
        headerChildren.push(
          new TextRun({
            text: heading ? `  ·  ${sub}` : sub,
            color: "4B5563",
            size: baseHalfPoints,
            font,
          })
        );
      }
      if (dateRange) {
        headerChildren.push(
          new TextRun({
            text: `\t${dateRange}`,
            color: "6B7280",
            size: Math.max(16, baseHalfPoints - 2),
            font,
          })
        );
      }

      paragraphs.push(
        new Paragraph({
          keepNext: Boolean(item.text),
          spacing: { before: 100, after: 40 },
          tabStops: [
            {
              type: TabStopType.RIGHT,
              position: TabStopPosition.MAX,
            },
          ],
          children: headerChildren,
        })
      );
    }

    if (section.type === "project" && item.link) {
      const href = safeExternalUrl(item.link);
      const linkText = item.linkLabel?.trim() || item.link.trim();
      paragraphs.push(
        new Paragraph({
          spacing: { before: 20, after: 40 },
          children: href
            ? [
                new TextRun({ text: "链接：", color: "6B7280", size: Math.max(16, baseHalfPoints - 2), font }),
                new ExternalHyperlink({
                  link: href,
                  children: [
                    new TextRun({
                      text: linkText,
                      color: accentHex,
                      underline: { type: UnderlineType.SINGLE },
                      size: Math.max(16, baseHalfPoints - 2),
                      font,
                    }),
                  ],
                }),
              ]
            : [
                new TextRun({
                  text: `链接：${linkText}`,
                  color: "6B7280",
                  size: Math.max(16, baseHalfPoints - 2),
                  font,
                }),
              ],
        })
      );
    }

    const blocks = parseRichTextBlocks(item.text);
    for (const block of blocks) {
      if (block.kind === "break") {
        paragraphs.push(new Paragraph({ spacing: { before: 40, after: 40 }, children: [] }));
        continue;
      }
      const inlineChildren = spansToDocxChildren(block.spans, font, baseHalfPoints, accentHex);
      if (inlineChildren.length === 0) continue;

      if (block.kind === "listItem") {
        const depth = Math.max(0, Math.min(3, block.depth ?? 0));
        if (block.listType === "ol") {
          paragraphs.push(
            new Paragraph({
              alignment: mapAlignment(block.align),
              indent: { left: 360 + depth * 280, hanging: 220 },
              spacing: { before: 20, after: 40, line: 300 },
              children: [
                new TextRun({
                  text: `${block.order ?? 1}. `,
                  color: "374151",
                  size: baseHalfPoints,
                  font,
                }),
                ...inlineChildren,
              ],
            })
          );
        } else {
          paragraphs.push(
            new Paragraph({
              alignment: mapAlignment(block.align),
              bullet: { level: depth },
              spacing: { before: 20, after: 40, line: 300 },
              children: inlineChildren,
            })
          );
        }
      } else {
        const opts: IParagraphOptions = {
          alignment: mapAlignment(block.align),
          spacing: { before: 20, after: 50, line: 300 },
          children: inlineChildren,
        };
        paragraphs.push(new Paragraph(opts));
      }
    }
  }

  return paragraphs;
}

/** 构造标准无水印 Word（.docx）文档对象（兼容微软雅黑/宋体中文排版） */
export function buildResumeDocxDocument(resume: Resume): Document {
  const b = resume.basics;
  const layout = resume.meta.layout;
  const font = resolveDocxFontSpec(layout.fontFamily);
  const accentHex = normalizeHexColor(resume.meta.theme.accentColor, "2563EB");
  // Word 字号以半磅为单位（10.5pt = 21 half-points）
  const baseHalfPoints = Math.max(18, Math.min(28, Math.round(layout.fontSize * 0.75 * 2)));
  const align =
    b.layout === "center"
      ? AlignmentType.CENTER
      : b.layout === "right"
        ? AlignmentType.RIGHT
        : AlignmentType.LEFT;

  const showName = b.fieldOrder.find((f) => f.key === "name")?.visible ?? true;
  const showLabel = b.fieldOrder.find((f) => f.key === "label")?.visible ?? true;
  const showSummary = b.fieldOrder.find((f) => f.key === "summary")?.visible ?? true;

  const children: Paragraph[] = [];

  if (showName) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.TITLE,
        alignment: align,
        spacing: { before: 0, after: 60 },
        children: [
          new TextRun({
            text: b.name?.trim() || "我的简历",
            bold: true,
            color: "111827",
            size: Math.max(36, baseHalfPoints * 2),
            font,
          }),
        ],
      })
    );
  }

  if (showLabel && b.label?.trim()) {
    children.push(
      new Paragraph({
        alignment: align,
        spacing: { before: 0, after: 80 },
        children: [
          new TextRun({
            text: b.label.trim(),
            color: "4B5563",
            size: baseHalfPoints + 4,
            font,
          }),
        ],
      })
    );
  }

  // 基础联系方式与自定义字段行
  const contactEntries: Array<{ text: string; href: string | null }> = [];
  for (const field of b.fieldOrder) {
    if (!field.visible || field.key === "name" || field.key === "label" || field.key === "summary") {
      continue;
    }
    const val = (b[field.key] ?? "").trim();
    if (!val) continue;
    contactEntries.push({ text: val, href: safeExternalUrl(val) });
  }
  for (const custom of b.customFields) {
    if (!(custom.visible ?? true) || !custom.value?.trim()) continue;
    const val = custom.value.trim();
    const labelPrefix = custom.displayLabel && custom.label?.trim() ? `${custom.label.trim()}：` : "";
    contactEntries.push({
      text: `${labelPrefix}${val}`,
      href: safeExternalUrl(val),
    });
  }

  if (contactEntries.length > 0) {
    const contactRuns: ParagraphChild[] = [];
    contactEntries.forEach((entry, idx) => {
      if (idx > 0) {
        contactRuns.push(
          new TextRun({
            text: "  |  ",
            color: "9CA3AF",
            size: Math.max(16, baseHalfPoints - 2),
            font,
          })
        );
      }
      if (entry.href) {
        contactRuns.push(
          new ExternalHyperlink({
            link: entry.href,
            children: [
              new TextRun({
                text: entry.text,
                color: accentHex,
                underline: { type: UnderlineType.SINGLE },
                size: Math.max(16, baseHalfPoints - 2),
                font,
              }),
            ],
          })
        );
      } else {
        contactRuns.push(
          new TextRun({
            text: entry.text,
            color: "4B5563",
            size: Math.max(16, baseHalfPoints - 2),
            font,
          })
        );
      }
    });
    children.push(
      new Paragraph({
        alignment: align,
        spacing: { before: 0, after: 100 },
        children: contactRuns,
      })
    );
  }

  if (showSummary && b.summary?.trim()) {
    children.push(
      new Paragraph({
        alignment: align,
        spacing: { before: 40, after: 120, line: 300 },
        children: [
          new TextRun({
            text: b.summary.trim(),
            color: "374151",
            size: baseHalfPoints,
            font,
          }),
        ],
      })
    );
  }

  for (const section of resume.sections.filter((s) => s.visible ?? true)) {
    children.push(...buildSectionParagraphs(section, font, baseHalfPoints, accentHex));
  }

  const marginTwips = Math.max(560, Math.min(1440, Math.round(layout.pageMargin * 20)));

  return new Document({
    title: b.name?.trim() ? `${b.name.trim()}-简历` : "我的简历",
    creator: b.name?.trim() || "Easy Resume",
    styles: {
      default: {
        document: {
          run: {
            font,
            size: baseHalfPoints,
            color: "1F2937",
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: A4_WIDTH_TWIPS,
              height: A4_HEIGHT_TWIPS,
            },
            margin: {
              top: marginTwips,
              bottom: marginTwips,
              left: marginTwips,
              right: marginTwips,
            },
          },
        },
        children,
      },
    ],
  });
}

/** 生成标准 OOXML `.docx` 二进制字节（支持 Node 单元测试与浏览器） */
export async function generateResumeDocxBytes(resume: Resume): Promise<Uint8Array> {
  const doc = buildResumeDocxDocument(resume);
  const arrayBuffer = await Packer.toArrayBuffer(doc);
  return new Uint8Array(arrayBuffer);
}

/** 生成标准 `.docx` Blob 供浏览器下载 */
export async function generateResumeDocxBlob(resume: Resume): Promise<Blob> {
  const bytes = await generateResumeDocxBytes(resume);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: DOCX_MIME_TYPE });
}
