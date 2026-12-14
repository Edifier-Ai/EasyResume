/**
 * Deterministic 7-dimension English resume scoring & JD keyword matcher.
 * Runs 100% locally in the browser with zero network requests or server uploads.
 */

export interface EnScoreDimension {
  key:
    | "action_verbs"
    | "quantified_impact"
    | "cliche_free"
    | "scannability"
    | "structure"
    | "ats_hygiene"
    | "length_focus";
  label: string;
  score: number;
  weight: number;
}

export interface EnScoreIssue {
  id: string;
  severity: "high" | "medium" | "low";
  dimension: EnScoreDimension["label"];
  pointsLost: number;
  message: string;
  suggestion: string;
}

export interface EnResumeScoreReport {
  totalScore: number;
  wordCount: number;
  bulletCount: number;
  quantifiedLineCount: number;
  dimensions: EnScoreDimension[];
  issues: EnScoreIssue[];
  strengths: string[];
}

const STRONG_VERBS = new Set([
  "accelerated",
  "architected",
  "automated",
  "built",
  "consolidated",
  "cut",
  "decreased",
  "delivered",
  "designed",
  "developed",
  "drove",
  "engineered",
  "established",
  "expanded",
  "generated",
  "grew",
  "implemented",
  "improved",
  "increased",
  "launched",
  "led",
  "migrated",
  "modernized",
  "negotiated",
  "optimized",
  "orchestrated",
  "owned",
  "pioneered",
  "produced",
  "reduced",
  "re-architected",
  "refactored",
  "resolved",
  "scaled",
  "shipped",
  "simplified",
  "spearheaded",
  "streamlined",
  "transformed",
]);

const WEAK_PHRASES: ReadonlyArray<{ pattern: RegExp; label: string }> = [
  { pattern: /\bresponsible for\b/gi, label: "responsible for" },
  { pattern: /\bduties included\b/gi, label: "duties included" },
  { pattern: /\bhelped with\b/gi, label: "helped with" },
  { pattern: /\bworked on\b/gi, label: "worked on" },
  { pattern: /\bassisted (?:with|in)\b/gi, label: "assisted with/in" },
  { pattern: /\btasked with\b/gi, label: "tasked with" },
  { pattern: /\bparticipated in\b/gi, label: "participated in" },
];

const CLICHE_PHRASES: ReadonlyArray<{ pattern: RegExp; label: string }> = [
  { pattern: /\bteam player\b/gi, label: "team player" },
  { pattern: /\bhard[- ]?working\b/gi, label: "hardworking" },
  { pattern: /\bdetail[- ]?oriented\b/gi, label: "detail-oriented" },
  { pattern: /\bself[- ]?starter\b/gi, label: "self-starter" },
  { pattern: /\bgo[- ]?getter\b/gi, label: "go-getter" },
  { pattern: /\bsynerg(?:y|ies|ize)\b/gi, label: "synergy" },
  { pattern: /\bpassionate about\b/gi, label: "passionate about" },
  { pattern: /\bresults[- ]?driven\b/gi, label: "results-driven" },
  { pattern: /\bthink outside the box\b/gi, label: "think outside the box" },
  { pattern: /\bfast learner\b/gi, label: "fast learner" },
  { pattern: /\bproven track record\b/gi, label: "proven track record" },
  { pattern: /\bexcellent communication skills\b/gi, label: "excellent communication skills" },
];

