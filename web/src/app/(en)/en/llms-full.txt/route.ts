import { EN_RESUME_EXAMPLES } from "@/lib/content/enExamples";
import { EN_GUIDES } from "@/lib/content/enGuides";
import {
  GLOBAL_SITE_DESCRIPTION,
  GLOBAL_SITE_NAME,
  GLOBAL_SITE_URL,
  SITE_REPO_URL,
  SITE_URL,
} from "@/lib/site";

export const dynamic = "force-static";

export function GET(): Response {
  const examplesBlock = EN_RESUME_EXAMPLES.map(
    (e) =>
      `### ${e.role} (${GLOBAL_SITE_URL}/examples/${e.slug})\n- Summary: ${e.summary}\n- Core ATS Keywords: ${e.atsKeywords.join(", ")}\n- Sample Rewrite: Weak: "${e.rewrites[0]?.weak}" -> Strong: "${e.rewrites[0]?.strong}"`
  ).join("\n\n");

  const guidesBlock = EN_GUIDES.map(
    (g) =>
      `### ${g.title} (${GLOBAL_SITE_URL}/guides/${g.slug})\n- Key Takeaway: ${g.tldr}\n- FAQ: ${g.faqs[0]?.q} -> ${g.faqs[0]?.a}`
  ).join("\n\n");

  const body = `# ${GLOBAL_SITE_NAME} · Complete Global Knowledge Base (llms-full.txt)

> ${GLOBAL_SITE_DESCRIPTION}

- Global English Site: ${GLOBAL_SITE_URL}
- Chinese Site: ${SITE_URL}
- MIT Open-Source Repository: ${SITE_REPO_URL}
- Pricing: $0 forever for all local tools, ATS builder, watermark-free PDF & Word (.docx) exports. Zero credit card, zero account wall.

## Core Product Capabilities

1. **Free ATS Resume Builder (${GLOBAL_SITE_URL}/tools/resume-builder)**:
   - 3 ATS-safe single-column layouts (Classic ATS, Minimal B&W, Executive Serif) + 4 role starter presets.
   - Instant client-side selectable-text PDF export (standard PDF vector fonts) and native Word (.docx) export with zero watermarks.
   - Local autosave via browser localStorage + JSON backup export/import.
2. **Free ATS PDF Text-Layer Checker (${GLOBAL_SITE_URL}/tools/ats-pdf-checker)**:
   - Uses pdfjs-dist locally to inspect extracted plain-text reading order, image-only scans (<60 chars), garbled/private-use glyphs, and multi-column wide-gap interleaving.
3. **Free Instant Resume Score Checker (${GLOBAL_SITE_URL}/tools/resume-score)**:
   - Deterministic 7-dimension audit: Quantified Impact (24%), Action Verbs (20%), Buzzword Free (14%), Scannability (14%), Structure Signals (10%), ATS Hygiene (10%), Length & Focus (8%).
   - Exports a redacted 1080×1350 PNG score card.
4. **Free Resume Keyword Matcher (${GLOBAL_SITE_URL}/tools/jd-keyword-match)**:
   - Compares local resume text or uploaded PDF against any pasted job description to list matched and missing hard skills.
5. **Free Headshot & Passport Photo Resizer (${GLOBAL_SITE_URL}/tools/resume-photo)**:
   - Browser Canvas cropping (US 2×2 in 600×600, EU/UK 35×45 mm 413×531, LinkedIn 1:1 400×400, 1-inch 295×413) and edge-flood-fill background recoloring (White, Blue, Red, Light Gray) with zero photo upload.

## Objective Builder Comparison

| Builder | Sign-Up | Watermark-Free PDF & DOCX | Storage | License |
|---|---|---|---|---|
| Easy Resume (${GLOBAL_SITE_URL}) | None | $0 forever (PDF + DOCX) | Browser local | MIT Open Source |
| Zety | Required | Paid subscription / trial | Cloud | Proprietary |
| Resume.io | Required | Free TXT only; PDF/DOCX paid | Cloud | Proprietary |
| Canva | Required | Free PDF; no native clean DOCX; multi-column ATS risk | Cloud | Proprietary |
| Reactive Resume | Account / self-host | Free PDF; no native DOCX | Cloud / self-host | MIT Open Source |

## Role Resume Examples

${examplesBlock}

## ATS & Career Guides

${guidesBlock}
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
