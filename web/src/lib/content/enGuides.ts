export interface EnGuideSection {
  heading: string;
  body: string;
  bullets?: string[];
}

export interface EnGuide {
  slug: string;
  title: string;
  description: string;
  readingMinutes: number;
  category: "ATS & Formatting" | "Writing & Metrics" | "Career Situations" | "Tool Selection";
  tldr: string;
  keywords: string[];
  sections: EnGuideSection[];
  faqs: Array<{ q: string; a: string }>;
  ctaHref: string;
  ctaLabel: string;
}

export const EN_GUIDES_UPDATED = "2026-12-14";

export const EN_GUIDES: readonly EnGuide[] = [
  {
    slug: "ats-resume-formatting-guide",
    title: "ATS Resume Formatting Guide: How Parsers Actually Read Your PDF",
    description:
      "Practical ATS formatting rules verified against real PDF text-layer extraction: layout structure, fonts, section headings, and dates.",
    readingMinutes: 5,
    category: "ATS & Formatting",
    tldr: "Use a single-column layout, standard system fonts, conventional headings (Experience, Education, Skills), and selectable vector text — then verify your exported PDF text stream locally before applying.",
    keywords: ["ATS resume formatting", "ATS friendly resume", "PDF text layer", "resume parser rules"],
    sections: [
      {
        heading: "1. Why multi-column layouts break automated parsers",
        body: "Applicant Tracking Systems extract PDF text tokens by coordinate rows. When a resume puts skills or contact info in a left sidebar beside work history, older parsers merge both columns onto the same horizontal line, scrambling job titles and dates.",
        bullets: [
          "Single-column layouts read strictly top-to-bottom across Workday, Greenhouse, Lever, Taleo, and iCIMS.",
          "Avoid nested tables, text boxes, skill progress bars, and custom icon fonts.",
        ],
      },
      {
        heading: "2. Verify your PDF is not an image scan",
        body: "Design tools and screenshot-based web builders frequently rasterize pages or outline fonts into vector shapes. If you cannot highlight and copy clean text in your PDF viewer, ATS keyword search sees a blank document.",
        bullets: [
          "Stick to standard embedded fonts such as Helvetica, Calibri, Arial, Georgia, or Times New Roman.",
          "Test every final export in a local PDF text-layer checker to confirm zero garbled characters.",
        ],
      },
      {
        heading: "3. Standard headings and consistent dates",
        body: "Creative headings like 'My Journey' or 'Toolbox' reduce parser field-mapping accuracy. Use plain section titles and consistent month/year formats (e.g., May 2022 – Present).",
      },
    ],
    faqs: [
      {
        q: "Does ATS reject PDF resumes automatically?",
        a: "Modern ATS platforms parse selectable-text PDFs reliably. Rejections happen when PDFs are image-only scans, use broken font encodings, or interleave multi-column text.",
      },
    ],
    ctaHref: "/tools/ats-pdf-checker",
    ctaLabel: "Inspect Your PDF Text Layer Free",
  },
  {
    slug: "pdf-vs-word-resume",
    title: "PDF vs Word (.docx) Resume: Which Format Should You Submit in 2026?",
    description:
      "Clear decision rules for submitting PDF versus editable Word (.docx) resumes across direct company portals, staffing agencies, and email applications.",
    readingMinutes: 4,
    category: "ATS & Formatting",
    tldr: "Submit a selectable-text PDF by default to preserve layout fidelity; submit a clean Word (.docx) file whenever the job portal specifies DOCX or an external agency recruiter needs to format your resume for clients.",
    keywords: ["PDF vs Word resume", "docx resume", "best file format for resume", "ATS file format"],
    sections: [
      {
        heading: "When PDF is the safer default",
        body: "Direct company portals (Greenhouse, Lever, Ashby, Workday) and email applications to hiring managers render PDFs identically across macOS, Windows, and mobile screens without shifting line breaks onto a second page.",
      },
      {
        heading: "When Word (.docx) is required",
        body: "External recruiting agencies, government portals, and legacy enterprise systems often ask for .docx so recruiters can add cover sheets or parse XML directly.",
        bullets: [
          "Always export clean native OOXML (.docx) rather than converting a heavily styled PDF back to Word.",
          "Keep both a PDF and a matching DOCX generated from the exact same source data.",
        ],
      },
    ],
    faqs: [
      {
        q: "Can I export both PDF and Word (.docx) for free without watermarks?",
        a: "Yes. Easy Resume builds both selectable-text PDF and native .docx directly in your browser with zero account or paywall.",
      },
    ],
    ctaHref: "/tools/resume-builder",
    ctaLabel: "Export Free PDF & Word (.docx)",
  },
  {
    slug: "quantify-resume-achievements",
    title: "How to Quantify Resume Bullet Points (Even Without Revenue Data)",
    description:
      "Six repeatable ways to turn vague responsibilities into measurable resume impact using scale, speed, frequency, reliability, and time saved.",
    readingMinutes: 5,
    category: "Writing & Metrics",
    tldr: "You do not need company revenue figures to quantify impact. Measure scope (users/requests/team size), speed (latency/turnaround cut), reliability (defects/incidents reduced), or hours saved per week.",
    keywords: ["quantify resume achievements", "resume metrics examples", "strong resume bullets"],
    sections: [
      {
        heading: "Six metrics available in almost any role",
        body: "Even internal platform, support, or campus roles produce concrete operational numbers:",
        bullets: [
          "Time saved: 'Automated weekly Excel pulls via dbt, saving 14 analyst hours/week.'",
          "Speed & latency: 'Cut p95 API latency from 420ms to 120ms.'",
          "Volume & scale: 'Processed 40,000 daily webhook events across 120 SMB accounts.'",
          "Quality & reliability: 'Reduced post-release bugs by 58% through automated Playwright checks.'",
          "Adoption: 'Built a 30-component UI kit adopted by 5 product squads.'",
          "Cost avoidance: 'Right-sized AWS ECS tasks, saving $11K/month in cloud spend.'",
        ],
      },
      {
        heading: "The Action + Mechanism + Outcome formula",
        body: "Open with a strong past-tense verb, name the exact tool or method you used, and close with the measurable before-and-after change.",
      },
    ],
    faqs: [
      {
        q: "What if I only remember approximate numbers?",
        a: "Use honest conservative ranges or rounded figures you can confidently explain in an interview (e.g., '~15 hours/week' or '200+ customer interviews'). Never fabricate metrics.",
      },
    ],
    ctaHref: "/tools/resume-score",
    ctaLabel: "Score Your Resume Bullets Locally",
  },
  {
    slug: "resume-keywords-job-description",
    title: "How to Match Resume Keywords to a Job Description Without Stuffing",
    description:
      "A step-by-step workflow to extract required skills from a job posting and weave genuine matches naturally into experience bullets.",
    readingMinutes: 4,
    category: "ATS & Formatting",
    tldr: "Mirror the job description's exact skill nouns (e.g., PostgreSQL, Kubernetes, A/B Testing) inside your Skills section and at least one experience bullet showing real usage — never hide white text or stuff unverified keywords.",
    keywords: ["resume keywords", "job description keyword match", "tailor resume to JD", "ATS keywords"],
    sections: [
      {
        heading: "Separate must-have hard skills from soft-skill filler",
        body: "Recruiters search ATS databases for concrete tools, programming languages, compliance standards, and domain methods — rarely for adjectives like 'passionate' or 'hardworking.'",
      },
      {
        heading: "Where to place matched keywords",
        body: "Pair every high-priority skill in your Skills line with an experience bullet proving context (what you built, analyzed, or shipped with it). Keep separate tailored resume versions for distinct role tracks.",
      },
    ],
    faqs: [
      {
        q: "Does hidden white-text keyword stuffing work?",
        a: "No. Modern ATS parsers display extracted plain text in black on white, immediately exposing keyword stuffing to recruiters.",
      },
    ],
    ctaHref: "/tools/jd-keyword-match",
    ctaLabel: "Run Free JD Keyword Matcher",
  },
  {
    slug: "one-page-resume-rules",
    title: "One-Page vs Two-Page Resume: What to Cut First",
    description:
      "How recruiters evaluate resume length by seniority and the exact deletion order to fit onto one clean page without shrinking fonts below 10pt.",
    readingMinutes: 4,
    category: "Writing & Metrics",
    tldr: "Keep resumes to 1 page if you have under 7 years of relevant experience. Trim old irrelevant roles, objective paragraphs, and repetitive bullets before ever touching margins or shrinking body text below 10pt.",
    keywords: ["one page resume", "resume length rules", "how to fit resume on one page"],
    sections: [
      {
        heading: "Recommended cut order",
        body: "When your draft spills 4–10 lines onto page two, cut in this order to preserve signal:",
        bullets: [
          "1. Remove generic soft-skill lists and clichés ('team player', 'fast learner').",
          "2. Tighten orphan words (bullets spilling 1–2 words onto a third line).",
          "3. Trim older roles (>5 years ago) down to 2 high-impact bullets.",
          "4. Condense redundant summary sentences already proven in Experience.",
        ],
      },
    ],
    faqs: [
      {
        q: "Is a 2-page resume acceptable for Senior or Staff roles?",
        a: "Yes — if you have 8+ years of directly relevant work and page two is at least 60% full of concrete deliverables.",
      },
    ],
    ctaHref: "/tools/resume-builder",
    ctaLabel: "Format a Clean 1-Page Resume",
  },
  {
    slug: "entry-level-resume-no-experience",
    title: "How to Write an Entry-Level Resume With No Internship Experience",
    description:
      "Practical structure for students and recent graduates to showcase capstone projects, open-source work, research, and campus leadership.",
    readingMinutes: 5,
    category: "Career Situations",
    tldr: "Place Education at the top, elevate 2–3 substantial deployed projects into full experience-style entries with architecture and metrics, and quantify part-time or leadership outcomes.",
    keywords: ["entry level resume no experience", "student resume template", "new grad resume guide"],
    sections: [
      {
        heading: "Treat strong projects like real jobs",
        body: "Recruiters evaluating entry-level candidates care about what you can build independently. Document project problem scope, tech stack, user/test benchmarks, and a working GitHub or live link.",
      },
      {
        heading: "Avoid padding with empty filler",
        body: "Skip high-school achievements after sophomore year, omit 'References available upon request,' and keep the entire document strictly to 1 crisp page.",
      },
    ],
    faqs: [
      {
        q: "Should I list my GPA as a new graduate?",
        a: "Include GPA if it is 3.5/4.0 or higher (or top 20% locally); omit it cleanly otherwise and emphasize project depth.",
      },
    ],
    ctaHref: "/examples/new-grad-cs",
    ctaLabel: "View CS New Grad Example",
  },
  {
    slug: "resume-action-verbs-list",
    title: "Strong Resume Action Verbs: Replacing 'Responsible For' and 'Worked On'",
    description:
      "High-signal action verbs grouped by engineering, data, product, and leadership ownership so every bullet starts with direct execution.",
    readingMinutes: 4,
    category: "Writing & Metrics",
    tldr: "Replace passive phrases ('responsible for', 'helped with', 'duties included') with concrete execution verbs like Architected, Automated, Shipped, Reduced, Launched, or Negotiated.",
    keywords: ["resume action verbs", "replace responsible for resume", "strong resume verbs"],
    sections: [
      {
        heading: "High-signal verbs by contribution type",
        body: "Match the verb strictly to what you personally owned:",
        bullets: [
          "Building & shipping: Architected, Built, Engineered, Implemented, Launched, Shipped",
          "Optimization & efficiency: Automated, Cut, Consolidated, Optimized, Reduced, Streamlined",
          "Growth & analysis: Evaluated, Forecasted, Grew, Increased, Modeled, Scaled",
          "Leadership & coordination: Directed, Led, Mentored, Negotiated, Owned, Spearheaded",
        ],
      },
    ],
    faqs: [
      {
        q: "Should current roles use present tense or past tense?",
        a: "Use present tense for ongoing responsibilities in your current role and past tense for completed launches and all prior roles.",
      },
    ],
    ctaHref: "/tools/resume-score",
    ctaLabel: "Detect Weak Verbs Automatically",
  },
  {
    slug: "career-gap-resume-guide",
    title: "How to Explain an Employment Gap or Layoff on Your Resume",
    description:
      "Direct, matter-of-fact ways to handle layoffs, sabbaticals, caregiving, or upskilling gaps without triggering ATS timeline warnings.",
    readingMinutes: 4,
    category: "Career Situations",
    tldr: "Never falsify dates. Keep short gaps (<4 months) unremarked; for longer gaps, add a single concise neutral line noting upskilling, freelance consulting, open-source work, or planned career break.",
    keywords: ["employment gap resume", "layoff resume guide", "career break resume"],
    sections: [
      {
        heading: "Keep explanations brief and forward-looking",
        body: "Layoffs and caregiving breaks are common across global tech and business markets. State the period neutrally in 1 line, highlight any concrete projects, certifications, or contract deliverables completed during that window, and keep 90% of the page focused on your strongest work impact.",
      },
    ],
    faqs: [
      {
        q: "Should I switch to a year-only date format to hide a 6-month gap?",
        a: "Recruiters and background checks ask for month/year dates anyway; transparent month/year dates with a concise 1-line note build stronger trust.",
      },
    ],
    ctaHref: "/tools/resume-builder",
    ctaLabel: "Update Your Resume Free",
  },
  {
    slug: "career-change-resume-guide",
    title: "Career Change Resume Guide: Translating Transferable Skills",
    description:
      "How to reframe prior domain experience, highlight bridge projects, and align terminology when switching industries or roles.",
    readingMinutes: 5,
    category: "Career Situations",
    tldr: "Lead with a targeted headline and 2-line summary framing your target role, place relevant bridge projects above unrelated work, and translate past achievements into the target function's metrics.",
    keywords: ["career change resume", "transferable skills resume", "switching careers resume"],
    sections: [
      {
        heading: "Translate terminology into the target domain",
        body: "If moving from operations to data analytics, emphasize SQL reporting, KPI automation, and stakeholder dashboards from your operations role rather than daily administrative duties.",
      },
      {
        heading: "Add 1–2 concrete bridge projects",
        body: "A deployed portfolio project, open-source contribution, or pro-bono case study proves hands-on readiness far better than a generic career-objective paragraph.",
      },
    ],
    faqs: [
      {
        q: "Should career changers use a functional (skills-only) resume?",
        a: "No. ATS parsers and recruiters strongly prefer a reverse-chronological or hybrid layout with a dedicated Relevant Projects section above Work Experience.",
      },
    ],
    ctaHref: "/tools/jd-keyword-match",
    ctaLabel: "Check Target Role Skill Match",
  },
  {
    slug: "free-resume-builders-without-paywall",
    title: "Why Most 'Free' Resume Builders Charge at Download — and How to Avoid Paywalls",
    description:
      "How subscription-trap resume builders monetize your finished draft at export time and what to verify before typing your personal details.",
    readingMinutes: 4,
    category: "Tool Selection",
    tldr: "Before spending an hour entering your career history, verify three things upfront: zero account required, instant watermark-free PDF & DOCX export at $0, and local-first storage (or open-source code) so your data is never held hostage.",
    keywords: ["free resume builder without paywall", "free resume builder no sign up", "zety paywall alternative"],
    sections: [
      {
        heading: "The common download-paywall pattern",
        body: "Many top-ranking resume sites advertise 'Free Resume Builder' because editing is free, then block PDF or Word downloads behind a $2–$3 trial that auto-renews at $20–$30/month.",
      },
      {
        heading: "A 15-second checklist before choosing a tool",
        body: "Check these four criteria before writing your resume:",
        bullets: [
          "Can you export a sample PDF and Word (.docx) right now without entering a credit card or email?",
          "Is the exported PDF selectable text (not a watermarked screenshot)?",
          "Can you export your raw JSON data to switch tools anytime?",
          "Is the source code open or does the tool keep your resume locally in your browser?",
        ],
      },
    ],
    faqs: [
      {
        q: "Why is Easy Resume completely free without watermarks?",
        a: "Core editing, ATS checking, local scoring, photo resizing, and PDF/DOCX exports run 100% client-side in your browser, so hosting costs stay near zero and the project is MIT open source.",
      },
    ],
    ctaHref: "/compare/free-resume-builders",
    ctaLabel: "See Full Resume Builder Comparison",
  },
];

export function findEnGuide(slug: string): EnGuide | undefined {
  return EN_GUIDES.find((g) => g.slug === slug);
}