const METRIC_RE =
  /(?:\$\s?\d[\d,.]*\s?[kmb]?|\b\d+(?:\.\d+)?%|\b\d+(?:\.\d+)?x\b|\b\d{1,3}(?:,\d{3})+\b|\b\d+(?:\.\d+)?\s?(?:ms|sec|seconds|mins|minutes|hours|days|weeks|months|users|customers|clients|engineers|developers|requests|rps|qps|k|m|b)\b)/i;

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function evaluateEnglishResume(rawText: string): EnResumeScoreReport {
  const text = rawText.trim();
  const words = text.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const contentLines = lines.filter((line) => line.split(/\s+/).length >= 5);
  const bulletCount = contentLines.length;

  // 1. Action Verbs & Ownership (weight 20)
  let weakHitCount = 0;
  const weakFound: string[] = [];
  for (const item of WEAK_PHRASES) {
    const matches = text.match(item.pattern);
    if (matches && matches.length > 0) {
      weakHitCount += matches.length;
      weakFound.push(item.label);
    }
  }
  let strongStarterCount = 0;
  for (const line of contentLines) {
    const cleaned = line.replace(/^[\-\*•▪◦\d.)\s]+/, "").toLowerCase();
    const firstWord = cleaned.split(/[^a-z-]+/)[0] ?? "";
    if (STRONG_VERBS.has(firstWord)) strongStarterCount += 1;
  }
  const strongRatio = bulletCount > 0 ? strongStarterCount / bulletCount : 0;
  const actionScore = clamp(
    55 + strongRatio * 45 - weakHitCount * 14,
    15,
    100
  );

  // 2. Quantified Impact (weight 24)
  const quantifiedLineCount = contentLines.filter((line) => METRIC_RE.test(line)).length;
  const metricRatio = bulletCount > 0 ? quantifiedLineCount / bulletCount : 0;
  const impactScore =
    quantifiedLineCount === 0
      ? 20
      : clamp(35 + Math.min(1, metricRatio / 0.65) * 65, 25, 100);

  // 3. Cliché & Buzzword Free (weight 14)
  const clichesFound: string[] = [];
  for (const item of CLICHE_PHRASES) {
    if (item.pattern.test(text)) clichesFound.push(item.label);
  }
  const clicheScore = clamp(100 - clichesFound.length * 18, 20, 100);

  // 4. Scannability & Bullet Length (weight 14)
  const longLines = contentLines.filter((line) => line.split(/\s+/).length > 42).length;
  const scannabilityScore = clamp(
    bulletCount < 3 ? 55 : 100 - longLines * 16,
    30,
    100
  );

  // 5. Structure & Section Signals (weight 10)
  const hasEmail = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(text);
  const hasExp = /\b(experience|employment|work history|engineer|manager|analyst|developer|intern)\b/i.test(text);
  const hasSkills = /\b(skills|technologies|stack|tools|languages|frameworks)\b/i.test(text);
  const hasEdu = /\b(education|university|college|b\.?s\.?|m\.?s\.?|bachelor|master|degree)\b/i.test(text);
  const structureSignals = [hasEmail, hasExp, hasSkills, hasEdu].filter(Boolean).length;
  const structureScore = clamp(40 + structureSignals * 15, 40, 100);

  // 6. ATS Plain-Text Hygiene (weight 10)
  const garbledCount = (text.match(/[\uFFFD\uE000-\uF8FF]/g) ?? []).length;
  const wideGapLines = lines.filter((l) => /\S {4,}\S/.test(l)).length;
  const emojiCount = (text.match(/[\u{1F300}-\u{1FAFF}]/gu) ?? []).length;
  const atsScore = clamp(
    100 - garbledCount * 20 - (wideGapLines >= 3 ? 25 : wideGapLines * 6) - emojiCount * 10,
    25,
    100
  );

  // 7. Length & Focus (weight 8)
  let lengthScore = 100;
  if (wordCount < 60) lengthScore = 45;
  else if (wordCount < 120) lengthScore = 72;
  else if (wordCount > 1100) lengthScore = 62;
  else if (wordCount > 850) lengthScore = 82;

  const dimensions: EnScoreDimension[] = [
    { key: "quantified_impact", label: "Quantified Impact", score: impactScore, weight: 24 },
    { key: "action_verbs", label: "Action Verbs", score: actionScore, weight: 20 },
    { key: "cliche_free", label: "Buzzword Free", score: clicheScore, weight: 14 },
    { key: "scannability", label: "Scannability", score: scannabilityScore, weight: 14 },
    { key: "structure", label: "Structure Signals", score: structureScore, weight: 10 },
    { key: "ats_hygiene", label: "ATS Hygiene", score: atsScore, weight: 10 },
    { key: "length_focus", label: "Length & Focus", score: lengthScore, weight: 8 },
  ];

  const totalScore = clamp(
    dimensions.reduce((acc, d) => acc + (d.score * d.weight) / 100, 0),
    0,
    100
  );

  const issues: EnScoreIssue[] = [];

  if (quantifiedLineCount === 0) {
    issues.push({
      id: "no-metrics",
      severity: "high",
      dimension: "Quantified Impact",
      pointsLost: Math.round(((100 - impactScore) * 24) / 100),
      message: "No measurable outcomes (%, $, latency, users, or scale) detected.",
      suggestion:
        "Add concrete numbers to your top 3 bullets (e.g., latency cut from 420ms to 140ms, revenue lifted by $180K, or 12K weekly users).",
    });
  } else if (metricRatio < 0.45 && bulletCount >= 3) {
    issues.push({
      id: "low-metric-ratio",
      severity: "medium",
      dimension: "Quantified Impact",
      pointsLost: Math.round(((100 - impactScore) * 24) / 100),
      message: `Only ${quantifiedLineCount} of ${bulletCount} substantive lines include a concrete metric.`,
      suggestion:
        "Aim to quantify at least half of your experience bullets with scale, speed, cost, or conversion outcomes.",
    });
  }

  if (weakFound.length > 0) {
    issues.push({
      id: "weak-openers",
      severity: "high",
      dimension: "Action Verbs",
      pointsLost: Math.round(((100 - actionScore) * 20) / 100),
      message: `Passive phrases detected: ${weakFound.slice(0, 4).join(", ")}.`,
      suggestion:
        "Replace duty-based wording with direct ownership verbs such as Built, Shipped, Reduced, Automated, or Led.",
    });
  } else if (strongRatio < 0.4 && bulletCount >= 3) {
    issues.push({
      id: "few-strong-verbs",
      severity: "medium",
      dimension: "Action Verbs",
      pointsLost: Math.round(((100 - actionScore) * 20) / 100),
      message: `Only ${strongStarterCount} of ${bulletCount} lines open with a strong action verb.`,
      suggestion: "Start each experience bullet with a past-tense impact verb describing what you directly delivered.",
    });
  }

  if (clichesFound.length > 0) {
    issues.push({
      id: "cliches",
      severity: "medium",
      dimension: "Buzzword Free",
      pointsLost: Math.round(((100 - clicheScore) * 14) / 100),
      message: `Generic resume clichés found: ${clichesFound.slice(0, 5).join(", ")}.`,
      suggestion:
        "Delete unverifiable personality claims and demonstrate the trait through a shipped deliverable or project metric.",
    });
  }

  if (longLines > 0) {
    issues.push({
      id: "dense-bullets",
      severity: "medium",
      dimension: "Scannability",
      pointsLost: Math.round(((100 - scannabilityScore) * 14) / 100),
      message: `${longLines} line(s) exceed 42 words, forming dense walls of text.`,
      suggestion: "Split dense paragraphs into 1–2 line bullets (14–28 words each) so recruiters can scan them in 6 seconds.",
    });
  }

  if (garbledCount > 0 || wideGapLines >= 3 || emojiCount > 0) {
    issues.push({
      id: "ats-hygiene",
      severity: "high",
      dimension: "ATS Hygiene",
      pointsLost: Math.round(((100 - atsScore) * 10) / 100),
      message:
        garbledCount > 0
          ? `Detected ${garbledCount} garbled/private-use characters that break ATS parsing.`
          : wideGapLines >= 3
            ? `Detected ${wideGapLines} wide-gap lines typical of multi-column PDF interleaving.`
            : `Detected ${emojiCount} emoji/icon symbols that some legacy ATS parsers drop.`,
      suggestion: "Use a clean single-column layout with standard fonts (Helvetica, Calibri, Georgia) and plain text bullets.",
    });
  }

  if (wordCount < 120) {
    issues.push({
      id: "short-draft",
      severity: "low",
      dimension: "Length & Focus",
      pointsLost: Math.round(((100 - lengthScore) * 8) / 100),
      message: `Only ${wordCount} words provided; full single-page resumes usually contain 350–650 words.`,
      suggestion: "Paste your full work experience, projects, and technical skills for a complete review.",
    });
  } else if (wordCount > 850) {
    issues.push({
      id: "long-draft",
      severity: "low",
      dimension: "Length & Focus",
      pointsLost: Math.round(((100 - lengthScore) * 8) / 100),
      message: `Draft contains ${wordCount} words, which often spills past one page for roles under 7 years of experience.`,
      suggestion: "Trim older or low-relevance bullets first rather than shrinking fonts below 10pt.",
    });
  }

  issues.sort((a, b) => b.pointsLost - a.pointsLost);

  const strengths: string[] = [];
  if (impactScore >= 80) strengths.push(`Strong numerical evidence across ${quantifiedLineCount} line(s).`);
  if (actionScore >= 80) strengths.push("Clear ownership verbs with minimal passive duty phrasing.");
  if (clicheScore === 100) strengths.push("Zero generic resume buzzwords or filler clichés.");
  if (atsScore >= 90) strengths.push("Clean plain-text structure suitable for ATS parsers.");

  return {
    totalScore,
    wordCount,
    bulletCount,
    quantifiedLineCount,
    dimensions,
    issues,
    strengths,
  };
}

