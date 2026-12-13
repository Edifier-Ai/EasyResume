"use client";

/* eslint-disable @next/next/no-img-element -- Resume assets are local data URLs rendered at print-accurate dimensions. */

import { createContext, useContext, useLayoutEffect, useRef, useState } from "react";
import type {
  BasicFieldKey,
  BasicFieldMeta,
  Basics,
  ContentItem,
  LayoutSettings,
  Resume,
  Section,
} from "@/lib/types";
import { itemGap, sectionGap, systemFontStack, webFontStack, A4_WIDTH_PX, A4_HEIGHT_PX } from "@/lib/layout";
import { FieldIcon } from "@/lib/icons";
import { sanitizeRichTextHtml } from "@/lib/sanitizeRichText";
import { cn } from "@/lib/utils";
import { GithubContribution } from "@/components/shared/GithubContribution";
import {
  BASICS_PLACEHOLDERS,
  CONTACT_FIELD_PLACEHOLDERS,
  SECTION_PLACEHOLDERS,
  hasRichTextContent,
  isContentItemEmpty,
  previewPlaceholderColor,
  resolveContactPlaceholders,
} from "./placeholders";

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
  useSystemFonts: boolean;
  base: number;
  sGap: number;
  iGap: number;
  headerSize: number;
  subheaderSize: number;
}

const PreviewCtx = createContext<{
  interactive: boolean;
  disableLinks?: boolean;
  activeSectionId?: string;
  activeItemId?: string;
  activeBasicField?: string;
  expandBasicsPlaceholders?: boolean;
  onLocate?: (sectionId?: string, itemId?: string, basicField?: string) => void;
  sheetMinHeight?: number;
}>({ interactive: false });

function sectionActiveStyle(light = false): React.CSSProperties {
  return light
    ? {
        outline: "2px solid rgba(255, 255, 255, 0.9)",
        outlineOffset: 5,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        borderRadius: 7,
      }
    : {
        outline: "2px solid rgba(37, 99, 235, 0.6)",
        outlineOffset: 5,
        backgroundColor: "rgba(37, 99, 235, 0.035)",
        borderRadius: 7,
      };
}

function itemActiveStyle(light = false): React.CSSProperties {
  return light
    ? {
        outline: "1.5px solid rgba(255, 255, 255, 0.85)",
        outlineOffset: 2,
        backgroundColor: "rgba(255, 255, 255, 0.12)",
        borderRadius: 4,
      }
    : {
        outline: "1.5px solid rgba(37, 99, 235, 0.45)",
        outlineOffset: 2,
        backgroundColor: "rgba(37, 99, 235, 0.04)",
        borderRadius: 4,
      };
}

function basicsParentContextStyle(light = false): React.CSSProperties {
  return {
    outline: light
      ? "1.5px dashed rgba(255, 255, 255, 0.38)"
      : "1.5px dashed rgba(37, 99, 235, 0.28)",
    outlineOffset: 6,
    borderRadius: 8,
  };
}

function basicFieldActiveStyle(light = false): React.CSSProperties {
  return light
    ? {
        outline: "2px solid #ffffff",
        outlineOffset: 3,
        backgroundColor: "rgba(255, 255, 255, 0.22)",
        boxShadow: "0 0 0 4px rgba(255, 255, 255, 0.2)",
        borderRadius: 5,
      }
    : {
        outline: "2px solid #2563eb",
        outlineOffset: 3,
        backgroundColor: "rgba(37, 99, 235, 0.1)",
        boxShadow: "0 0 0 4px rgba(37, 99, 235, 0.14)",
        borderRadius: 5,
      };
}

function selectedPlaceholderColor(light: boolean): string {
  return light ? "#ffffff" : "#1d4ed8";
}

