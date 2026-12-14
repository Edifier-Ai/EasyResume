"use client";

/* eslint-disable jsx-a11y/alt-text -- @react-pdf/renderer Image is not a DOM image and has no alt prop. */

import {
  Document,
  Page,
  View,
  Text,
  Image,
  Link,
  Font,
  Svg,
  Path,
  Circle,
  Rect,
  pdf,
} from "@react-pdf/renderer";
import type { Resume, Section, ContentItem } from "./types";
import { parseRichTextBlocks, type RichTextBlock } from "./richtext";
import { itemGap, sectionGap, pdfFontFamily } from "./layout";
import {
  CERT_MAX_DIM,
  PHOTO_MAX_DIM,
  dataUrlToPdfImageBlob,
  resolvePdfSafeImageSrc,
} from "./photo";
import {
  buildResumePlainTextLines,
  downloadBlob,
  resumeFileName,
} from "./export";
import { extractPdfTextFromData } from "./pdfExtract";
import {
  trackEditorExportedSessionOnce,
  trackWorkspaceEvent,
} from "./workspaceEvents";
import {
  fetchGithubContributions,
  type ContributionWeeks,
} from "@/components/shared/GithubContribution";

/**
 * PDF 导出（@react-pdf/renderer，客户端渲染）。
 *
 * 物理单位基准统一：Web 预览按 96dpi px（A4 = 794×1123px），
 * PDF 画布按 72dpi pt（A4 = 595.28×841.89pt）。
 * 全量字号、页边距、间距、头像与圆角统一乘以 PX_TO_PT = 0.75，
 * 消除此前 4/3 倍放大导致的「预览一页、导出溢成两页」错位。
 */
const PX_TO_PT = 0.75;

let fontsReadyPromise: Promise<void> | null = null;
function ensurePdfFonts(): Promise<void> {
  if (!fontsReadyPromise) {
    fontsReadyPromise = (async () => {
      const src = (name: string) => `/fonts/${name}.otf`;

      Font.register({
        family: "NotoSansSC",
        fonts: [
          { src: src("NotoSansSC-Regular"), fontWeight: "normal", fontStyle: "normal" },
          { src: src("NotoSansSC-Bold"), fontWeight: "bold", fontStyle: "normal" },
          { src: src("NotoSansSC-Regular"), fontWeight: "normal", fontStyle: "italic" },
          { src: src("NotoSansSC-Bold"), fontWeight: "bold", fontStyle: "italic" },
        ],
      });
      Font.register({
        family: "NotoSerifSC",
        fonts: [
          { src: src("NotoSerifSC-Regular"), fontWeight: "normal", fontStyle: "normal" },
          { src: src("NotoSerifSC-Bold"), fontWeight: "bold", fontStyle: "normal" },
          { src: src("NotoSerifSC-Regular"), fontWeight: "normal", fontStyle: "italic" },
          { src: src("NotoSerifSC-Bold"), fontWeight: "bold", fontStyle: "italic" },
        ],
      });
      Font.registerHyphenationCallback((word) => [word]);
    })();
  }
  return fontsReadyPromise;
}

const FIELD_LABELS: Record<string, string> = {
  status: "状态",
  birthDate: "生日",
  email: "邮箱",
  phone: "电话",
  location: "所在城市",
  url: "个人主页",
};

interface PSty {
  family: string;
  unit: number;
  base: number;
  lh: number;
  margin: number;
  sGap: number;
  iGap: number;
  accent: string;
  sidebarPct: number;
  headerSize: number;
  subheaderSize: number;
  useIconMode: boolean;
  centerSubtitle: boolean;
  flexibleHeaderLayout: boolean;
  photoW: number;
  photoH: number;
  photoRadius: number;
  photoVisible: boolean;
}