// ---------------------------------------------------------------------------
// English Job Description Keyword Matcher
// ---------------------------------------------------------------------------

export interface EnJdKeywordItem {
  term: string;
  matched: boolean;
  frequency: number;
}

export interface EnJdMatchReport {
  coveragePercent: number;
  matched: EnJdKeywordItem[];
  missing: EnJdKeywordItem[];
  totalKeywords: number;
}

const KNOWN_GLOBAL_SKILLS: readonly string[] = [
  "TypeScript",
  "JavaScript",
  "React",
  "Next.js",
  "Vue",
  "Angular",
  "Node.js",
  "Python",
  "Java",
  "Go",
  "Golang",
  "Rust",
  "C++",
  "C#",
  "SQL",
  "PostgreSQL",
  "MySQL",
  "MongoDB",
  "Redis",
  "Elasticsearch",
  "GraphQL",
  "REST API",
  "gRPC",
  "Microservices",
  "Distributed Systems",
  "AWS",
  "GCP",
  "Azure",
  "Docker",
  "Kubernetes",
  "Terraform",
  "CI/CD",
  "GitHub Actions",
  "Linux",
  "Playwright",
  "Cypress",
  "Vitest",
  "Jest",
  "Tailwind CSS",
  "HTML",
  "CSS",
  "Webpack",
  "Vite",
  "PyTorch",
  "TensorFlow",
  "Machine Learning",
  "Deep Learning",
  "LLM",
  "NLP",
  "RAG",
  "Spark",
  "Airflow",
  "Snowflake",
  "dbt",
  "Tableau",
  "Power BI",
  "Looker",
  "Excel",
  "Pandas",
  "NumPy",
  "A/B Testing",
  "Experimentation",
  "Funnel Analysis",
  "Cohort Analysis",
  "Product Strategy",
  "Product Roadmap",
  "PRD",
  "Figma",
  "Design Systems",
  "User Research",
  "Accessibility",
  "WCAG",
  "SEO",
  "SEM",
  "Google Analytics",
  "CRM",
  "Salesforce",
  "HubSpot",
  "Agile",
  "Scrum",
  "Jira",
  "Stakeholder Management",
  "Cross-Functional",
  "Financial Modeling",
  "Valuation",
  "Forecasting",
  "Budgeting",
  "P&L",
  "SaaS",
  "B2B",
  "B2C",
  "SOC 2",
  "GDPR",
  "OAuth",
  "SSO",
  "Performance Optimization",
  "Observability",
  "Datadog",
  "Prometheus",
  "Kafka",
];

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "your", "will", "have", "are", "our",
  "you", "who", "all", "can", "not", "but", "has", "was", "were", "into", "over", "more", "than",
  "such", "about", "using", "across", "within", "through", "between", "including", "experience",
  "years", "year", "work", "working", "team", "teams", "role", "position", "company", "strong",
  "ability", "skills", "skill", "knowledge", "preferred", "required", "plus", "must", "should",
  "responsibilities", "qualifications", "requirements", "minimum", "bachelor", "degree", "remote",
  "hybrid", "full", "time", "senior", "junior", "staff", "lead", "build", "building", "develop",
  "developing", "design", "designing", "manage", "managing", "support", "help", "drive", "ensure",
  "collaborate", "partner", "high", "quality", "best", "practices", "solutions", "systems", "new",
]);

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildTermRegex(term: string): RegExp {
  const escaped = escapeRegExp(term);
  const startBoundary = /^[a-z0-9]/i.test(term) ? "\\b" : "(?:^|\\s|[,;/()])";
  const endBoundary = /[a-z0-9]$/i.test(term) ? "\\b" : "(?=$|\\s|[,;/().])";
  return new RegExp(`${startBoundary}${escaped}${endBoundary}`, "gi");
}