function parseHexColor(color: string): [number, number, number] | null {
  const hex = color.replace(/^#/, "");
  const normalized =
    hex.length === 3
      ? hex
          .split("")
          .map((c) => `${c}${c}`)
          .join("")
      : hex;
  if (!/^[0-9a-f]{6}$/i.test(normalized)) return null;
  const n = Number.parseInt(normalized, 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

/** 深色页眉配色：以深炭蓝 #0f172a 为底，微调融入 20% 主题强调色，与亮色横幅拉开层级 */
export function darkHeaderBackground(accent: string): string {
  const rgb = parseHexColor(accent);
  if (!rgb) return "#0f172a";
  const base: [number, number, number] = [15, 23, 42];
  const mix = (i: number) => Math.round(rgb[i] * 0.2 + base[i] * 0.8);
  return `#${[mix(0), mix(1), mix(2)]
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")}`;
}

function useSty(resume: Resume, useSystemFonts: boolean): Sty {
  const l = resume.meta.layout;
  return {
    l,
    accent: resume.meta.theme.accentColor,
    font: useSystemFonts ? systemFontStack(l.fontFamily) : webFontStack(l.fontFamily),
    useSystemFonts,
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
  const ctx = useContext(PreviewCtx);
  const c = resume.basics.photoConfig;
  if (!c.visible) return null;

  const hasPhoto = Boolean(resume.basics.photo);
  const showPlaceholder = !hasPhoto && ctx.interactive && Boolean(ctx.expandBasicsPlaceholders);
  if (!hasPhoto && !showPlaceholder) return null;

  const selected = ctx.interactive && ctx.activeBasicField === "photo";
  const width = c.width * scale;
  const height = c.height * scale;
  const radius = photoRadius(resume) * scale;
  const handleClick = ctx.interactive
    ? (e: React.MouseEvent) => {
        e.stopPropagation();
        ctx.onLocate?.("basics", undefined, "photo");
      }
    : undefined;

  if (hasPhoto) {
    return (
      <img
        src={resume.basics.photo}
        alt="证件照"
        data-basic-field={ctx.interactive ? "photo" : undefined}
        data-basic-active={selected ? "true" : undefined}
        onClick={handleClick}
        style={{
          width,
          height,
          objectFit: "cover",
          borderRadius: radius,
          ...(selected
            ? {
                outline: light ? "2.5px solid #ffffff" : "2.5px solid #2563eb",
                outlineOffset: 3,
                boxShadow: light
                  ? "0 0 0 5px rgba(255, 255, 255, 0.24)"
                  : "0 0 0 5px rgba(37, 99, 235, 0.18)",
              }
            : undefined),
        }}
        className={cn(
          "shrink-0 transition-shadow",
          ctx.interactive && "cursor-pointer",
          light ? "ring-1 ring-white/30" : "ring-1 ring-black/10"
        )}
      />
    );
  }

  return (
    <div
      data-preview-placeholder="true"
      data-basic-field="photo"
      data-basic-active={selected ? "true" : undefined}
      onClick={handleClick}
      style={{
        width,
        height,
        borderRadius: radius,
        borderWidth: selected ? 2 : 1.5,
        borderStyle: "dashed",
        borderColor: selected
          ? light
            ? "#ffffff"
            : "#2563eb"
          : light
            ? "rgba(255, 255, 255, 0.45)"
            : "rgba(15, 23, 42, 0.24)",
        backgroundColor: selected
          ? light
            ? "rgba(255, 255, 255, 0.22)"
            : "rgba(37, 99, 235, 0.1)"
          : light
            ? "rgba(255, 255, 255, 0.08)"
            : "rgba(15, 23, 42, 0.025)",
        boxShadow: selected
          ? light
            ? "0 0 0 4px rgba(255, 255, 255, 0.2)"
            : "0 0 0 4px rgba(37, 99, 235, 0.14)"
          : undefined,
        color: selected ? selectedPlaceholderColor(light) : previewPlaceholderColor(light),
        fontSize: Math.max(10, Math.round(11 * scale)),
      }}
      className="print:hidden flex shrink-0 cursor-pointer select-none flex-col items-center justify-center gap-1 text-center transition-colors"
    >
      <FieldIcon name="Camera" className="size-3.5 opacity-80" />
      <span className="leading-none">{BASICS_PLACEHOLDERS.photo}</span>
    </div>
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
      {fmtDate(item.dates.start)}
      {item.dates.end !== undefined ? ` – ${fmtDate(item.dates.end)}` : ""}
    </span>
  );
}

function LinkText({ url, label, sty, light }: { url: string; label?: string; sty: Sty; light?: boolean }) {
  const ctx = useContext(PreviewCtx);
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
  if (ctx.disableLinks) {
    return (
      <span
        style={{ fontSize: sty.base * 0.9, color: light ? "#fff" : sty.accent }}
        className="break-all underline underline-offset-2"
      >
        {text}
      </span>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      style={{ fontSize: sty.base * 0.9, color: light ? "#fff" : sty.accent }}
      className="break-all underline underline-offset-2"
    >
      {text}
    </a>
  );
}

function RichBody({ html, sty, color }: { html: string; sty: Sty; color?: string }) {
  const safeHtml = sanitizeRichTextHtml(html);
  return (
    <div
      className="[&_ol]:list-decimal [&_ol]:pl-4 [&_p]:my-0.5 [&_ul]:list-disc [&_ul]:pl-4"
      style={{ fontSize: sty.base, lineHeight: sty.l.lineHeight, color }}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
}

function BasicEntry({
  fieldKey,
  value,
  icon,
  labelText,
  sty,
  light = false,
  isPlaceholder = false,
  selected = false,
}: {
  fieldKey?: string;
  value: string;
  icon: string;
  labelText?: string;
  sty: Sty;
  light?: boolean;
  isPlaceholder?: boolean;
  selected?: boolean;
}) {
  const ctx = useContext(PreviewCtx);
  const color = isPlaceholder
    ? selected
      ? selectedPlaceholderColor(light)
      : previewPlaceholderColor(light)
    : selected
      ? light
        ? "#ffffff"
        : "var(--foreground)"
      : light
        ? "rgba(255,255,255,0.88)"
        : "var(--muted-foreground)";
  const isUrl = !isPlaceholder && /^https?:\/\//i.test(value);
  const body = isUrl ? (
    ctx.disableLinks ? (
      <span className="break-all underline underline-offset-2">{value}</span>
    ) : (
      <a href={value} target="_blank" rel="noreferrer" className="break-all underline underline-offset-2">
        {value}
      </a>
    )
  ) : (
    value
  );
  return (
    <span
      data-basic-field={ctx.interactive ? fieldKey : undefined}
      data-basic-active={selected ? "true" : undefined}
      data-preview-placeholder={isPlaceholder ? "true" : undefined}
      onClick={
        ctx.interactive && fieldKey
          ? (e) => {
              if (e.target instanceof Element && e.target.closest("a")) return;
              e.stopPropagation();
              ctx.onLocate?.("basics", undefined, fieldKey);
            }
          : undefined
      }
      className={cn(
        "inline-flex max-w-full items-center gap-1 transition-colors",
        isPlaceholder && "print:hidden select-none",
        ctx.interactive && fieldKey && "cursor-pointer",
        selected && "font-medium"
      )}
      style={{
        fontSize: sty.base * 0.9,
        color,
        ...(selected ? basicFieldActiveStyle(light) : undefined),
      }}
    >
      {sty.l.useIconMode ? (
        <FieldIcon name={icon} className="size-3 shrink-0" />
      ) : labelText ? (
        <span>{labelText}：</span>
      ) : null}
      {body}
    </span>
  );
}

type ContactBasicFieldMeta = BasicFieldMeta & {
  key: Exclude<BasicFieldKey, "name" | "label" | "summary">;
};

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
  const ctx = useContext(PreviewCtx);
  const b = resume.basics;
  const align = alignOverride ?? b.layout;
  const muted = light ? "rgba(255,255,255,0.88)" : "var(--muted-foreground)";
  const placeholderColor = previewPlaceholderColor(light);
  const showPlaceholders = ctx.interactive;
  const expandSlots = showPlaceholders && Boolean(ctx.expandBasicsPlaceholders);
  const active = ctx.activeSectionId === "basics";

  const nameVisible = b.fieldOrder.find((f) => f.key === "name")?.visible ?? true;
  const labelVisible = b.fieldOrder.find((f) => f.key === "label")?.visible ?? true;
  const summaryVisible = b.fieldOrder.find((f) => f.key === "summary")?.visible ?? false;
  const hasName = b.name.trim().length > 0;
  const hasLabel = b.label.trim().length > 0;
  const hasSummary = b.summary.trim().length > 0;

  const visibleContactFields = b.fieldOrder.filter(
    (f): f is ContactBasicFieldMeta =>
      f.visible && f.key !== "name" && f.key !== "label" && f.key !== "summary"
  );
  const visibleCustomFields = b.customFields.filter((c) => c.visible ?? true);

  const filledEntries = visibleContactFields.filter((f) => (b[f.key] ?? "").trim() !== "");
  const filledCustomEntries = visibleCustomFields.filter((c) => c.value.trim() !== "");
  const hasContacts = filledEntries.length > 0 || filledCustomEntries.length > 0;
  const compactPlaceholders =
    showPlaceholders && !expandSlots && !hasContacts ? resolveContactPlaceholders(b) : [];

  const showName = nameVisible && (hasName || showPlaceholders);
  const showLabel = labelVisible && (hasLabel || showPlaceholders);
  const showSummary = summaryVisible && hasSummary;
  const showSummaryPlaceholder =
    showPlaceholders &&
    summaryVisible &&
    !hasSummary &&
    (expandSlots || (!hasName && !hasLabel && !hasContacts));
  const hasGithubUsername = b.githubUsername.trim().length > 0;
  const showGithubReal = b.githubContributionsVisible && hasGithubUsername;
  const showGithubPlaceholder =
    showPlaceholders && b.githubContributionsVisible && !hasGithubUsername;

  const renderedBasicKeys = new Set<string>();
  if (b.photoConfig.visible && (Boolean(b.photo) || expandSlots)) {
    renderedBasicKeys.add("photo");
  }
  if (showName) renderedBasicKeys.add("name");
  if (showLabel) renderedBasicKeys.add("label");
  if (expandSlots) {
    for (const f of visibleContactFields) renderedBasicKeys.add(f.key);
    for (const c of visibleCustomFields) renderedBasicKeys.add(`custom:${c.id}`);
  } else {
    for (const f of filledEntries) renderedBasicKeys.add(f.key);
    for (const c of filledCustomEntries) renderedBasicKeys.add(`custom:${c.id}`);
    for (const p of compactPlaceholders) renderedBasicKeys.add(p.key);
  }
  if (showSummary || showSummaryPlaceholder) renderedBasicKeys.add("summary");
  if (showGithubReal || showGithubPlaceholder) renderedBasicKeys.add("github");

  const isSelected = (fieldKey: string) => ctx.interactive && ctx.activeBasicField === fieldKey;
  const locateField = (fieldKey: string) =>
    ctx.interactive
      ? (e: React.MouseEvent) => {
          e.stopPropagation();
          ctx.onLocate?.("basics", undefined, fieldKey);
        }
      : undefined;

  const nameSelected = isSelected("name");
  const labelSelected = isSelected("label");
  const summarySelected = isSelected("summary");
  const githubSelected = isSelected("github");

  const nameBlock = (
    <>
      {showName && (
        <h1
          data-basic-field={ctx.interactive ? "name" : undefined}
          data-basic-active={nameSelected ? "true" : undefined}
          data-preview-placeholder={!hasName && showPlaceholders ? "true" : undefined}
          onClick={locateField("name")}
          className={cn(
            !hasName && showPlaceholders && "print:hidden select-none",
            ctx.interactive && "cursor-pointer"
          )}
          style={{
            fontSize: sty.base * 2.1,
            fontWeight: 700,
            lineHeight: 1.2,
            width: "fit-content",
            maxWidth: "100%",
            marginInline: align === "center" ? "auto" : undefined,
            color: !hasName
              ? nameSelected
                ? selectedPlaceholderColor(light)
                : placeholderColor
              : light
                ? "#fff"
                : undefined,
            ...(nameSelected ? basicFieldActiveStyle(light) : undefined),
          }}
        >
          {hasName ? b.name : BASICS_PLACEHOLDERS.name}
        </h1>
      )}
      {showLabel && (
        <p
          data-basic-field={ctx.interactive ? "label" : undefined}
          data-basic-active={labelSelected ? "true" : undefined}
          data-preview-placeholder={!hasLabel && showPlaceholders ? "true" : undefined}
          onClick={locateField("label")}
          className={cn(
            !hasLabel && showPlaceholders && "print:hidden select-none",
            ctx.interactive && "cursor-pointer"
          )}
          style={{
            fontSize: sty.base * 1.15,
            marginTop: 2,
            width: "fit-content",
            maxWidth: "100%",
            marginInline: align === "center" ? "auto" : undefined,
            color: !hasLabel
              ? labelSelected
                ? selectedPlaceholderColor(light)
                : placeholderColor
              : labelSelected && !light
                ? "var(--foreground)"
                : muted,
            ...(labelSelected ? basicFieldActiveStyle(light) : undefined),
          }}
        >
          {hasLabel ? b.label : BASICS_PLACEHOLDERS.label}
        </p>
      )}
    </>
  );

  const contactItems: React.ReactNode[] = [];
  if (expandSlots) {
    for (const f of visibleContactFields) {
      const rawVal = (b[f.key] ?? "").trim();
      const filled = rawVal.length > 0;
      contactItems.push(
        <BasicEntry
          key={f.key}
          fieldKey={f.key}
          value={filled ? b[f.key] : CONTACT_FIELD_PLACEHOLDERS[f.key].text}
          icon={f.icon}
          labelText={FIELD_LABELS[f.key]}
          sty={sty}
          light={light}
          isPlaceholder={!filled}
          selected={isSelected(f.key)}
        />
      );
    }
    for (const c of visibleCustomFields) {
      const customKey = `custom:${c.id}`;
      const filled = c.value.trim().length > 0;
      const rawLabel = c.label.trim();
      contactItems.push(
        <BasicEntry
          key={customKey}
          fieldKey={customKey}
          value={filled ? c.value : rawLabel ? `待填${rawLabel}` : BASICS_PLACEHOLDERS.custom}
          icon={c.icon}
          labelText={c.displayLabel ? rawLabel || "自定义" : undefined}
          sty={sty}
          light={light}
          isPlaceholder={!filled}
          selected={isSelected(customKey)}
        />
      );
    }
  } else if (hasContacts) {
    for (const f of filledEntries) {
      contactItems.push(
        <BasicEntry
          key={f.key}
          fieldKey={f.key}
          value={b[f.key]}
          icon={f.icon}
          labelText={FIELD_LABELS[f.key]}
          sty={sty}
          light={light}
          selected={isSelected(f.key)}
        />
      );
    }
    for (const c of filledCustomEntries) {
      const customKey = `custom:${c.id}`;
      contactItems.push(
        <BasicEntry
          key={customKey}
          fieldKey={customKey}
          value={c.value}
          icon={c.icon}
          labelText={c.displayLabel ? c.label : undefined}
          sty={sty}
          light={light}
          selected={isSelected(customKey)}
        />
      );
    }
  }

  const contactLines = (
    <>
      {contactItems.length > 0 && (
        <div
          className={cn(
            "flex flex-wrap gap-x-3 gap-y-1.5",
            align === "center" && "justify-center"
          )}
          style={{ marginTop: 6 }}
        >
          {contactItems}
        </div>
      )}
      {!expandSlots && !hasContacts && compactPlaceholders.length > 0 && (
        <div
          data-preview-placeholder="true"
          className={cn(
            "print:hidden flex select-none flex-wrap gap-x-3 gap-y-1.5",
            align === "center" && "justify-center"
          )}
          style={{ marginTop: 6 }}
        >
          {compactPlaceholders.map((p) => (
            <BasicEntry
              key={p.key}
              fieldKey={p.key}
              value={p.text}
              icon={p.icon}
              labelText={p.label}
              sty={sty}
              light={light}
              isPlaceholder
              selected={isSelected(p.key)}
            />
          ))}
        </div>
      )}
      {showSummary && (
        <p
          data-basic-field={ctx.interactive ? "summary" : undefined}
          data-basic-active={summarySelected ? "true" : undefined}
          onClick={locateField("summary")}
          className={ctx.interactive ? "cursor-pointer" : undefined}
          style={{
            fontSize: sty.base,
            lineHeight: sty.l.lineHeight,
            color: summarySelected && !light ? "var(--foreground)" : muted,
            marginTop: 6,
            ...(summarySelected ? basicFieldActiveStyle(light) : undefined),
          }}
        >
          {b.summary}
        </p>
      )}
      {showSummaryPlaceholder && (
        <p
          data-preview-placeholder="true"
          data-basic-field="summary"
          data-basic-active={summarySelected ? "true" : undefined}
          onClick={locateField("summary")}
          className="print:hidden cursor-pointer select-none"
          style={{
            fontSize: sty.base,
            lineHeight: sty.l.lineHeight,
            color: summarySelected ? selectedPlaceholderColor(light) : placeholderColor,
            marginTop: 6,
            ...(summarySelected ? basicFieldActiveStyle(light) : undefined),
          }}
        >
          {BASICS_PLACEHOLDERS.summary}
        </p>
      )}
      {showGithubReal && (
        <div
          data-basic-field={ctx.interactive ? "github" : undefined}
          data-basic-active={githubSelected ? "true" : undefined}
          onClick={locateField("github")}
          className={ctx.interactive ? "cursor-pointer" : undefined}
          style={{
            marginTop: 8,
            ...(githubSelected ? basicFieldActiveStyle(light) : undefined),
          }}
        >
          <GithubContribution token={b.githubKey} username={b.githubUsername} accent={light ? "#ffffff" : sty.accent} />
        </div>
      )}
      {showGithubPlaceholder && (
        <div
          data-preview-placeholder="true"
          data-basic-field="github"
          data-basic-active={githubSelected ? "true" : undefined}
          onClick={locateField("github")}
          className="print:hidden inline-flex cursor-pointer select-none items-center gap-1.5 rounded border border-dashed px-2.5 py-1"
          style={{
            marginTop: 8,
            fontSize: sty.base * 0.85,
            borderColor: githubSelected
              ? light
                ? "#ffffff"
                : "#2563eb"
              : light
                ? "rgba(255, 255, 255, 0.4)"
                : "rgba(15, 23, 42, 0.22)",
            color: githubSelected ? selectedPlaceholderColor(light) : placeholderColor,
            ...(githubSelected ? basicFieldActiveStyle(light) : undefined),
          }}
        >
          <FieldIcon name="GitBranch" className="size-3 shrink-0" />
          <span>{BASICS_PLACEHOLDERS.github}</span>
        </div>
      )}
    </>
  );

  const hasActiveChild = Boolean(
    ctx.activeBasicField && renderedBasicKeys.has(ctx.activeBasicField)
  );
  const outerActiveStyle = active
    ? hasActiveChild
      ? basicsParentContextStyle(light)
      : sectionActiveStyle(light)
    : undefined;

  const clickProps = ctx.interactive
    ? {
        "data-section-id": "basics",
        style: outerActiveStyle,
        onClick: (e: React.MouseEvent) => {
          if (e.target instanceof Element && e.target.closest("a")) return;
          ctx.onLocate?.("basics");
        },
      }
    : {};

  if (align === "center") {
    return (
      <div {...clickProps} className={`flex flex-col items-center text-center ${ctx.interactive ? "cursor-pointer" : ""}`}>
        <Photo resume={resume} scale={sty.base / 16} light={light} />
        <div style={{ marginTop: 6 }}>{nameBlock}</div>
        <div className="flex flex-col items-center">{contactLines}</div>
      </div>
    );
  }
  if (align === "right") {
    return (
      <div {...clickProps} className={`flex items-start justify-between gap-4 ${ctx.interactive ? "cursor-pointer" : ""}`}>
        <div className="min-w-0 flex-1">
          {nameBlock}
          {contactLines}
        </div>
        <Photo resume={resume} scale={sty.base / 16} light={light} />
      </div>
    );
  }
  return (
    <div {...clickProps} className={`flex items-start gap-4 ${ctx.interactive ? "cursor-pointer" : ""}`}>
      <Photo resume={resume} scale={sty.base / 16} light={light} />
      <div className="min-w-0 flex-1">
        {nameBlock}
        {contactLines}
      </div>
    </div>
  );
}

function eduLine(item: ContentItem): string {
  return [item.major, item.degree, item.gpa ? `GPA ${item.gpa}` : ""]
    .filter(Boolean)
    .join(" · ");
}

function ItemPlaceholderBody({
  sectionType,
  sectionId,
  itemId,
  sty,
  light = false,
}: {
  sectionType: Section["type"];
  sectionId: string;
  itemId?: string;
  sty: Sty;
  light?: boolean;
}) {
  const ctx = useContext(PreviewCtx);
  const ph = SECTION_PLACEHOLDERS[sectionType];
  const color = previewPlaceholderColor(light);
  const inline = sty.l.centerSubtitle;
  const active = Boolean(itemId) && ctx.activeItemId === itemId;
  const hasHeader = Boolean(ph.heading || ph.subheading || ph.dates);

  return (
    <div
      data-preview-placeholder="true"
      data-item-id={itemId}
      className="print:hidden select-none cursor-pointer"
      style={active ? itemActiveStyle(light) : undefined}
      onClick={(e) => {
        e.stopPropagation();
        ctx.onLocate?.(sectionId, itemId);
      }}
    >
      {hasHeader && (
        <div className="flex items-baseline gap-3">
          <div
            className="flex flex-wrap items-baseline gap-x-2"
            style={sty.l.flexibleHeaderLayout ? undefined : { flexGrow: 1.5, flexBasis: 0 }}
          >
            {ph.heading && (
              <span className="font-semibold" style={{ fontSize: sty.subheaderSize, color }}>
                {ph.heading}
              </span>
            )}
            {inline && ph.subheading && (
              <span style={{ fontSize: sty.base * 0.95, color }}>{ph.subheading}</span>
            )}
          </div>
          {ph.dates && (
            <div style={sty.l.flexibleHeaderLayout ? { marginLeft: "auto" } : { flexShrink: 0 }}>
              <span className="shrink-0 tabular-nums" style={{ fontSize: sty.base * 0.85, color }}>
                {ph.dates}
              </span>
            </div>
          )}
        </div>
      )}
      {!inline && ph.subheading && (
        <p style={{ fontSize: sty.base * 0.95, color, marginTop: 1 }}>{ph.subheading}</p>
      )}
      {ph.bullets && ph.bullets.length > 0 && (
        <ul
          className="list-disc pl-4"
          style={{
            fontSize: sty.base,
            lineHeight: sty.l.lineHeight,
            color,
            marginTop: hasHeader ? 3 : 0,
          }}
        >
          {ph.bullets.map((line) => (
            <li key={line} className="my-0.5">
              {line}
            </li>
          ))}
        </ul>
      )}
      {ph.paragraphs && ph.paragraphs.length > 0 && (
        <div
          style={{
            fontSize: sty.base,
            lineHeight: sty.l.lineHeight,
            color,
            marginTop: hasHeader ? 3 : 0,
          }}
        >
          {ph.paragraphs.map((line) => (
            <p key={line} className="my-0.5">
              {line}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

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
  if (ctx.interactive && isContentItemEmpty(item, sectionType)) {
    return (
      <ItemPlaceholderBody
        sectionType={sectionType}
        sectionId={sectionId}
        itemId={item.id}
        sty={sty}
        light={light}
      />
    );
  }
  const muted = light ? "rgba(255,255,255,0.82)" : undefined;
  const sub = sectionType === "education" ? eduLine(item) : item.subheading;
  const headerSize = sty.subheaderSize;
  const inline = sty.l.centerSubtitle;
  const active = ctx.activeItemId === item.id;

  return (
    <div
      data-item-id={item.id}
      className={ctx.interactive ? "cursor-pointer" : undefined}
      style={active ? itemActiveStyle(light) : undefined}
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
      {hasRichTextContent(item.text) && <RichBody html={item.text} sty={sty} color={muted} />}
    </div>
  );
}

function SectionTitle({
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

function SectionShell({
  section,
  title,
  light = false,
  children,
}: {
  section: Section;
  title: React.ReactNode;
  light?: boolean;
  children?: React.ReactNode;
}) {
  const ctx = useContext(PreviewCtx);
  const active = ctx.activeSectionId === section.id;
  return (
    <section
      data-section-id={section.id}
      className={ctx.interactive ? "cursor-pointer" : undefined}
      style={active ? sectionActiveStyle(light) : undefined}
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

/** 证书/荣誉区块：同时渲染文字证书条目与图片证书，导入文字荣誉不再丢失 */
function CertificatesBlock({
  section,
  sty,
  light = false,
}: {
  section: Section;
  sty: Sty;
  light?: boolean;
}) {
  const ctx = useContext(PreviewCtx);
  const visibleItems = section.items.filter((i) => i.visible ?? true);
  const textItems = visibleItems.filter(
    (i) => !i.photoUrl && (i.heading?.trim() || i.subheading?.trim() || hasRichTextContent(i.text))
  );
  const imgs = visibleItems.filter((i) => Boolean(i.photoUrl));
  if (textItems.length === 0 && imgs.length === 0) {
    if (!ctx.interactive) return null;
    return <ItemPlaceholderBody sectionType="certificates" sectionId={section.id} sty={sty} light={light} />;
  }

  return (
    <div style={{ display: "grid", gap: sty.iGap }}>
      {textItems.length > 0 && (
        <div style={{ display: "grid", gap: sty.iGap }}>
          {textItems.map((it) => (
            <ItemBody
              key={it.id}
              item={it}
              sty={sty}
              light={light}
              sectionType="certificates"
              sectionId={section.id}
            />
          ))}
        </div>
      )}
      {imgs.length > 0 && (
        <div className="flex flex-wrap" style={{ gap: 8 }}>
          {imgs.map((i) => (
            <figure
              key={i.id}
              style={{ width: `calc(${i.photoWidth ?? 100}% - 8px)` }}
              className="space-y-1"
            >
              <img
                src={i.photoUrl}
                alt={i.heading || "证书"}
                style={{ width: "100%", objectFit: "cover", borderRadius: 4 }}
              />
              {i.heading && (
                <figcaption
                  style={{
                    fontSize: sty.base * 0.85,
                    color: light ? "rgba(255,255,255,0.8)" : "var(--muted-foreground)",
                  }}
                >
                  {i.heading}
                </figcaption>
              )}
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}

function SectionItems({
  section,
  sty,
  light = false,
}: {
  section: Section;
  sty: Sty;
  light?: boolean;
}) {
  const ctx = useContext(PreviewCtx);
  if (section.type === "certificates") {
    return <CertificatesBlock section={section} sty={sty} light={light} />;
  }
  const items = section.items.filter((i) => i.visible ?? true);
  if (items.length === 0) {
    if (!ctx.interactive) return null;
    return <ItemPlaceholderBody sectionType={section.type} sectionId={section.id} sty={sty} light={light} />;
  }
  return (
    <div style={{ display: "grid", gap: sty.iGap * 1.5 }}>
      {items.map((it) => (
        <ItemBody
          key={it.id}
          item={it}
          sty={sty}
          light={light}
          sectionType={section.type}
          sectionId={section.id}
        />
      ))}
    </div>
  );
}

function SectionBlock({
  section,
  sty,
  center = false,
}: {
  section: Section;
  sty: Sty;
  center?: boolean;
}) {
  return (
    <SectionShell
      section={section}
      title={<SectionTitle title={section.title} sty={sty} center={center} />}
    >
      <SectionItems section={section} sty={sty} />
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
// 双栏布局共享骨架（Modern / SidebarLeft / SidebarRight）
// 1) 不再使用嵌套 <main>，改用 <div> 保持单文档地标合法；
// 2) 彩底侧栏背景由外层 sheet 绝对定位铺满，测量层保持自然高度，
//    既支持多页侧栏自动延展不截断，又不会反向锁死 AutoOnePage 缩放比例。
// ---------------------------------------------------------------------------
function SidebarSplitLayout({
  resume,
  sty,
  side,
  titleStyle = "standard",
}: {
  resume: Resume;
  sty: Sty;
  side: "left" | "right";
  titleStyle?: "standard" | "band";
}) {
  const m = sty.l.pageMargin;
  const sections = resume.sections.filter((s) => s.visible ?? true);
  const sidebar = sections.filter((s) => SIDEBAR_TYPES.has(s.type));
  const main = sections.filter((s) => !SIDEBAR_TYPES.has(s.type));
  const Title = titleStyle === "band" ? BandTitle : SectionTitle;

  const bar = (
    <aside
      style={{
        width: `${sty.l.sidebarWidthPct}%`,
        color: "#fff",
        padding: m * 0.7,
        flexShrink: 0,
      }}
    >
      <BasicsBlock resume={resume} sty={sty} light />
      <div style={{ marginTop: sty.sGap, display: "grid", gap: sty.sGap }}>
        {sidebar.map((s) => (
          <SectionShell key={s.id} section={s} light title={<Title title={s.title} sty={sty} light />}>
            <SectionItems section={s} sty={sty} light />
          </SectionShell>
        ))}
      </div>
    </aside>
  );

  const body = (
    <div style={{ flex: 1, minWidth: 0, padding: `${m * 0.7}px ${m * 0.8}px` }}>
      <div style={{ display: "grid", gap: sty.sGap }}>
        {main.map((s) => (
          <SectionShell key={s.id} section={s} title={<Title title={s.title} sty={sty} />}>
            <SectionItems section={s} sty={sty} />
          </SectionShell>
        ))}
      </div>
    </div>
  );

  return (
    <div className="relative flex" style={{ fontFamily: sty.font }}>
      {side === "left" ? bar : body}
      {side === "left" ? body : bar}
    </div>
  );
}

function ModernTemplate({ resume, sty }: { resume: Resume; sty: Sty }) {
  return <SidebarSplitLayout resume={resume} sty={sty} side="left" titleStyle="standard" />;
}

// ---------------------------------------------------------------------------
// 极简（纯黑白 ATS 友好，细线分隔，不引入彩色）
// ---------------------------------------------------------------------------
function MinimalTemplate({ resume, sty }: { resume: Resume; sty: Sty }) {
  const sections = resume.sections.filter((s) => s.visible ?? true);
  const monoSty: Sty = { ...sty, accent: "#111827" };
  return (
    <div style={{ padding: sty.l.pageMargin, fontFamily: sty.font }}>
      <div style={{ marginBottom: sty.sGap }}>
        <BasicsBlock resume={resume} sty={monoSty} />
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
            <SectionItems section={s} sty={monoSty} />
          </SectionShell>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 典雅（宋体 + 居中页眉 + 居中发丝线标题，与模板描述完全一致）
// ---------------------------------------------------------------------------
function ElegantTemplate({ resume, sty }: { resume: Resume; sty: Sty }) {
  const sections = resume.sections.filter((s) => s.visible ?? true);
  const serifFont = sty.useSystemFonts ? systemFontStack("serif") : webFontStack("serif");
  const elegantSty: Sty = { ...sty, font: serifFont };
  return (
    <div style={{ padding: sty.l.pageMargin, fontFamily: serifFont }}>
      <div
        style={{
          marginBottom: sty.sGap,
          borderBottom: `1.5px solid ${sty.accent}`,
          paddingBottom: sty.iGap,
        }}
      >
        <BasicsBlock resume={resume} sty={elegantSty} alignOverride="center" />
      </div>
      <div style={{ display: "grid", gap: sty.sGap }}>
        {sections.map((s) => (
          <SectionBlock key={s.id} section={s} sty={elegantSty} center />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 扩展模板（M1.5 风格族）
// ---------------------------------------------------------------------------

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

function SectionFlow({ resume, sty, light = false }: { resume: Resume; sty: Sty; light?: boolean }) {
  const sections = resume.sections.filter((s) => s.visible ?? true);
  return (
    <div style={{ display: "grid", gap: sty.sGap }}>
      {sections.map((s) => (
        <SectionShell key={s.id} section={s} light={light} title={<BandTitle title={s.title} sty={sty} light={light} />}>
          <SectionItems section={s} sty={sty} light={light} />
        </SectionShell>
      ))}
    </div>
  );
}

function BannerTemplate({ resume, sty, curve }: { resume: Resume; sty: Sty; curve: boolean }) {
  const m = sty.l.pageMargin;
  return (
    <div className="flex flex-col" style={{ fontFamily: sty.font }}>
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

/** 深色页眉：深炭色页眉底色 + 强调色底边装饰条，明显区别于亮色 Banner */
function HeaderDarkTemplate({ resume, sty }: { resume: Resume; sty: Sty }) {
  const m = sty.l.pageMargin;
  const darkBg = darkHeaderBackground(sty.accent);
  return (
    <div className="flex flex-col" style={{ fontFamily: sty.font }}>
      <div
        style={{
          backgroundColor: darkBg,
          borderBottom: `3px solid ${sty.accent}`,
          padding: `${m * 0.75}px ${m}px`,
        }}
      >
        <BasicsBlock resume={resume} sty={sty} light />
      </div>
      <div style={{ padding: `${m * 0.6}px ${m}px ${m}px` }}>
        <SectionFlow resume={resume} sty={sty} />
      </div>
    </div>
  );
}

function SidebarSplitTemplate({ resume, sty, side }: { resume: Resume; sty: Sty; side: "left" | "right" }) {
  return <SidebarSplitLayout resume={resume} sty={sty} side={side} titleStyle="band" />;
}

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
  const ctx = useContext(PreviewCtx);
  const placeholder = ctx.interactive && isContentItemEmpty(item, sectionType);
  return (
    <div className={placeholder ? "print:hidden" : undefined} style={{ display: "flex", gap: 10 }}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          paddingTop: 4,
          opacity: placeholder ? 0.38 : 1,
        }}
      >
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

function TimelinePlaceholderItem({
  sty,
  sectionType,
  sectionId,
}: {
  sty: Sty;
  sectionType: Section["type"];
  sectionId: string;
}) {
  return (
    <div className="print:hidden" style={{ display: "flex", gap: 10 }}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          paddingTop: 4,
          opacity: 0.38,
        }}
      >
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
        <ItemPlaceholderBody sectionType={sectionType} sectionId={sectionId} sty={sty} />
      </div>
    </div>
  );
}

function TimelineTemplate({ resume, sty }: { resume: Resume; sty: Sty }) {
  const ctx = useContext(PreviewCtx);
  const sections = resume.sections.filter((s) => s.visible ?? true);
  return (
    <div style={{ padding: sty.l.pageMargin, fontFamily: sty.font }}>
      <div style={{ marginBottom: sty.sGap, borderBottom: `2px solid ${sty.accent}`, paddingBottom: sty.iGap }}>
        <BasicsBlock resume={resume} sty={sty} />
      </div>
      <div style={{ display: "grid", gap: sty.sGap }}>
        {sections.map((s) => {
          const visibleItems = s.items.filter((i) => i.visible ?? true);
          return (
            <SectionShell key={s.id} section={s} title={<BandTitle title={s.title} sty={sty} />}>
              {s.type === "certificates" ? (
                <CertificatesBlock section={s} sty={sty} />
              ) : visibleItems.length === 0 ? (
                ctx.interactive ? (
                  <TimelinePlaceholderItem sty={sty} sectionType={s.type} sectionId={s.id} />
                ) : null
              ) : (
                <div>
                  {visibleItems.map((it) => (
                    <TimelineItem key={it.id} item={it} sty={sty} sectionType={s.type} sectionId={s.id} />
                  ))}
                </div>
              )}
            </SectionShell>
          );
        })}
      </div>
    </div>
  );
}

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
 * 自动一页纸与自然高度测量容器：
 * - 测量层 measureRef 不绑死 height: A4_HEIGHT_PX / k，因此删减内容后 k 会立即回弹到 1.0；
 * - 触底 k=0.6 仍超页时不再 overflow: hidden 裁掉底部，而是同步展开真实页数，与 PDF 多页导出一致；
 * - 双栏模板的彩底背景铺在外层全页高度上，多页时第 2 页侧栏仍自然连续不断截。
 */
function AutoOnePage({
  enabled,
  resume,
  minSheetHeight,
  children,
  onMeasure,
}: {
  enabled: boolean;
  resume: Resume;
  minSheetHeight?: number;
  children: React.ReactNode;
  onMeasure?: (contentHeight: number, scaleK: number) => void;
}) {
  const measureRef = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(1);

  useLayoutEffect(() => {
    const measure = () => {
      const el = measureRef.current;
      if (!el) return;
      const h = el.scrollHeight;
      if (enabled) {
        const next = h > A4_HEIGHT_PX ? Math.max(0.6, A4_HEIGHT_PX / h) : 1;
        setK((prev) => (Math.abs(prev - next) > 0.008 ? next : prev));
        onMeasure?.(h, next);
      } else {
        setK((prev) => (prev === 1 ? prev : 1));
        onMeasure?.(h, 1);
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (measureRef.current) ro.observe(measureRef.current);
    return () => ro.disconnect();
  }, [enabled, children, onMeasure]);

  const tid = resume.meta.templateId;
  const sidebarSide: "left" | "right" | null =
    tid === "modern" || tid === "sidebar-left"
      ? "left"
      : tid === "sidebar-right"
        ? "right"
        : null;
  const sidebarBg = sidebarSide ? (
    <div
      aria-hidden
      style={{
        position: "absolute",
        top: 0,
        bottom: 0,
        [sidebarSide]: 0,
        width: `${resume.meta.layout.sidebarWidthPct}%`,
        backgroundColor: resume.meta.theme.accentColor,
        pointerEvents: "none",
      }}
    />
  ) : null;

  const effectiveSheetH = Math.max(A4_HEIGHT_PX, minSheetHeight ?? A4_HEIGHT_PX);

  if (!enabled) {
    return (
      <div className="relative" style={{ width: A4_WIDTH_PX, minHeight: effectiveSheetH }}>
        {sidebarBg}
        <div ref={measureRef} className="relative z-10">
          {children}
        </div>
      </div>
    );
  }

  return (
    <div className="relative" style={{ width: A4_WIDTH_PX, minHeight: effectiveSheetH }}>
      <div
        className="relative"
        style={{
          transform: `scale(${k})`,
          transformOrigin: "top left",
          width: A4_WIDTH_PX / k,
          minHeight: effectiveSheetH / k,
        }}
      >
        {sidebarBg}
        <div ref={measureRef} className="relative z-10">
          {children}
        </div>
      </div>
    </div>
  );
}

export function ResumePreview({
  resume,
  interactive = false,
  disableLinks = false,
  useSystemFonts = false,
  activeSectionId,
  activeItemId,
  activeBasicField,
  expandBasicsPlaceholders = false,
  onLocate,
  onMeasure,
  minSheetHeight,
}: {
  resume: Resume;
  interactive?: boolean;
  disableLinks?: boolean;
  useSystemFonts?: boolean;
  activeSectionId?: string;
  activeItemId?: string;
  activeBasicField?: string;
  expandBasicsPlaceholders?: boolean;
  onLocate?: (sectionId?: string, itemId?: string, basicField?: string) => void;
  onMeasure?: (contentHeight: number, scaleK: number) => void;
  minSheetHeight?: number;
}) {
  const sty = useSty(resume, useSystemFonts);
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
    <PreviewCtx.Provider
      value={{
        interactive,
        disableLinks,
        activeSectionId,
        activeItemId,
        activeBasicField,
        expandBasicsPlaceholders,
        onLocate,
        sheetMinHeight: minSheetHeight,
      }}
    >
      <AutoOnePage
        enabled={resume.meta.layout.autoOnePage}
        resume={resume}
        minSheetHeight={minSheetHeight}
        onMeasure={onMeasure}
      >
        {body}
      </AutoOnePage>
    </PreviewCtx.Provider>
  );
}
