# Easy Resume · Global English Zero-Cost Distribution Kit (`en.esaylab.com`)

All links below point to the Cloudflare-accelerated Global English edition (`https://en.esaylab.com`) with zero China scripts and MIT open-source attribution (`https://github.com/Edifier-Ai/EasyResume`).

---

## 1. Hacker News — Show HN

- **Title**: `Show HN: Easy Resume – Local-first, open-source resume builder & ATS checker (PDF/DOCX, no sign-up)`
- **URL**: `https://en.esaylab.com/?utm_source=hn`
- **First Comment**:
  > I built Easy Resume (MIT licensed: https://github.com/Edifier-Ai/EasyResume) because almost every top-ranking resume builder lets you edit for 45 minutes and then locks PDF or Word (.docx) downloads behind an auto-renewing trial — while also storing your phone number, email, and work history in a cloud database.
  >
  > Everything on https://en.esaylab.com/?utm_source=hn runs locally inside your browser:
  > - Free ATS Resume Builder: single-column templates, live 7-dimension scoring, instant selectable-text PDF (@react-pdf/renderer with standard PDF vector fonts — 0 KB font download) and native Word (.docx) export with zero watermarks.
  > - Local ATS PDF Text-Layer Checker: uses pdfjs-dist locally to show the exact text stream an ATS extracts (catches image scans, garbled font glyphs, and multi-column interleaving).
  > - Local Resume Score Checker & JD Keyword Matcher: deterministic client-side rules + redacted PNG score card export.
  > - Local Canvas Headshot/Passport Photo Resizer: US 2x2 in, EU/UK 35x45mm, LinkedIn 1:1 crop & flood-fill background color replacement with zero photo upload.
  >
  > Tech stack: Next.js 16 (App Router + `proxy.ts` multi-host routing for EN + ZH editions), React 19, `@react-pdf/renderer`, `docx`, `pdfjs-dist`, Tailwind v4. Feedback and bug reports welcome.

---

## 2. Product Hunt Launch Copy

- **Name**: `Easy Resume`
- **Tagline (<=60 chars)**: `Free local-first resume builder & ATS toolkit — no paywall`
- **Website**: `https://en.esaylab.com/?utm_source=producthunt`
- **Topics**: `Productivity`, `Open Source`, `Artificial Intelligence`, `Developer Tools`, `Careers`
- **Maker Comment**:
  > No account wall, no watermarks, no cloud resume database. Build ATS-clean resumes and export selectable-text PDF & Word (.docx) locally in your browser, check any PDF's real ATS text layer, match job descriptions, and crop passport/headshot backgrounds without uploading your photo. MIT open source on GitHub: https://github.com/Edifier-Ai/EasyResume

---

## 3. Reddit (`r/resumes`, `r/SideProject`, `r/selfhosted`, `r/webdev`)

- **`r/SideProject` / `r/webdev` Title**: `I built an open-source, 100% browser-local resume builder & ATS PDF checker (no sign-up, watermark-free PDF & Word .docx)`
- **`r/resumes` Utility Angle (value-first, zero spam)**:
  > Share the free local ATS PDF Text-Layer Checker (`https://en.esaylab.com/tools/ats-pdf-checker?utm_source=reddit`) so job seekers can verify whether their Canva/Figma/Word PDF has garbled text or multi-column interleaving without uploading private info to any server.

---

## 4. DEV.to / Hashnode Ready CLI Article (`docs/ops/posts/launch-en.md`)

Run one-command CLI publishing once `DEVTO_API_KEY` or `HASHNODE_TOKEN` is exported:

```bash
DEVTO_API_KEY=your_key node web/scripts/publish-cli.mjs \
  --file docs/ops/posts/launch-en.md \
  --targets devto
```

---

## 5. High-DR Free Global Directories & Awesome Lists

1. **AlternativeTo** (`alternativeto.net`): Submit Easy Resume as a free, open-source alternative to `Zety`, `Resume.io`, `Kickresume`, and `Novoresume`.
2. **GitHub Awesome Lists (PRs)**:
   - `awesome-selfhosted` (if Docker/self-host instructions are added)
   - `awesome-resume` / `awesome-nextjs` / `awesome-local-first`
3. **SaaSHub** (`saashub.com`): Free listing under Resume Builders & ATS Checkers.
4. **OpenAlternative** (`openalternative.co`): Free submission for MIT open-source alternatives to proprietary SaaS.