export function analyzeEnglishJdMatch(
  jdText: string,
  resumeText: string
): EnJdMatchReport | null {
  const cleanJd = jdText.trim();
  const cleanResume = resumeText.trim();
  if (cleanJd.length < 20 || cleanResume.length < 20) return null;

  const found = new Map<string, { term: string; frequency: number }>();

  // 1. Match curated high-signal global skills & phrases
  for (const skill of KNOWN_GLOBAL_SKILLS) {
    const re = buildTermRegex(skill);
    const hits = cleanJd.match(re);
    if (hits && hits.length > 0) {
      found.set(skill.toLowerCase(), { term: skill, frequency: hits.length });
    }
  }

  // 2. Supplement with repeated domain terms from the JD (length >= 4, non-stopword)
  const wordCounts = new Map<string, { label: string; count: number }>();
  const tokens = cleanJd.match(/[A-Za-z][A-Za-z0-9+#.-]{2,}/g) ?? [];
  for (const raw of tokens) {
    const token = raw.replace(/\.+$/, "");
    const lower = token.toLowerCase();
    if (lower.length < 4 || STOP_WORDS.has(lower) || found.has(lower)) continue;
    const prev = wordCounts.get(lower);
    if (prev) {
      prev.count += 1;
    } else {
      wordCounts.set(lower, { label: token, count: 1 });
    }
  }

  const supplemental = Array.from(wordCounts.entries())
    .filter(([, v]) => v.count >= 2)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, Math.max(0, 24 - found.size));

  for (const [lower, item] of supplemental) {
    found.set(lower, { term: item.label, frequency: item.count });
  }

  if (found.size === 0) return null;

  const items: EnJdKeywordItem[] = Array.from(found.values())
    .sort((a, b) => b.frequency - a.frequency || a.term.localeCompare(b.term))
    .slice(0, 28)
    .map((entry) => ({
      term: entry.term,
      frequency: entry.frequency,
      matched: buildTermRegex(entry.term).test(cleanResume),
    }));

  const matched = items.filter((i) => i.matched);
  const missing = items.filter((i) => !i.matched);
  const coveragePercent = Math.round((matched.length / items.length) * 100);

  return {
    coveragePercent,
    matched,
    missing,
    totalKeywords: items.length,
  };
}
