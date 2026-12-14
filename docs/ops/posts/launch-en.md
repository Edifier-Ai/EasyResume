---
title: "Why I Built a 100% Browser-Local, Open-Source Resume Builder & ATS PDF Checker (Zero Paywalls)"
description: "How we implemented watermark-free selectable-text PDF and Word (.docx) export, local PDF text-layer ATS parsing, and Canvas headshot background removal in Next.js 16."
canonical_url: "https://en.esaylab.com/guides/free-resume-builders-without-paywall"
tags: nextjs, typescript, opensource, webdev
---

Almost every top-ranking online resume builder follows the same pattern: edit for 45 minutes for free, click Download, and hit an auto-renewing credit-card wall — while your phone number, email, and entire career history sit in a third-party database.

I built and MIT open-sourced **Easy Resume** so job seekers can build ATS-safe resumes and inspect PDFs directly in the browser with zero sign-up and zero watermarks:

- **Global English Site**: https://en.esaylab.com/?utm_source=devto
- **Chinese Edition**: https://resume.esaylab.com/?utm_source=devto
- **GitHub Repository (MIT)**: https://github.com/Edifier-Ai/EasyResume

## 1. Zero-Upload PDF & Word (.docx) Export in the Browser

Screenshot-based PDF generators (`html2canvas`) flatten resumes into images that Applicant Tracking Systems (ATS) cannot parse.

Instead, Easy Resume generates both formats client-side:
- **Selectable-Text PDF**: Rendered via `@react-pdf/renderer` using built-in PDF standard fonts on the global site (0 KB font download) and embedded Noto Sans/Serif CJK fonts on the Chinese edition.
- **Native Word (`.docx`)**: Generated via `docx` OOXML directly in the browser for staffing agencies, recruiters, and portals requiring editable Word files.

Try the free builder directly: https://en.esaylab.com/tools/resume-builder?utm_source=devto

## 2. Local ATS PDF Text-Layer Inspector

Many job seekers never see how an ATS actually reads their Canva or multi-column PDF. Using `pdfjs-dist`, our standalone checker (`https://en.esaylab.com/tools/ats-pdf-checker?utm_source=devto`) reads coordinate-ordered text tokens locally to flag:

1. Image-only scans with empty text layers;
2. Garbled / private-use Unicode characters from custom icon fonts;
3. Wide mid-line gaps caused by multi-column text interleaving.

## 3. Instant 7-Dimension Scorer, JD Keyword Matcher & Canvas Headshot Tool

We split three additional utilities into standalone no-login pages:
- **7-Dimension Resume Scorer** (https://en.esaylab.com/tools/resume-score?utm_source=devto): Detects passive duty phrases, clichés, and missing metrics locally, with 1-click redacted PNG score card export.
- **JD Keyword Matcher** (https://en.esaylab.com/tools/jd-keyword-match?utm_source=devto): Compares your resume or local PDF against any job posting to surface missing hard skills.
- **Local Canvas Passport/Headshot Resizer** (https://en.esaylab.com/tools/resume-photo?utm_source=devto): Crops US 2×2 in, EU/UK 35×45 mm, and LinkedIn 1:1 portraits and replaces solid backgrounds via BFS flood-fill + edge feathering with zero server upload.

## Run Locally

```bash
git clone https://github.com/Edifier-Ai/EasyResume.git
cd EasyResume/web
pnpm install
pnpm dev
```

Feedback, bug reports, and pull requests are welcome on GitHub: https://github.com/Edifier-Ai/EasyResume