function parseHexColor(color: string): [number, number, number] | null {
  const hex = color.replace(/^#/, "");
  const normalized =
    hex.length === 3
      ? hex
          .split("")
          .map((char) => `${char}${char}`)
          .join("")
      : hex;
  if (!/^[0-9a-f]{6}$/i.test(normalized)) return null;
  const value = Number.parseInt(normalized, 16);
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

function accentAlpha(color: string, alphaHex: string): string {
  const rgb = parseHexColor(color);
  if (!rgb || !/^[0-9a-f]{2}$/i.test(alphaHex)) return color;
  const alpha = Number.parseInt(alphaHex, 16) / 255;
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
}

/** react-pdf borders ignore color alpha, so pre-composite them over their known background. */
function blendColor(foreground: string, background: string, alpha: number): string {
  const fg = parseHexColor(foreground);
  const bg = parseHexColor(background);
  if (!fg || !bg) return foreground;
  const channel = (index: number) => Math.round(fg[index] * alpha + bg[index] * (1 - alpha));
  return `#${[channel(0), channel(1), channel(2)]
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("")}`;
}

function darkHeaderBackground(accent: string): string {
  return blendColor(accent, "#0f172a", 0.2);
}

function sty(resume: Resume, k = 1): PSty {
  const l = resume.meta.layout;
  const c = resume.basics.photoConfig;
  const u = PX_TO_PT * k;
  const radiusPx =
    c.borderRadius === "medium"
      ? 8
      : c.borderRadius === "full"
        ? 999
        : c.borderRadius === "custom"
          ? c.customBorderRadius
          : 0;
  return {
    family: pdfFontFamily(l.fontFamily),
    unit: u,
    base: l.fontSize * u,
    lh: l.lineHeight,
    margin: l.pageMargin * u,
    sGap: sectionGap(l) * u,
    iGap: itemGap(l) * u,
    accent: resume.meta.theme.accentColor,
    sidebarPct: l.sidebarWidthPct,
    headerSize: l.headerSize * u,
    subheaderSize: l.subheaderSize * u,
    useIconMode: l.useIconMode,
    centerSubtitle: l.centerSubtitle,
    flexibleHeaderLayout: l.flexibleHeaderLayout,
    photoW: c.width * u,
    photoH: c.height * u,
    photoRadius: radiusPx * u,
    photoVisible: c.visible,
  };
}

function fmtDate(v?: string): string {
  if (!v) return "至今";
  const [y, m] = v.split("-");
  return m ? `${y}.${m.padStart(2, "0")}` : y;
}

function linkHref(url: string): string {
  const t = url.trim();
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

function linkText(url: string, label?: string): string {
  const text = label?.trim();
  if (text) return text;
  try {
    return new URL(linkHref(url)).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** 轻量矢量图标（@react-pdf/renderer Svg），替换旧版 4px 小圆点 */
function PdfFieldIcon({ name, color, size }: { name: string; color: string; size: number }) {
  const stroke = { stroke: color, strokeWidth: 1.8, fill: "none" } as const;
  switch (name) {
    case "Mail":
      return (
        <Svg viewBox="0 0 24 24" style={{ width: size, height: size, marginRight: 3 }}>
          <Rect x="2" y="4" width="20" height="16" rx="2" {...stroke} />
          <Path d="M22 7 L12 13 L2 7" {...stroke} />
        </Svg>
      );
    case "Phone":
      return (
        <Svg viewBox="0 0 24 24" style={{ width: size, height: size, marginRight: 3 }}>
          <Path
            d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92z"
            {...stroke}
          />
        </Svg>
      );
    case "MapPin":
      return (
        <Svg viewBox="0 0 24 24" style={{ width: size, height: size, marginRight: 3 }}>
          <Path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" {...stroke} />
          <Circle cx="12" cy="10" r="3" {...stroke} />
        </Svg>
      );
    case "Globe":
    case "Link":
      return (
        <Svg viewBox="0 0 24 24" style={{ width: size, height: size, marginRight: 3 }}>
          <Circle cx="12" cy="12" r="10" {...stroke} />
          <Path d="M2 12h20 M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" {...stroke} />
        </Svg>
      );
    case "CalendarRange":
    case "Calendar":
      return (
        <Svg viewBox="0 0 24 24" style={{ width: size, height: size, marginRight: 3 }}>
          <Rect x="3" y="4" width="18" height="18" rx="2" {...stroke} />
          <Path d="M16 2v4 M8 2v4 M3 10h18" {...stroke} />
        </Svg>
      );
    case "Briefcase":
      return (
        <Svg viewBox="0 0 24 24" style={{ width: size, height: size, marginRight: 3 }}>
          <Rect x="2" y="7" width="20" height="14" rx="2" {...stroke} />
          <Path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" {...stroke} />
        </Svg>
      );
    case "Github":
      return (
        <Svg viewBox="0 0 24 24" style={{ width: size, height: size, marginRight: 3 }}>
          <Path
            d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"
            {...stroke}
          />
        </Svg>
      );
    default:
      return (
        <Svg viewBox="0 0 24 24" style={{ width: size, height: size, marginRight: 3 }}>
          <Circle cx="12" cy="8" r="4" {...stroke} />
          <Path d="M20 21a8 8 0 1 0-16 0" {...stroke} />
        </Svg>
      );
  }
}

function EntryText({
  value,
  icon,
  iconMode,
  labelText,
  s,
  light,
}: {
  value: string;
  icon: string;
  iconMode: boolean;
  labelText?: string;
  s: PSty;
  light?: boolean;
}) {
  const isUrl = /^https?:\/\//i.test(value);
  const color = light ? "#ffffff" : "#555555";
  const iconColor = light ? "#ffffff" : s.accent;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", marginRight: 8 * s.unit, marginBottom: 2 * s.unit }}>
      {iconMode ? (
        <PdfFieldIcon name={icon} color={iconColor} size={Math.max(7, s.base * 0.9)} />
      ) : labelText ? (
        <Text style={{ fontSize: s.base * 0.9, color }}>{`${labelText}: `}</Text>
      ) : null}
      {isUrl ? (
        <Link src={value} style={{ fontSize: s.base * 0.9, color, textDecoration: "underline" }}>
          {value}
        </Link>
      ) : (
        <Text style={{ fontSize: s.base * 0.9, color }}>{value}</Text>
      )}
    </View>
  );
}

/** GitHub 贡献图：深色/彩色底（light=true）改用白色半透明梯度，避免正贡献格子与强调色背景重合不可见 */
function ContributionGrid({ weeks, s, light }: { weeks: ContributionWeeks; s: PSty; light?: boolean }) {
  const cell = Math.max(3, 5 * s.unit);
  const gap = Math.max(1, 2 * s.unit);
  return (
    <View style={{ flexDirection: "row", marginTop: 6 * s.unit, flexWrap: "nowrap", overflow: "hidden" }}>
      {weeks.map((week, wi) => (
        <View key={wi} style={{ marginRight: gap }}>
          {week.map((count, di) => {
            const bg = light
              ? count <= 0
                ? "rgba(255,255,255,0.18)"
                : count < 3
                  ? "rgba(255,255,255,0.45)"
                  : count < 6
                    ? "rgba(255,255,255,0.72)"
                    : "#ffffff"
              : count <= 0
                ? "rgba(128,128,128,0.18)"
                : count < 3
                  ? accentAlpha(s.accent, "55")
                  : count < 6
                    ? accentAlpha(s.accent, "99")
                    : s.accent;
            return (
              <View
                key={di}
                style={{
                  width: cell,
                  height: cell,
                  marginBottom: gap,
                  borderRadius: 1,
                  backgroundColor: bg,
                }}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

function toPdfImageSrc(src: string): string | Blob {
  return dataUrlToPdfImageBlob(src) ?? src;
}

function BasicsView({
  resume,
  s,
  light = false,
  alignOverride,
  contributions,
}: {
  resume: Resume;
  s: PSty;
  light?: boolean;
  alignOverride?: "left" | "center" | "right";
  contributions?: ContributionWeeks | null;
}) {
  const b = resume.basics;
  const align = alignOverride ?? b.layout;
  const nameColor = light ? "#ffffff" : "#1a1a1a";
  const muted = light ? "#ffffff" : "#555555";

  const entries = b.fieldOrder.filter(
    (f) => f.visible && f.key !== "name" && f.key !== "label" && f.key !== "summary" && (b[f.key] ?? "") !== ""
  );
  const customs = b.customFields.filter((c) => (c.visible ?? true) && c.value.trim() !== "");
  const showSummary = b.fieldOrder.find((f) => f.key === "summary")?.visible && b.summary;
  const showName = b.fieldOrder.find((f) => f.key === "name")?.visible ?? true;
  const showLabel = b.fieldOrder.find((f) => f.key === "label")?.visible ?? true;

  const photo =
    b.photo && s.photoVisible ? (
      <Image
        src={toPdfImageSrc(b.photo)}
        style={{ width: s.photoW, height: s.photoH, objectFit: "cover", borderRadius: s.photoRadius }}
      />
    ) : null;

  const nameBlock = (
    <View style={align === "center" ? { alignItems: "center" } : undefined}>
      {showName && (
        <Text style={{ fontSize: s.base * 2.1, fontWeight: "bold", color: nameColor }}>
          {b.name || "你的姓名"}
        </Text>
      )}
      {showLabel && b.label ? (
        <Text style={{ fontSize: s.base * 1.15, color: muted, marginTop: 2 * s.unit }}>{b.label}</Text>
      ) : null}
    </View>
  );

  const rest = (
    <View style={align === "center" ? { alignItems: "center" } : undefined}>
      {(entries.length > 0 || customs.length > 0) && (
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            justifyContent: align === "center" ? "center" : "flex-start",
            marginTop: 4 * s.unit,
          }}
        >
          {entries.map((f) => (
            <EntryText
              key={f.key}
              value={b[f.key]}
              icon={f.icon}
              iconMode={s.useIconMode}
              labelText={FIELD_LABELS[f.key]}
              s={s}
              light={light}
            />
          ))}
          {customs.map((c) => (
            <EntryText
              key={c.id}
              value={c.value}
              icon={c.icon}
              iconMode={s.useIconMode}
              labelText={c.displayLabel ? c.label : undefined}
              s={s}
              light={light}
            />
          ))}
        </View>
      )}
      {showSummary && (
        <Text
          style={{
            fontSize: s.base,
            lineHeight: s.lh,
            color: muted,
            marginTop: 4 * s.unit,
            textAlign: align === "center" ? "center" : "left",
          }}
        >
          {b.summary}
        </Text>
      )}
      {b.githubContributionsVisible && contributions && (
        <ContributionGrid weeks={contributions} s={s} light={light} />
      )}
    </View>
  );

  if (align === "center") {
    return (
      <View style={{ alignItems: "center", textAlign: "center" }}>
        {photo && <View style={{ marginBottom: 4 * s.unit }}>{photo}</View>}
        {nameBlock}
        {rest}
      </View>
    );
  }
  if (align === "right") {
    return (
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <View style={{ flex: 1, marginRight: 8 * s.unit }}>
          {nameBlock}
          {rest}
        </View>
        {photo}
      </View>
    );
  }
  return (
    <View style={{ flexDirection: "row" }}>
      {photo && <View style={{ marginRight: 8 * s.unit }}>{photo}</View>}
      <View style={{ flex: 1 }}>
        {nameBlock}
        {rest}
      </View>
    </View>
  );
}

function eduLine(item: ContentItem): string {
  return [item.major, item.degree, item.gpa ? `GPA ${item.gpa}` : ""]
    .filter(Boolean)
    .join(" · ");
}

/** 富文本 AST → @react-pdf/renderer 保真渲染：保留加粗、斜体、下划线、字色、高亮、对齐、链接与有序/无序/嵌套列表 */
function RichBlocksView({
  html,
  s,
  light = false,
}: {
  html: string;
  s: PSty;
  light?: boolean;
}) {
  const blocks = parseRichTextBlocks(html);
  if (blocks.length === 0) return null;
  const defaultColor = light ? "#ffffff" : "#1a1a1a";
  const linkColor = light ? "#ffffff" : s.accent;

  const renderSpans = (block: RichTextBlock) =>
    block.spans.map((span, idx) => {
      const spanStyle = {
        fontWeight: span.bold ? ("bold" as const) : ("normal" as const),
        fontStyle: span.italic ? ("italic" as const) : ("normal" as const),
        textDecoration: span.underline ? ("underline" as const) : ("none" as const),
        color: span.href ? linkColor : span.color && !light ? span.color : defaultColor,
        ...(span.backgroundColor && !light ? { backgroundColor: span.backgroundColor } : {}),
      };
      if (span.href) {
        return (
          <Link key={idx} src={span.href} style={spanStyle}>
            {span.text}
          </Link>
        );
      }
      return (
        <Text key={idx} style={spanStyle}>
          {span.text}
        </Text>
      );
    });

  return (
    <View>
      {blocks.map((block, index) => {
        if (block.kind === "break") {
          return <View key={index} style={{ height: s.base * 0.5 }} />;
        }
        if (block.kind === "listItem") {
          const depth = block.depth ?? 0;
          const marker =
            block.listType === "ol"
              ? `${block.order ?? 1}.`
              : depth % 2 === 1
                ? "◦"
                : "•";
          return (
            <View
              key={index}
              style={{
                flexDirection: "row",
                paddingLeft: (4 + depth * 10) * s.unit,
                marginTop: 1.5 * s.unit,
              }}
            >
              <Text
                style={{
                  fontSize: s.base,
                  lineHeight: s.lh,
                  color: defaultColor,
                  width: (block.listType === "ol" ? 14 : 10) * s.unit,
                }}
              >
                {marker}
              </Text>
              <Text
                style={{
                  flex: 1,
                  fontSize: s.base,
                  lineHeight: s.lh,
                  color: defaultColor,
                  textAlign: block.align ?? "left",
                }}
              >
                {renderSpans(block)}
              </Text>
            </View>
          );
        }
        return (
          <Text
            key={index}
            style={{
              fontSize: s.base,
              lineHeight: s.lh,
              marginTop: 1.5 * s.unit,
              color: defaultColor,
              textAlign: block.align ?? "left",
            }}
          >
            {renderSpans(block)}
          </Text>
        );
      })}
    </View>
  );
}

function ItemLines({
  item,
  s,
  light = false,
  sectionType,
}: {
  item: ContentItem;
  s: PSty;
  light?: boolean;
  sectionType: Section["type"];
}) {
  const muted = light ? "#ffffff" : "#555555";
  const sub = sectionType === "education" ? eduLine(item) : item.subheading;
  const inline = s.centerSubtitle;

  const link =
    sectionType === "project" && item.link ? (
      <Link
        src={linkHref(item.link)}
        style={{ fontSize: s.base * 0.9, color: light ? "#ffffff" : s.accent, textDecoration: "underline" }}
      >
        {linkText(item.link, item.linkLabel)}
      </Link>
    ) : null;

  return (
    <>
      {(item.heading || (inline && sub) || item.dates?.start) && (
        <View
          minPresenceAhead={s.base * s.lh * 2}
          style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}
        >
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "baseline",
              ...(s.flexibleHeaderLayout ? {} : { flexGrow: 1.5, flexBasis: 0 }),
            }}
          >
            {item.heading ? (
              <Text
                style={{
                  fontSize: s.subheaderSize,
                  fontWeight: "bold",
                  color: light ? "#ffffff" : "#1a1a1a",
                  marginRight: 5 * s.unit,
                }}
              >
                {item.heading}
              </Text>
            ) : null}
            {inline && sub ? (
              <Text style={{ fontSize: s.base * 0.95, color: muted, marginRight: 5 * s.unit }}>{sub}</Text>
            ) : null}
            {inline && link}
          </View>
          {item.dates?.start ? (
            <Text style={{ fontSize: s.base * 0.85, color: light ? "#ffffff" : "#777777" }}>
              {fmtDate(item.dates.start)}
              {item.dates.end !== undefined ? ` – ${fmtDate(item.dates.end)}` : ""}
            </Text>
          ) : null}
        </View>
      )}
      {!inline && sub ? (
        <Text style={{ fontSize: s.base * 0.95, color: muted, marginTop: 1 * s.unit }}>{sub}</Text>
      ) : null}
      {!inline && link && <View style={{ marginTop: 1 * s.unit }}>{link}</View>}
      {item.text ? <RichBlocksView html={item.text} s={s} light={light} /> : null}
    </>
  );
}

/** 证书内容体（不含分区标题），供 SectionView / MinimalDoc / TimelineDoc 复用，消除重复标题 */
function CertificatesBody({
  section,
  s,
  light = false,
}: {
  section: Section;
  s: PSty;
  light?: boolean;
}) {
  const items = section.items.filter((i) => i.visible ?? true);
  const textItems = items.filter(
    (i) => !i.photoUrl && (i.heading?.trim() || i.subheading?.trim() || i.text?.trim())
  );
  const imgs = items.filter((i) => Boolean(i.photoUrl));
  if (textItems.length === 0 && imgs.length === 0) return null;

  return (
    <View>
      {textItems.map((it) => (
        <View key={it.id} style={{ marginBottom: s.iGap }}>
          <ItemLines item={it} s={s} light={light} sectionType="certificates" />
        </View>
      ))}
      {imgs.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {imgs.map((i) => (
            <View key={i.id} style={{ width: `${i.photoWidth ?? 100}%`, paddingRight: 4 * s.unit, marginBottom: 4 * s.unit }}>
              <Image src={toPdfImageSrc(i.photoUrl!)} style={{ width: "100%", objectFit: "cover", borderRadius: 3 * s.unit }} />
              {i.heading ? (
                <Text
                  style={{
                    fontSize: s.base * 0.85,
                    color: light ? "#ffffff" : "#666666",
                    marginTop: 2 * s.unit,
                  }}
                >
                  {i.heading}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function SectionView({
  section,
  s,
  light = false,
  center = false,
}: {
  section: Section;
  s: PSty;
  light?: boolean;
  center?: boolean;
}) {
  const items = section.items.filter((i) => i.visible ?? true);
  if (section.type === "certificates") {
    const hasAny = items.some(
      (i) => Boolean(i.photoUrl) || Boolean(i.heading?.trim() || i.subheading?.trim() || i.text?.trim())
    );
    if (!hasAny) return null;
  }

  return (
    <View style={{ marginBottom: s.sGap }}>
      <Text
        style={{
          fontSize: s.headerSize,
          fontWeight: "bold",
          textAlign: center ? "center" : "left",
          color: light ? "#ffffff" : s.accent,
          borderBottomWidth: 1,
          borderBottomStyle: "solid",
          borderBottomColor: light
            ? blendColor("#ffffff", s.accent, 0.35)
            : blendColor(s.accent, "#ffffff", 0x33 / 255),
          paddingBottom: 3 * s.unit,
          marginBottom: s.iGap,
        }}
      >
        {section.title}
      </Text>
      {section.type === "certificates" ? (
        <CertificatesBody section={section} s={s} light={light} />
      ) : (
        items.map((it) => (
          <View key={it.id} style={{ marginBottom: s.iGap * 1.4 }}>
            <ItemLines item={it} s={s} light={light} sectionType={section.type} />
          </View>
        ))
      )}
    </View>
  );
}

const SIDEBAR_TYPES = new Set(["skill", "education", "selfEvaluation"]);

function ClassicDoc({ resume, s, contributions }: { resume: Resume; s: PSty; contributions?: ContributionWeeks | null }) {
  const sections = resume.sections.filter((x) => x.visible ?? true);
  return (
    <Page size="A4" style={{ fontFamily: s.family, color: "#1a1a1a", padding: s.margin }}>
      <View style={{ marginBottom: s.sGap }}>
        <BasicsView resume={resume} s={s} contributions={contributions} />
      </View>
      {sections.map((sec) => (
        <SectionView key={sec.id} section={sec} s={s} />
      ))}
    </Page>
  );
}

function ModernDoc({ resume, s, contributions }: { resume: Resume; s: PSty; contributions?: ContributionWeeks | null }) {
  const sections = resume.sections.filter((x) => x.visible ?? true);
  const sidebar = sections.filter((x) => SIDEBAR_TYPES.has(x.type));
  const main = sections.filter((x) => !SIDEBAR_TYPES.has(x.type));
  return (
    <Page size="A4" style={{ fontFamily: s.family, color: "#1a1a1a", padding: 0 }}>
      <View style={{ flexDirection: "row", minHeight: "100%" }}>
        <View style={{ width: `${s.sidebarPct}%`, backgroundColor: s.accent, color: "#fff", padding: s.margin * 0.7 }}>
          <BasicsView resume={resume} s={s} light contributions={contributions} />
          {sidebar.map((sec) => (
            <View key={sec.id} style={{ marginTop: s.sGap }}>
              <SectionView section={sec} s={s} light />
            </View>
          ))}
        </View>
        <View style={{ flex: 1, padding: s.margin * 0.8 }}>
          {main.map((sec) => (
            <SectionView key={sec.id} section={sec} s={s} />
          ))}
        </View>
      </View>
    </Page>
  );
}

function MinimalDoc({ resume, s, contributions }: { resume: Resume; s: PSty; contributions?: ContributionWeeks | null }) {
  const sections = resume.sections.filter((x) => x.visible ?? true);
  const mono: PSty = { ...s, accent: "#111827" };
  return (
    <Page size="A4" style={{ fontFamily: mono.family, color: "#1a1a1a", padding: mono.margin }}>
      <View style={{ marginBottom: mono.sGap }}>
        <BasicsView resume={resume} s={mono} contributions={contributions} />
      </View>
      {sections.map((sec) => (
        <View key={sec.id} style={{ marginBottom: mono.sGap }}>
          <Text
            style={{
              fontSize: mono.headerSize,
              fontWeight: "bold",
              letterSpacing: 2.2,
              borderBottom: "1 solid #cccccc",
              paddingBottom: 3 * mono.unit,
              marginBottom: mono.iGap,
            }}
          >
            {sec.title}
          </Text>
          {sec.type === "certificates" ? (
            <CertificatesBody section={sec} s={mono} />
          ) : (
            sec.items
              .filter((i) => i.visible ?? true)
              .map((it) => (
                <View key={it.id} style={{ marginBottom: mono.iGap * 1.4 }}>
                  <ItemLines item={it} s={mono} sectionType={sec.type} />
                </View>
              ))
          )}
        </View>
      ))}
    </Page>
  );
}

/** 典雅模板：固定宋体 NotoSerifSC + 居中页眉 + 居中发丝线标题，与 Web 及描述完全一致 */
function ElegantDoc({ resume, s, contributions }: { resume: Resume; s: PSty; contributions?: ContributionWeeks | null }) {
  const sections = resume.sections.filter((x) => x.visible ?? true);
  const es: PSty = { ...s, family: "NotoSerifSC" };
  return (
    <Page size="A4" style={{ fontFamily: es.family, color: "#1a1a1a", padding: es.margin }}>
      <View
        style={{
          borderBottom: `1.5 solid ${es.accent}`,
          paddingBottom: es.iGap,
          marginBottom: es.sGap,
        }}
      >
        <BasicsView resume={resume} s={es} alignOverride="center" contributions={contributions} />
      </View>
      {sections.map((sec) => (
        <SectionView key={sec.id} section={sec} s={es} center />
      ))}
    </Page>
  );
}

/** 彩色通栏页眉：banner-curve 带矢量弧形底边，banner-flat 为利落直角 */
function BannerDoc({
  resume,
  s,
  curve,
  contributions,
}: {
  resume: Resume;
  s: PSty;
  curve: boolean;
  contributions?: ContributionWeeks | null;
}) {
  const sections = resume.sections.filter((x) => x.visible ?? true);
  return (
    <Page size="A4" style={{ fontFamily: s.family, color: "#1a1a1a", padding: 0 }}>
      <View style={{ backgroundColor: s.accent, padding: `${s.margin * 0.7} ${s.margin}` }}>
        <BasicsView resume={resume} s={s} light contributions={contributions} />
      </View>
      {curve && (
        <Svg viewBox="0 0 600 22" style={{ width: "100%", height: 18 * s.unit, marginTop: -1 }}>
          <Path d="M0 0 L600 0 L600 4 Q300 26 0 4 Z" fill={s.accent} />
        </Svg>
      )}
      <View style={{ padding: `${s.margin * 0.55} ${s.margin} ${s.margin}` }}>
        {sections.map((sec) => (
          <SectionView key={sec.id} section={sec} s={s} />
        ))}
      </View>
    </Page>
  );
}

/** 深色页眉：深炭色底 + 强调色底条，与亮色横幅显著区分 */
function HeaderDarkDoc({ resume, s, contributions }: { resume: Resume; s: PSty; contributions?: ContributionWeeks | null }) {
  const sections = resume.sections.filter((x) => x.visible ?? true);
  const darkBg = darkHeaderBackground(s.accent);
  return (
    <Page size="A4" style={{ fontFamily: s.family, color: "#1a1a1a", padding: 0 }}>
      <View
        style={{
          backgroundColor: darkBg,
          borderBottomWidth: 2.5,
          borderBottomStyle: "solid",
          borderBottomColor: s.accent,
          padding: `${s.margin * 0.75} ${s.margin}`,
        }}
      >
        <BasicsView resume={resume} s={s} light contributions={contributions} />
      </View>
      <View style={{ padding: `${s.margin * 0.6} ${s.margin} ${s.margin}` }}>
        {sections.map((sec) => (
          <SectionView key={sec.id} section={sec} s={s} />
        ))}
      </View>
    </Page>
  );
}

function SidebarSplitDoc({
  resume,
  s,
  contributions,
  side,
}: {
  resume: Resume;
  s: PSty;
  contributions?: ContributionWeeks | null;
  side: "left" | "right";
}) {
  const sections = resume.sections.filter((x) => x.visible ?? true);
  const sidebar = sections.filter((x) => SIDEBAR_TYPES.has(x.type));
  const main = sections.filter((x) => !SIDEBAR_TYPES.has(x.type));
  const bar = (
    <View style={{ width: `${s.sidebarPct}%`, backgroundColor: s.accent, color: "#fff", padding: s.margin * 0.7 }}>
      <BasicsView resume={resume} s={s} light contributions={contributions} />
      {sidebar.map((sec) => (
        <View key={sec.id} style={{ marginTop: s.sGap }}>
          <SectionView section={sec} s={s} light />
        </View>
      ))}
    </View>
  );
  const body = (
    <View style={{ flex: 1, padding: `${s.margin * 0.7} ${s.margin * 0.8}` }}>
      {main.map((sec) => (
        <SectionView key={sec.id} section={sec} s={s} />
      ))}
    </View>
  );
  return (
    <Page size="A4" style={{ fontFamily: s.family, color: "#1a1a1a", padding: 0 }}>
      <View style={{ flexDirection: "row", minHeight: "100%" }}>
        {side === "left" ? bar : body}
        {side === "left" ? body : bar}
      </View>
    </Page>
  );
}

function TimelineDoc({ resume, s, contributions }: { resume: Resume; s: PSty; contributions?: ContributionWeeks | null }) {
  const sections = resume.sections.filter((x) => x.visible ?? true);
  return (
    <Page size="A4" style={{ fontFamily: s.family, color: "#1a1a1a", padding: s.margin }}>
      <View style={{ borderBottom: `2 solid ${s.accent}`, paddingBottom: s.iGap, marginBottom: s.sGap }}>
        <BasicsView resume={resume} s={s} contributions={contributions} />
      </View>
      {sections.map((sec) => (
        <View key={sec.id} style={{ marginBottom: s.sGap }}>
          <Text
            style={{
              fontSize: s.headerSize,
              fontWeight: "bold",
              color: s.accent,
              borderBottomWidth: 1,
              borderBottomStyle: "solid",
              borderBottomColor: blendColor(s.accent, "#ffffff", 0x33 / 255),
              paddingBottom: 3 * s.unit,
              marginBottom: s.iGap,
            }}
          >
            {sec.title}
          </Text>
          {sec.type === "certificates" ? (
            <CertificatesBody section={sec} s={s} />
          ) : (
            sec.items
              .filter((i) => i.visible ?? true)
              .map((it) => (
                <View key={it.id} style={{ flexDirection: "row", marginBottom: s.iGap }}>
                  <View style={{ alignItems: "center", marginRight: 7 * s.unit, paddingTop: 3 * s.unit }}>
                    <View
                      style={{
                        width: 5 * s.unit,
                        height: 5 * s.unit,
                        borderRadius: 3 * s.unit,
                        backgroundColor: s.accent,
                      }}
                    />
                    <View style={{ width: 1, flex: 1, backgroundColor: accentAlpha(s.accent, "44"), marginTop: 2 }} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <ItemLines item={it} s={s} sectionType={sec.type} />
                  </View>
                </View>
              ))
          )}
        </View>
      ))}
    </Page>
  );
}

function CompactDoc({ resume, s, contributions }: { resume: Resume; s: PSty; contributions?: ContributionWeeks | null }) {
  const sections = resume.sections.filter((x) => x.visible ?? true);
  const cs: PSty = { ...s, sGap: s.sGap * 0.6, iGap: s.iGap * 0.6, margin: s.margin * 0.6 };
  return (
    <Page size="A4" style={{ fontFamily: cs.family, color: "#1a1a1a", padding: cs.margin }}>
      <View style={{ borderBottom: `2 solid ${cs.accent}`, paddingBottom: cs.iGap, marginBottom: cs.sGap }}>
        <BasicsView resume={resume} s={cs} contributions={contributions} />
      </View>
      {sections.map((sec) => (
        <SectionView key={sec.id} section={sec} s={cs} />
      ))}
    </Page>
  );
}

function CardDoc({ resume, s, contributions }: { resume: Resume; s: PSty; contributions?: ContributionWeeks | null }) {
  const sections = resume.sections.filter((x) => x.visible ?? true);
  const cardBackground = blendColor(s.accent, "#ffffff", 0x12 / 255);
  const cardBorder = blendColor(s.accent, cardBackground, 0x22 / 255);
  return (
    <Page size="A4" style={{ fontFamily: s.family, color: "#1a1a1a", padding: s.margin }}>
      <View
        style={{
          marginBottom: s.sGap,
          backgroundColor: cardBackground,
          borderWidth: 1,
          borderStyle: "solid",
          borderColor: cardBorder,
          borderRadius: 9 * s.unit,
          padding: s.margin * 0.5,
        }}
      >
        <BasicsView resume={resume} s={s} contributions={contributions} />
      </View>
      {sections.map((sec) => (
        <View
          key={sec.id}
          style={{
            marginBottom: s.sGap,
            backgroundColor: "#ffffff",
            border: "1 solid #e5e5e5",
            borderRadius: 9 * s.unit,
            padding: s.margin * 0.5,
          }}
        >
          <SectionView section={sec} s={s} />
        </View>
      ))}
    </Page>
  );
}

export function ResumePDFDocument({
  resume,
  scale = 1,
  contributions,
}: {
  resume: Resume;
  scale?: number;
  contributions?: ContributionWeeks | null;
}) {
  const s = sty(resume, scale);
  const tid = resume.meta.templateId;
  const doc =
    tid === "modern" ? (
      <ModernDoc resume={resume} s={s} contributions={contributions} />
    ) : tid === "minimal" ? (
      <MinimalDoc resume={resume} s={s} contributions={contributions} />
    ) : tid === "elegant" ? (
      <ElegantDoc resume={resume} s={s} contributions={contributions} />
    ) : tid === "banner-curve" ? (
      <BannerDoc resume={resume} s={s} curve contributions={contributions} />
    ) : tid === "banner-flat" ? (
      <BannerDoc resume={resume} s={s} curve={false} contributions={contributions} />
    ) : tid === "header-dark" ? (
      <HeaderDarkDoc resume={resume} s={s} contributions={contributions} />
    ) : tid === "sidebar-left" ? (
      <SidebarSplitDoc resume={resume} s={s} contributions={contributions} side="left" />
    ) : tid === "sidebar-right" ? (
      <SidebarSplitDoc resume={resume} s={s} contributions={contributions} side="right" />
    ) : tid === "timeline" ? (
      <TimelineDoc resume={resume} s={s} contributions={contributions} />
    ) : tid === "compact" ? (
      <CompactDoc resume={resume} s={s} contributions={contributions} />
    ) : tid === "card" ? (
      <CardDoc resume={resume} s={s} contributions={contributions} />
    ) : (
      <ClassicDoc resume={resume} s={s} contributions={contributions} />
    );
  return (
    <Document
      title={resumeFileName(resume, "pdf").replace(/\.pdf$/i, "")}
      author={resume.basics.name || "Easy Resume"}
    >
      {doc}
    </Document>
  );
}

async function sanitizeResumeImagesForPdf(
  resume: Resume
): Promise<{ safeResume: Resume; droppedImages: number }> {
  let droppedImages = 0;
  const avatar = await resolvePdfSafeImageSrc(resume.basics.photo, PHOTO_MAX_DIM);
  if (avatar.dropped) droppedImages += 1;

  const sections = await Promise.all(
    resume.sections.map(async (sec) => {
      if (sec.type !== "certificates") return sec;
      const items = await Promise.all(
        sec.items.map(async (item) => {
          if (!item.photoUrl) return item;
          const resolved = await resolvePdfSafeImageSrc(item.photoUrl, CERT_MAX_DIM);
          if (resolved.dropped) droppedImages += 1;
          return { ...item, photoUrl: resolved.src };
        })
      );
      return { ...sec, items };
    })
  );

  return {
    safeResume: {
      ...resume,
      basics: { ...resume.basics, photo: avatar.src },
      sections,
    },
    droppedImages,
  };
}

async function countPages(blob: Blob): Promise<number> {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url
    ).toString();
  }
  const task = pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) });
  try {
    return (await task.promise).numPages;
  } finally {
    await task.destroy();
  }
}

export interface PdfExportResult {
  pageCount: number;
  fittedToOnePage: boolean;
  droppedImages?: number;
  filename: string;
}

export interface GeneratedResumePdf {
  blob: Blob;
  pageCount: number;
  fittedToOnePage: boolean;
  droppedImages: number;
  filename: string;
}

/** 生成标准 PDF Blob（自动执行图片本地化、无 data: fetch 解码与可选一页纸自适应） */
export async function generateResumePdfBlob(resume: Resume): Promise<GeneratedResumePdf> {
  await ensurePdfFonts();
  const { safeResume, droppedImages } = await sanitizeResumeImagesForPdf(resume);

  const b = safeResume.basics;
  let contributions: ContributionWeeks | null = null;
  if (b.githubContributionsVisible && b.githubUsername) {
    try {
      contributions = await fetchGithubContributions(b.githubKey, b.githubUsername);
    } catch {
      contributions = null;
    }
  }

  let rawBlob = await pdf(
    <ResumePDFDocument resume={safeResume} contributions={contributions} />
  ).toBlob();

  let pageCount = await countPages(rawBlob);
  if (safeResume.meta.layout.autoOnePage) {
    for (const k of [0.9, 0.8, 0.72, 0.64, 0.6]) {
      if (pageCount <= 1) break;
      rawBlob = await pdf(
        <ResumePDFDocument resume={safeResume} scale={k} contributions={contributions} />
      ).toBlob();
      pageCount = await countPages(rawBlob);
    }
  }

  const pdfBlob =
    rawBlob.type === "application/pdf"
      ? rawBlob
      : new Blob([rawBlob], { type: "application/pdf" });

  return {
    blob: pdfBlob,
    pageCount,
    fittedToOnePage: !safeResume.meta.layout.autoOnePage || pageCount <= 1,
    droppedImages,
    filename: resumeFileName(safeResume, "pdf"),
  };
}

export async function exportResumePDF(resume: Resume): Promise<PdfExportResult> {
  const generated = await generateResumePdfBlob(resume);
  downloadBlob(generated.blob, generated.filename, "application/pdf");
  void trackWorkspaceEvent("export_pdf");
  void trackEditorExportedSessionOnce();
  return {
    pageCount: generated.pageCount,
    fittedToOnePage: generated.fittedToOnePage,
    droppedImages: generated.droppedImages,
    filename: generated.filename,
  };
}

export interface AtsTextPreviewResult {
  /** ATS/HR 解析得到的纯文本阅读顺序 */
  text: string;
  /** 按页拆分的文本数组 */
  pages: string[];
  pageCount: number;
  /** `pdf-text-layer` 表示基于真实导出 PDF 提取；`structured-fallback` 表示结构化纯文本回退 */
  source: "pdf-text-layer" | "structured-fallback";
  charCount: number;
  lineCount: number;
  fittedToOnePage: boolean;
  /** ATS 解析风险提示（如双栏阅读顺序、姓名缺失、文字层稀疏） */
  warnings: string[];
}

const TWO_COLUMN_TEMPLATES = new Set(["modern", "sidebar-left", "sidebar-right"]);

function diagnoseAtsText(resume: Resume, text: string, source: AtsTextPreviewResult["source"]): string[] {
  const warnings: string[] = [];
  if (TWO_COLUMN_TEMPLATES.has(resume.meta.templateId)) {
    warnings.push("当前为双栏侧栏模板，部分老旧招聘系统可能按栏交替读取，建议投递网申时核对下方阅读顺序或改用单栏模板。");
  }
  const name = resume.basics.name?.trim();
  if (name && !text.includes(name)) {
    warnings.push(`提取结果中未定位到姓名“${name}”，请检查基础信息是否已隐藏。`);
  }
  const nonSpaceChars = text.replace(/\s+/g, "").length;
  if (nonSpaceChars < 60) {
    warnings.push("当前可提取文本偏少（不足 60 字），建议补充核心工作/项目成果或检查是否有模块处于隐藏状态。");
  }
  if (source === "structured-fallback") {
    warnings.push("当前展示的是结构化纯文本预览（未触发浏览器 PDF 渲染）；导出 PDF 后可再次核对完整文字层。");
  }
  return warnings;
}

/**
 * “HR / ATS 实际看到的内容”文字层预览：
 * 优先基于真实生成的 PDF 调用 pdfjs-dist 提取真实文字层阅读顺序；
 * 在无浏览器字体环境或显式要求快速预览时，平滑回退到确定性纯文本结构预览。
 */
export async function extractResumeAtsTextPreview(
  resume: Resume,
  options?: {
    signal?: AbortSignal;
    forceFallback?: boolean;
  }
): Promise<AtsTextPreviewResult> {
  const buildFallback = (): AtsTextPreviewResult => {
    const lines = buildResumePlainTextLines(resume);
    const text = lines.join("\n").trim();
    const charCount = text.replace(/\s+/g, "").length;
    return {
      text,
      pages: [text],
      pageCount: 1,
      source: "structured-fallback",
      charCount,
      lineCount: text ? text.split("\n").length : 0,
      fittedToOnePage: true,
      warnings: diagnoseAtsText(resume, text, "structured-fallback"),
    };
  };

  if (options?.forceFallback || typeof window === "undefined") {
    return buildFallback();
  }

  try {
    const generated = await generateResumePdfBlob(resume);
    const buffer = await generated.blob.arrayBuffer();
    const extracted = await extractPdfTextFromData(buffer, undefined, options?.signal);
    const text = extracted.text.trim();
    if (!text) {
      return buildFallback();
    }
    return {
      text,
      pages: extracted.pageTexts,
      pageCount: extracted.pageCount,
      source: "pdf-text-layer",
      charCount: text.replace(/\s+/g, "").length,
      lineCount: text.split("\n").length,
      fittedToOnePage: generated.fittedToOnePage,
      warnings: diagnoseAtsText(resume, text, "pdf-text-layer"),
    };
  } catch (error) {
    if (options?.signal?.aborted) throw error;
    return buildFallback();
  }
}
