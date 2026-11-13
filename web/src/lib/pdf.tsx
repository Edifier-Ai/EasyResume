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
  pdf,
} from "@react-pdf/renderer";
import type { Resume, Section, ContentItem } from "./types";
import { htmlToLines } from "./richtext";
import { itemGap, sectionGap, pdfFontFamily } from "./layout";
import {
  fetchGithubContributions,
  type ContributionWeeks,
} from "@/components/shared/GithubContribution";

/**
 * PDF 导出（@react-pdf/renderer，客户端渲染）。
 * 4 模板 + 排版细调 + 证件照设置 + 字段管理 + 自定义字段 + 图标模式 +
 * 副标题居中 / 长标题模式 + GitHub 贡献图 + 证书作品 + 自动一页纸。
 * 文字层为真实 <Text>（ATS 友好）。中文：Noto Sans SC / Noto Serif SC（bundled）。
 */

/**
 * react-pdf/fontkit can decode WOFF2, but pre-subsetted CJK WOFF2 files can be
 * embedded with an invalid CID-to-glyph mapping. The PDF then keeps a usable
 * text layer while viewers render every glyph as blank. Always use the full
 * OTF sources here; the web UI can continue using WOFF2 independently.
 */
let fontsReadyPromise: Promise<void> | null = null;
function ensurePdfFonts(): Promise<void> {
  if (!fontsReadyPromise) {
    fontsReadyPromise = (async () => {
      const src = (name: string) => `/fonts/${name}.otf`;

      Font.register({
        family: "NotoSansSC",
        fonts: [
          { src: src("NotoSansSC-Regular"), fontWeight: "normal" },
          { src: src("NotoSansSC-Bold"), fontWeight: "bold" },
        ],
      });
      Font.register({
        family: "NotoSerifSC",
        fonts: [
          { src: src("NotoSerifSC-Regular"), fontWeight: "normal" },
          { src: src("NotoSerifSC-Bold"), fontWeight: "bold" },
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

/**
 * Browsers support #RRGGBBAA. react-pdf preserves that alpha for fills, but its
 * border renderer sends the 8-digit value to PDFKit as an opaque color and
 * shifts the channels. Use rgba() for fills and pre-composite borders below.
 */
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

function sty(resume: Resume, k = 1): PSty {
  const l = resume.meta.layout;
  const c = resume.basics.photoConfig;
  return {
    family: pdfFontFamily(l.fontFamily),
    base: l.fontSize * k,
    lh: l.lineHeight,
    margin: l.pageMargin * k,
    sGap: sectionGap(l) * k,
    iGap: itemGap(l) * k,
    accent: resume.meta.theme.accentColor,
    sidebarPct: l.sidebarWidthPct,
    headerSize: l.headerSize * k,
    subheaderSize: l.subheaderSize * k,
    useIconMode: l.useIconMode,
    centerSubtitle: l.centerSubtitle,
    flexibleHeaderLayout: l.flexibleHeaderLayout,
    photoW: c.width * 0.75 * k,
    photoH: c.height * 0.75 * k,
    photoRadius:
      (c.borderRadius === "medium" ? 8 : c.borderRadius === "full" ? 999 : c.borderRadius === "custom" ? c.customBorderRadius : 0) * k,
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

function EntryText({
  value,
  iconMode,
  labelText,
  s,
  light,
}: {
  value: string;
  iconMode: boolean;
  labelText?: string;
  s: PSty;
  light?: boolean;
}) {
  const isUrl = /^https?:\/\//i.test(value);
  const color = light ? "#ffffff" : "#666666";
  return (
    <View style={{ flexDirection: "row", alignItems: "center", marginRight: 10 }}>
      {iconMode ? (
        <View
          style={{
            width: 4,
            height: 4,
            borderRadius: 2,
            backgroundColor: light ? "#ffffff" : s.accent,
            marginRight: 4,
          }}
        />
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

function ContributionGrid({ weeks, s, light }: { weeks: ContributionWeeks; s: PSty; light?: boolean }) {
  const cell = 5;
  return (
    <View style={{ flexDirection: "row", marginTop: 6, flexWrap: "nowrap", overflow: "hidden" }}>
      {weeks.map((week, wi) => (
        <View key={wi} style={{ marginRight: 2 }}>
          {week.map((count, di) => (
            <View
              key={di}
              style={{
                width: cell,
                height: cell,
                marginBottom: 2,
                borderRadius: 1,
                backgroundColor:
                  count <= 0
                    ? light
                      ? "rgba(255,255,255,0.2)"
                      : "rgba(128,128,128,0.18)"
                    : count < 3
                      ? accentAlpha(s.accent, "55")
                      : count < 6
                        ? accentAlpha(s.accent, "99")
                        : s.accent,
              }}
            />
          ))}
        </View>
      ))}
    </View>
  );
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
        src={b.photo}
        style={{ width: s.photoW, height: s.photoH, objectFit: "cover", borderRadius: s.photoRadius }}
      />
    ) : null;

  const nameBlock = (
    <View>
      {showName && (
        <Text style={{ fontSize: s.base * 2.1, fontWeight: "bold", color: nameColor }}>
          {b.name || "你的姓名"}
        </Text>
      )}
      {showLabel && b.label ? (
        <Text style={{ fontSize: s.base * 1.15, color: muted, marginTop: 2 }}>{b.label}</Text>
      ) : null}
    </View>
  );

  const rest = (
    <View>
      {(entries.length > 0 || customs.length > 0) && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 4 }}>
          {entries.map((f) => (
            <EntryText key={f.key} value={b[f.key]} iconMode={s.useIconMode} labelText={FIELD_LABELS[f.key]} s={s} light={light} />
          ))}
          {customs.map((c) => (
            <EntryText
              key={c.id}
              value={c.value}
              iconMode={s.useIconMode}
              labelText={c.displayLabel ? c.label : undefined}
              s={s}
              light={light}
            />
          ))}
        </View>
      )}
      {showSummary && (
        <Text style={{ fontSize: s.base, lineHeight: s.lh, color: muted, marginTop: 4 }}>{b.summary}</Text>
      )}
      {b.githubContributionsVisible && contributions && (
        <ContributionGrid weeks={contributions} s={s} light={light} />
      )}
    </View>
  );

  if (align === "center") {
    return (
      <View style={{ alignItems: "center", textAlign: "center" }}>
        {photo && <View style={{ marginBottom: 4 }}>{photo}</View>}
        {nameBlock}
        {rest}
      </View>
    );
  }
  if (align === "right") {
    return (
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <View style={{ flex: 1, marginRight: 8 }}>
          {nameBlock}
          {rest}
        </View>
        {photo}
      </View>
    );
  }
  return (
    <View style={{ flexDirection: "row" }}>
      {photo && <View style={{ marginRight: 8 }}>{photo}</View>}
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

function ItemLines({ item, s, light = false, sectionType }: { item: ContentItem; s: PSty; light?: boolean; sectionType: Section["type"] }) {
  const lines = htmlToLines(item.text);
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
        <View minPresenceAhead={s.base * s.lh * 2} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "baseline",
              ...(s.flexibleHeaderLayout ? {} : { flexGrow: 1.5, flexBasis: 0 }),
            }}
          >
            {item.heading ? (
              <Text style={{ fontSize: s.subheaderSize, fontWeight: "bold", color: light ? "#ffffff" : "#1a1a1a", marginRight: 6 }}>
                {item.heading}
              </Text>
            ) : null}
            {inline && sub ? (
              <Text style={{ fontSize: s.base * 0.95, color: muted, marginRight: 6 }}>{sub}</Text>
            ) : null}
            {inline && link}
          </View>
          {item.dates?.start ? (
            <Text style={{ fontSize: s.base * 0.85, color: light ? "#ffffff" : "#888888" }}>
              {fmtDate(item.dates.start)} – {fmtDate(item.dates.end)}
            </Text>
          ) : null}
        </View>
      )}
      {!inline && sub ? (
        <Text style={{ fontSize: s.base * 0.95, color: muted, marginTop: 1 }}>{sub}</Text>
      ) : null}
      {!inline && link && <View style={{ marginTop: 1 }}>{link}</View>}
      {lines.map((line, i) => (
        <Text key={i} style={{ fontSize: s.base, lineHeight: s.lh, marginTop: 1, color: light ? "#ffffff" : "#1a1a1a" }}>
          {line}
        </Text>
      ))}
    </>
  );
}

function SectionView({ section, s, light = false }: { section: Section; s: PSty; light?: boolean }) {
  const items = section.items.filter((i) => i.visible ?? true);
  if (section.type === "certificates") {
    const imgs = items.filter((i) => i.photoUrl);
    if (imgs.length === 0) return null;
    return (
      <View style={{ marginBottom: s.sGap }}>
        <Text
          style={{
            fontSize: s.headerSize,
            fontWeight: "bold",
            color: light ? "#ffffff" : s.accent,
            borderBottomWidth: 1,
            borderBottomStyle: "solid",
            borderBottomColor: light
              ? blendColor("#ffffff", s.accent, 0.35)
              : blendColor(s.accent, "#ffffff", 0x33 / 255),
            paddingBottom: 3,
            marginBottom: s.iGap,
          }}
        >
          {section.title}
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {imgs.map((i) => (
            <View key={i.id} style={{ width: `${i.photoWidth ?? 100}%`, paddingRight: 4, marginBottom: 4 }}>
              <Image src={i.photoUrl!} style={{ width: "100%", objectFit: "cover", borderRadius: 3 }} />
            </View>
          ))}
        </View>
      </View>
    );
  }
  return (
    <View style={{ marginBottom: s.sGap }}>
      <Text
        style={{
          fontSize: s.headerSize,
          fontWeight: "bold",
          color: light ? "#ffffff" : s.accent,
          borderBottomWidth: 1,
          borderBottomStyle: "solid",
          borderBottomColor: light
            ? blendColor("#ffffff", s.accent, 0.35)
            : blendColor(s.accent, "#ffffff", 0x33 / 255),
          paddingBottom: 3,
          marginBottom: s.iGap,
        }}
      >
        {section.title}
      </Text>
      {items.map((it) => (
        <View key={it.id} style={{ marginBottom: s.iGap * 1.5 }}>
          <ItemLines item={it} s={s} light={light} sectionType={section.type} />
        </View>
      ))}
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
  return (
    <Page size="A4" style={{ fontFamily: s.family, color: "#1a1a1a", padding: s.margin }}>
      <View style={{ alignItems: "center", marginBottom: s.sGap }}>
        <BasicsView resume={resume} s={s} contributions={contributions} />
      </View>
      {sections.map((sec) => (
        <View key={sec.id} style={{ marginBottom: s.sGap }}>
          <Text
            style={{
              fontSize: s.headerSize,
              fontWeight: "bold",
              letterSpacing: 3,
              borderBottom: "1 solid #cccccc",
              paddingBottom: 3,
              marginBottom: s.iGap,
            }}
          >
            {sec.title}
          </Text>
          {sec.type === "certificates" ? (
            <SectionView section={sec} s={s} />
          ) : (
            sec.items
              .filter((i) => i.visible ?? true)
              .map((it) => (
                <View key={it.id} style={{ marginBottom: s.iGap * 1.5 }}>
                  <ItemLines item={it} s={s} sectionType={sec.type} />
                </View>
              ))
          )}
        </View>
      ))}
    </Page>
  );
}

function ElegantDoc({ resume, s, contributions }: { resume: Resume; s: PSty; contributions?: ContributionWeeks | null }) {
  const sections = resume.sections.filter((x) => x.visible ?? true);
  return (
    <Page size="A4" style={{ fontFamily: s.family, color: "#1a1a1a", padding: s.margin }}>
      <View
        style={{
          borderBottom: `2 solid ${s.accent}`,
          paddingBottom: s.iGap,
          marginBottom: s.sGap,
        }}
      >
        <BasicsView resume={resume} s={s} contributions={contributions} />
      </View>
      {sections.map((sec) => (
        <SectionView key={sec.id} section={sec} s={s} />
      ))}
    </Page>
  );
}

// ---------------------------------------------------------------------------
// 扩展模板（M1.5 风格族）——与 ResumePreview.tsx 视觉一致的 PDF 镜像
// ---------------------------------------------------------------------------

/** 彩色通栏页眉 + 单栏正文（curve 仅影响 Web 圆角，PDF 用直角近似）。 */
function BannerDoc({ resume, s, contributions }: { resume: Resume; s: PSty; contributions?: ContributionWeeks | null }) {
  const sections = resume.sections.filter((x) => x.visible ?? true);
  return (
    <Page size="A4" style={{ fontFamily: s.family, color: "#1a1a1a", padding: 0 }}>
      <View style={{ backgroundColor: s.accent, padding: `${s.margin * 0.7} ${s.margin}` }}>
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

/** 深色页眉（跟随主题色 accentColor）+ 单栏正文。 */
function HeaderDarkDoc({ resume, s, contributions }: { resume: Resume; s: PSty; contributions?: ContributionWeeks | null }) {
  const sections = resume.sections.filter((x) => x.visible ?? true);
  return (
    <Page size="A4" style={{ fontFamily: s.family, color: "#1a1a1a", padding: 0 }}>
      <View style={{ backgroundColor: s.accent, padding: `${s.margin * 0.7} ${s.margin}` }}>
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

/** 侧边栏骨架：彩色侧栏 + 对侧主栏。side=left 彩栏在左。 */
function SidebarSplitDoc({ resume, s, contributions, side }: { resume: Resume; s: PSty; contributions?: ContributionWeeks | null; side: "left" | "right" }) {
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

/** 时间线：单栏，分区条目左侧圆点+竖线。 */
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
              paddingBottom: 3,
              marginBottom: s.iGap,
            }}
          >
            {sec.title}
          </Text>
          {sec.type === "certificates" ? (
            <SectionView section={sec} s={s} />
          ) : (
            sec.items.filter((i) => i.visible ?? true).map((it) => (
              <View key={it.id} style={{ flexDirection: "row", marginBottom: s.iGap }}>
                <View style={{ alignItems: "center", marginRight: 8, paddingTop: 3 }}>
                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: s.accent }} />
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

/** 紧凑商务：小页边距 + 紧凑行距单栏。 */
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

/** 卡片分区：每个分区浅底圆角卡片。 */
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
          borderRadius: 10,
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
            borderRadius: 10,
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
    ) : tid === "banner-curve" || tid === "banner-flat" ? (
      <BannerDoc resume={resume} s={s} contributions={contributions} />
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
    <Document title={`${resume.basics.name || "简历"}-简历`} author={resume.basics.name || "Easy Resume"}>
      {doc}
    </Document>
  );
}

async function countPages(blob: Blob): Promise<number> {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url
    ).toString();
  }
  const task = pdfjs.getDocument({ data: await blob.arrayBuffer() });
  try {
    return (await task.promise).numPages;
  } finally {
    await task.destroy();
  }
}

export interface PdfExportResult {
  pageCount: number;
  fittedToOnePage: boolean;
}

export async function exportResumePDF(resume: Resume): Promise<PdfExportResult> {
  const b = resume.basics;
  // 确保中文字体已注册（含 WOFF2 可用性探测）后再渲染，避免 tofu 乱码
  await ensurePdfFonts();
  let contributions: ContributionWeeks | null = null;
  if (b.githubContributionsVisible && b.githubUsername) {
    try {
      contributions = await fetchGithubContributions(b.githubKey, b.githubUsername);
    } catch {
      contributions = null;
    }
  }

  let blob = await pdf(
    <ResumePDFDocument resume={resume} contributions={contributions} />
  ).toBlob();

  let pageCount = await countPages(blob);
  // 自动一页纸：逐档缩放重试，直至单页或达到与 Web 预览一致的 60% 可读性下限。
  if (resume.meta.layout.autoOnePage) {
    for (const k of [0.9, 0.8, 0.72, 0.64, 0.6]) {
      if (pageCount <= 1) break;
      blob = await pdf(
        <ResumePDFDocument resume={resume} scale={k} contributions={contributions} />
      ).toBlob();
      pageCount = await countPages(blob);
    }
  }

  const name = resume.basics.name?.trim() || "未命名";
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}-简历.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return {
    pageCount,
    fittedToOnePage: !resume.meta.layout.autoOnePage || pageCount <= 1,
  };
}
