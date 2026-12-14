"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileDown,
  FileText,
  Loader2,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { evaluateEnglishResume } from "@/lib/checkup/enEngine";
import {
  enResumeToPlainText,
  exportEnResumeDocx,
  exportEnResumePdf,
  type EnResumeData,
  type EnTemplateId,
} from "@/lib/enBuilderExport";
import { useEditorEngagementTracking } from "@/components/editor/useEditorEngagementTracking";
import {
  trackEditorExportedSessionOnce,
  trackEditorFirstEditOnce,
  trackEditorSavedOnce,
  trackWorkspaceEvent,
} from "@/lib/workspaceEvents";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "er:en-resume-v1";

const ACCENT_SWATCHES = [
  { label: "Blue", hex: "#1d4ed8" },
  { label: "Slate", hex: "#0f172a" },
  { label: "Teal", hex: "#0f766e" },
  { label: "Indigo", hex: "#4338ca" },
] as const;

const TEMPLATE_OPTIONS: ReadonlyArray<{ id: EnTemplateId; label: string; desc: string }> = [
  { id: "classic", label: "Classic ATS", desc: "Single-column sans" },
  { id: "minimal", label: "Minimal B&W", desc: "Zero color, ultra-clean" },
  { id: "executive", label: "Executive Serif", desc: "Centered serif header" },
];

export const EN_BUILDER_PRESETS: Readonly<Record<string, { label: string; data: EnResumeData }>> = {
  swe: {
    label: "Software Engineer",
    data: {
      template: "classic",
      accentHex: "#1d4ed8",
      fullName: "Alex Rivera",
      headline: "Senior Full-Stack Software Engineer",
      email: "alex.rivera@example.com",
      phone: "+1 (415) 555-0192",
      location: "Seattle, WA (Open to Remote)",
      website: "github.com/alexrivera",
      summary:
        "Full-stack software engineer with 5+ years building high-throughput TypeScript, React, Next.js, and Node.js applications. Focused on web performance, reliable CI/CD delivery, and maintainable distributed APIs.",
      skills:
        "TypeScript, JavaScript, React, Next.js, Node.js, PostgreSQL, Redis, GraphQL, Docker, AWS, Playwright, CI/CD",
      experience: [
        {
          id: "exp-1",
          role: "Senior Software Engineer",
          company: "Northstar Commerce",
          location: "Seattle, WA",
          dates: "2022 – Present",
          bullets:
            "Architected a Next.js and TypeScript checkout pipeline serving 1.4M monthly users, cutting p95 page load latency from 480ms to 135ms.\nAutomated end-to-end Playwright and Vitest checks in GitHub Actions, reducing post-release regressions by 62%.\nLed migration of 18 legacy REST endpoints to typed GraphQL resolvers, lifting checkout conversion by 6.8% ($390K annualized revenue).",
        },
        {
          id: "exp-2",
          role: "Software Engineer",
          company: "Veridian Cloud",
          location: "Austin, TX",
          dates: "2020 – 2022",
          bullets:
            "Built an internal billing analytics dashboard in React and PostgreSQL that saved finance operations 12 hours per week.\nOptimized high-frequency SQL reporting queries with composite indexes and Redis caching, lowering database CPU load by 41%.",
        },
      ],
      projects: [
        {
          id: "proj-1",
          name: "OpenSchema Validator",
          stack: "TypeScript, Node.js, GitHub Actions",
          dates: "2024",
          bullets:
            "Published a zero-dependency JSON schema linter used by 900+ developers with 99% unit test coverage.",
        },
      ],
      education: [
        {
          id: "edu-1",
          school: "University of Washington",
          degree: "B.S. in Computer Science",
          dates: "2016 – 2020",
          details: "GPA: 3.8/4.0 · Distributed Systems, Databases, Algorithms",
        },
      ],
    },
  },
  pm: {
    label: "Product Manager",
    data: {
      template: "classic",
      accentHex: "#0f766e",
      fullName: "Jordan Patel",
      headline: "Senior B2B SaaS Product Manager",
      email: "jordan.patel@example.com",
      phone: "+1 (646) 555-0148",
      location: "New York, NY",
      website: "linkedin.com/in/jordanpatel",
      summary:
        "Product Manager with 6 years shipping B2B analytics, self-serve onboarding, and enterprise workflow products. Skilled in SQL funnel analysis, pricing experimentation, and cross-functional delivery with engineering and design.",
      skills:
        "Product Strategy, Roadmapping, SQL, A/B Testing, Funnel Analysis, Figma, Jira, B2B SaaS, PLG Onboarding, Pricing, Stakeholder Management",
      experience: [
        {
          id: "exp-pm-1",
          role: "Senior Product Manager",
          company: "MetricPulse SaaS",
          location: "New York, NY",
          dates: "2022 – Present",
          bullets:
            "Redesigned self-serve onboarding across 14,000 monthly sign-ups, raising Day-7 workspace activation from 24% to 39%.\nLaunched role-based access control and audit logs for enterprise accounts, unlocking $1.1M in annual expansion ARR across 28 customers.\nPartnered with 8 engineers and 2 designers to ship 16 quarterly experiments with a 44% win rate.",
        },
        {
          id: "exp-pm-2",
          role: "Product Manager",
          company: "HarborPay",
          location: "Boston, MA",
          dates: "2019 – 2022",
          bullets:
            "Owned merchant invoicing roadmap serving 9,500 SMBs; shipped automated payment reminders that cut overdue invoices by 27%.\nBuilt cohort retention dashboards in SQL and Looker, identifying churn triggers that reduced monthly logo churn from 3.4% to 2.1%.",
        },
      ],
      projects: [],
      education: [
        {
          id: "edu-pm-1",
          school: "Boston University",
          degree: "B.A. in Economics",
          dates: "2015 – 2019",
          details: "Minor in Data Science",
        },
      ],
    },
  },
  data: {
    label: "Data Analyst",
    data: {
      template: "minimal",
      accentHex: "#0f172a",
      fullName: "Hannah Kim",
      headline: "Senior Product & Marketing Data Analyst",
      email: "hannah.kim@example.com",
      phone: "+1 (312) 555-0183",
      location: "Chicago, IL",
      website: "github.com/hannahkim-data",
      summary:
        "Data Analyst with 4 years transforming raw product and marketing datasets into executive dashboards, attribution models, and experiment readouts using SQL, Python, dbt, and Tableau.",
      skills:
        "SQL, Python, Pandas, dbt, Snowflake, Tableau, Power BI, Looker, A/B Testing, Cohort Analysis, Statistics, Excel",
      experience: [
        {
          id: "exp-da-1",
          role: "Senior Data Analyst",
          company: "ClearCart Retail",
          location: "Chicago, IL",
          dates: "2022 – Present",
          bullets:
            "Built 14 automated dbt + Snowflake models replacing manual spreadsheet pulls, saving marketing analysts 18 hours weekly.\nEvaluated 22 paid-acquisition and lifecycle experiments, reallocating $640K in annual spend to channels with 1.8x higher ROAS.\nDesigned executive retention and LTV dashboards in Tableau adopted by 35 product and finance stakeholders.",
        },
      ],
      projects: [
        {
          id: "proj-da-1",
          name: "Customer Churn Early-Warning Model",
          stack: "Python, scikit-learn, SQL",
          dates: "2024",
          bullets:
            "Trained a gradient-boosted churn predictor flagging at-risk subscriptions 14 days early with 0.84 ROC-AUC.",
        },
      ],
      education: [
        {
          id: "edu-da-1",
          school: "University of Illinois Urbana-Champaign",
          degree: "B.S. in Statistics",
          dates: "2017 – 2021",
          details: "GPA: 3.9/4.0",
        },
      ],
    },
  },
  newgrad: {
    label: "CS New Grad",
    data: {
      template: "executive",
      accentHex: "#4338ca",
      fullName: "Daniel Chen",
      headline: "Software Engineer · Computer Science Graduate",
      email: "daniel.chen@example.com",
      phone: "+1 (206) 555-0174",
      location: "San Jose, CA",
      website: "github.com/danielchen-dev",
      summary:
        "Computer Science graduate focused on backend services, full-stack TypeScript applications, and practical ML tooling. Completed two software engineering internships delivering production APIs and automated tests.",
      skills:
        "Python, TypeScript, Java, Go, React, Next.js, PostgreSQL, Docker, Linux, Git, REST APIs, PyTorch",
      experience: [
        {
          id: "exp-ng-1",
          role: "Software Engineering Intern",
          company: "SignalBridge Labs",
          location: "San Francisco, CA",
          dates: "May 2025 – Aug 2025",
          bullets:
            "Engineered a Go webhook retry worker processing 40K daily events with exponential backoff, cutting failed deliveries by 81%.\nAdded integration tests covering 14 payment edge cases, shrinking QA release verification time from 4 hours to 45 minutes.",
        },
      ],
      projects: [
        {
          id: "proj-ng-1",
          name: "LocalDocs Semantic Search",
          stack: "Python, FastAPI, React, SQLite",
          dates: "2025",
          bullets:
            "Built a local-first PDF and Markdown search tool indexing 2,500 documents in under 9 seconds with hybrid BM25 + vector retrieval.",
        },
      ],
      education: [
        {
          id: "edu-ng-1",
          school: "University of California, San Diego",
          degree: "B.S. in Computer Science",
          dates: "2022 – 2026",
          details: "GPA: 3.85/4.0 · Operating Systems, Compilers, Machine Learning",
        },
      ],
    },
  },
};

function splitBullets(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\-\*•▪◦\s]+/, "").trim())
    .filter(Boolean);
}

export function EnResumeBuilderClient({ initialPreset }: { initialPreset?: string }) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const initialSavedRef = useRef(false);
  useEditorEngagementTracking("en-builder");
  const [data, setData] = useState<EnResumeData>(() => {
    if (initialPreset && EN_BUILDER_PRESETS[initialPreset]) {
      return EN_BUILDER_PRESETS[initialPreset].data;
    }
    return EN_BUILDER_PRESETS.swe.data;
  });
  const [hydrated, setHydrated] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "docx" | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const queryPreset = new URLSearchParams(window.location.search).get("preset") ?? initialPreset;
      if (queryPreset && EN_BUILDER_PRESETS[queryPreset]) {
        setData(EN_BUILDER_PRESETS[queryPreset].data);
        setHydrated(true);
        return;
      }
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<EnResumeData>;
          if (parsed && typeof parsed.fullName === "string" && Array.isArray(parsed.experience)) {
            setData((prev) => ({ ...prev, ...parsed }));
          }
        }
      } catch {
        // Ignore corrupt storage
      }
      setHydrated(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [initialPreset]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      if (initialSavedRef.current) {
        void trackEditorFirstEditOnce();
        void trackEditorSavedOnce();
      } else {
        initialSavedRef.current = true;
      }
    } catch {
      // Ignore quota errors
    }
  }, [data, hydrated]);

  const liveScore = useMemo(() => evaluateEnglishResume(enResumeToPlainText(data)), [data]);

  const handleExportPdf = async () => {
    setExporting("pdf");
    setStatusMessage(null);
    try {
      await exportEnResumePdf(data);
      void trackWorkspaceEvent("en_builder_exported", { format: "pdf" });
      void trackWorkspaceEvent("export_pdf");
      void trackEditorExportedSessionOnce();
      setStatusMessage("Exported selectable-text ATS PDF (watermark-free).");
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "PDF export failed.");
    } finally {
      setExporting(null);
    }
  };

  const handleExportDocx = async () => {
    setExporting("docx");
    setStatusMessage(null);
    try {
      await exportEnResumeDocx(data);
      void trackWorkspaceEvent("en_builder_exported", { format: "docx" });
      void trackWorkspaceEvent("export_docx");
      void trackEditorExportedSessionOnce();
      setStatusMessage("Exported editable Word (.docx) resume (watermark-free).");
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "DOCX export failed.");
    } finally {
      setExporting(null);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "easy-resume-backup.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    void trackWorkspaceEvent("export_json");
    void trackEditorExportedSessionOnce();
    setStatusMessage("Saved local JSON backup.");
  };

  const handleImportJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<EnResumeData>;
        if (!parsed || typeof parsed.fullName !== "string") {
          setStatusMessage("Invalid JSON backup file.");
          return;
        }
        setData((prev) => ({ ...prev, ...parsed }));
        setStatusMessage("Loaded resume backup locally.");
      } catch {
        setStatusMessage("Could not parse JSON file.");
      }
    };
    reader.readAsText(file);
  };

  const accent = data.template === "minimal" ? "#111827" : data.accentHex;
  const centered = data.template === "executive";

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground">Starter preset:</span>
          {Object.entries(EN_BUILDER_PRESETS).map(([key, preset]) => (
            <Button
              key={key}
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2.5 text-xs"
              onClick={() => {
                setData(preset.data);
                setStatusMessage(`Loaded ${preset.label} preset.`);
              }}
            >
              {preset.label}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="size-3.5" />
            ATS Score {liveScore.totalScore}/100
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => void handleExportPdf()}
            disabled={exporting !== null}
          >
            {exporting === "pdf" ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <FileDown className="size-3.5" />
            )}
            Download PDF
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => void handleExportDocx()}
            disabled={exporting !== null}
          >
            {exporting === "docx" ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <FileText className="size-3.5" />
            )}
            Download Word (.docx)
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={handleExportJson}>
            <Download className="size-3.5" /> JSON
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleImportJson(file);
              e.target.value = "";
            }}
          />
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => fileInputRef.current?.click()}
            title="Import JSON backup"
          >
            <Upload className="size-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setData(EN_BUILDER_PRESETS.swe.data);
              setStatusMessage("Reset to default template.");
            }}
            title="Reset sample"
          >
            <RotateCcw className="size-3.5" />
          </Button>
        </div>
      </div>

      {statusMessage && (
        <p className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          <Lock className="size-3.5 text-primary" />
          <span>{statusMessage}</span>
        </p>
      )}

      {/* Split Editor + Live ATS Preview */}
      <div className="grid gap-6 lg:grid-cols-[1.02fr_1fr] lg:items-start">
        {/* Left Editor Panel */}
        <div className="space-y-5 rounded-2xl border border-border bg-card p-4 sm:p-5">
          {/* Template & Accent */}
          <div className="space-y-2.5 border-b border-border pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                ATS-Safe Template
              </span>
              <div className="flex items-center gap-1.5">
                {ACCENT_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.hex}
                    type="button"
                    aria-label={swatch.label}
                    onClick={() => setData((prev) => ({ ...prev, accentHex: swatch.hex }))}
                    className={cn(
                      "size-5 rounded-full border-2 transition-transform",
                      data.accentHex === swatch.hex
                        ? "scale-110 border-foreground"
                        : "border-transparent"
                    )}
                    style={{ backgroundColor: swatch.hex }}
                  />
                ))}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {TEMPLATE_OPTIONS.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setData((prev) => ({ ...prev, template: tpl.id }))}
                  className={cn(
                    "rounded-lg border px-2.5 py-2 text-left transition-colors",
                    data.template === tpl.id
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border bg-background text-muted-foreground hover:bg-muted/50"
                  )}
                >
                  <div className="text-xs font-semibold">{tpl.label}</div>
                  <div className="text-[11px] opacity-80">{tpl.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Contact & Headline */}
          <div className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Header &amp; Contact
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <Input
                value={data.fullName}
                onChange={(e) => setData((p) => ({ ...p, fullName: e.target.value }))}
                placeholder="Full Name"
              />
              <Input
                value={data.headline}
                onChange={(e) => setData((p) => ({ ...p, headline: e.target.value }))}
                placeholder="Target Role Headline"
              />
              <Input
                value={data.email}
                onChange={(e) => setData((p) => ({ ...p, email: e.target.value }))}
                placeholder="Email"
              />
              <Input
                value={data.phone}
                onChange={(e) => setData((p) => ({ ...p, phone: e.target.value }))}
                placeholder="Phone"
              />
              <Input
                value={data.location}
                onChange={(e) => setData((p) => ({ ...p, location: e.target.value }))}
                placeholder="City, State / Country"
              />
              <Input
                value={data.website}
                onChange={(e) => setData((p) => ({ ...p, website: e.target.value }))}
                placeholder="LinkedIn / GitHub / Portfolio"
              />
            </div>
            <Textarea
              value={data.summary}
              onChange={(e) => setData((p) => ({ ...p, summary: e.target.value }))}
              placeholder="2–3 sentence professional summary highlighting years of experience and measurable scope"
              className="min-h-20 text-sm"
            />
          </div>

          {/* Experience */}
          <div className="space-y-3 border-t border-border pt-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Work Experience
              </h2>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs"
                onClick={() =>
                  setData((p) => ({
                    ...p,
                    experience: [
                      ...p.experience,
                      {
                        id: `exp-${Date.now()}`,
                        role: "",
                        company: "",
                        location: "",
                        dates: "",
                        bullets: "",
                      },
                    ],
                  }))
                }
              >
                <Plus className="size-3.5" /> Add Role
              </Button>
            </div>
            {data.experience.map((exp, idx) => (
              <div key={exp.id} className="space-y-2 rounded-xl border border-border bg-muted/20 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">Role #{idx + 1}</span>
                  {data.experience.length > 1 && (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-7 text-muted-foreground hover:text-destructive"
                      aria-label="Remove role"
                      onClick={() =>
                        setData((p) => ({
                          ...p,
                          experience: p.experience.filter((item) => item.id !== exp.id),
                        }))
                      }
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  )}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    value={exp.role}
                    placeholder="Job Title"
                    onChange={(e) =>
                      setData((p) => ({
                        ...p,
                        experience: p.experience.map((it) =>
                          it.id === exp.id ? { ...it, role: e.target.value } : it
                        ),
                      }))
                    }
                  />
                  <Input
                    value={exp.company}
                    placeholder="Company"
                    onChange={(e) =>
                      setData((p) => ({
                        ...p,
                        experience: p.experience.map((it) =>
                          it.id === exp.id ? { ...it, company: e.target.value } : it
                        ),
                      }))
                    }
                  />
                  <Input
                    value={exp.location}
                    placeholder="Location"
                    onChange={(e) =>
                      setData((p) => ({
                        ...p,
                        experience: p.experience.map((it) =>
                          it.id === exp.id ? { ...it, location: e.target.value } : it
                        ),
                      }))
                    }
                  />
                  <Input
                    value={exp.dates}
                    placeholder="e.g. 2022 – Present"
                    onChange={(e) =>
                      setData((p) => ({
                        ...p,
                        experience: p.experience.map((it) =>
                          it.id === exp.id ? { ...it, dates: e.target.value } : it
                        ),
                      }))
                    }
                  />
                </div>
                <Textarea
                  value={exp.bullets}
                  placeholder="One bullet per line (start with an action verb + metric)"
                  className="min-h-24 text-sm"
                  onChange={(e) =>
                    setData((p) => ({
                      ...p,
                      experience: p.experience.map((it) =>
                        it.id === exp.id ? { ...it, bullets: e.target.value } : it
                      ),
                    }))
                  }
                />
              </div>
            ))}
          </div>

          {/* Projects */}
          <div className="space-y-3 border-t border-border pt-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Projects (Optional)
              </h2>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs"
                onClick={() =>
                  setData((p) => ({
                    ...p,
                    projects: [
                      ...p.projects,
                      { id: `proj-${Date.now()}`, name: "", stack: "", dates: "", bullets: "" },
                    ],
                  }))
                }
              >
                <Plus className="size-3.5" /> Add Project
              </Button>
            </div>
            {data.projects.map((proj) => (
              <div key={proj.id} className="space-y-2 rounded-xl border border-border bg-muted/20 p-3">
                <div className="grid gap-2 sm:grid-cols-3">
                  <Input
                    value={proj.name}
                    placeholder="Project Name"
                    onChange={(e) =>
                      setData((p) => ({
                        ...p,
                        projects: p.projects.map((it) =>
                          it.id === proj.id ? { ...it, name: e.target.value } : it
                        ),
                      }))
                    }
                  />
                  <Input
                    value={proj.stack}
                    placeholder="Tech Stack"
                    onChange={(e) =>
                      setData((p) => ({
                        ...p,
                        projects: p.projects.map((it) =>
                          it.id === proj.id ? { ...it, stack: e.target.value } : it
                        ),
                      }))
                    }
                  />
                  <div className="flex gap-1">
                    <Input
                      value={proj.dates}
                      placeholder="Year"
                      onChange={(e) =>
                        setData((p) => ({
                          ...p,
                          projects: p.projects.map((it) =>
                            it.id === proj.id ? { ...it, dates: e.target.value } : it
                          ),
                        }))
                      }
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="shrink-0 text-muted-foreground hover:text-destructive"
                      aria-label="Remove project"
                      onClick={() =>
                        setData((p) => ({
                          ...p,
                          projects: p.projects.filter((it) => it.id !== proj.id),
                        }))
                      }
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
                <Textarea
                  value={proj.bullets}
                  placeholder="One bullet per line"
                  className="min-h-16 text-sm"
                  onChange={(e) =>
                    setData((p) => ({
                      ...p,
                      projects: p.projects.map((it) =>
                        it.id === proj.id ? { ...it, bullets: e.target.value } : it
                      ),
                    }))
                  }
                />
              </div>
            ))}
          </div>

          {/* Education & Skills */}
          <div className="space-y-3 border-t border-border pt-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Education &amp; Skills
            </h2>
            {data.education.map((edu) => (
              <div key={edu.id} className="grid gap-2 rounded-xl border border-border bg-muted/20 p-3 sm:grid-cols-2">
                <Input
                  value={edu.school}
                  placeholder="University / Institution"
                  onChange={(e) =>
                    setData((p) => ({
                      ...p,
                      education: p.education.map((it) =>
                        it.id === edu.id ? { ...it, school: e.target.value } : it
                      ),
                    }))
                  }
                />
                <Input
                  value={edu.degree}
                  placeholder="Degree & Major"
                  onChange={(e) =>
                    setData((p) => ({
                      ...p,
                      education: p.education.map((it) =>
                        it.id === edu.id ? { ...it, degree: e.target.value } : it
                      ),
                    }))
                  }
                />
                <Input
                  value={edu.dates}
                  placeholder="Graduation Dates"
                  onChange={(e) =>
                    setData((p) => ({
                      ...p,
                      education: p.education.map((it) =>
                        it.id === edu.id ? { ...it, dates: e.target.value } : it
                      ),
                    }))
                  }
                />
                <Input
                  value={edu.details}
                  placeholder="GPA / Honors / Relevant Coursework"
                  onChange={(e) =>
                    setData((p) => ({
                      ...p,
                      education: p.education.map((it) =>
                        it.id === edu.id ? { ...it, details: e.target.value } : it
                      ),
                    }))
                  }
                />
              </div>
            ))}
            <Textarea
              value={data.skills}
              onChange={(e) => setData((p) => ({ ...p, skills: e.target.value }))}
              placeholder="Comma-separated technical & domain skills"
              className="min-h-16 text-sm"
            />
          </div>
        </div>

        {/* Right Live ATS Paper Preview */}
        <div className="space-y-3 lg:sticky lg:top-20">
          <div
            className={cn(
              "rounded-xl border border-border bg-white p-6 text-slate-900 shadow-sm sm:p-8",
              data.template === "executive" ? "font-serif" : "font-sans"
            )}
          >
            <div className={cn("pb-3", centered && "text-center")}>
              <div className="text-2xl font-bold tracking-tight text-slate-950">
                {data.fullName || "Your Name"}
              </div>
              {data.headline && (
                <div className="mt-0.5 text-sm font-medium" style={{ color: accent }}>
                  {data.headline}
                </div>
              )}
              <div className="mt-1.5 text-xs text-slate-600">
                {[data.email, data.phone, data.location, data.website].filter(Boolean).join("  |  ")}
              </div>
            </div>

            {data.summary.trim() && (
              <section className="mt-4">
                <h3
                  className="border-b pb-0.5 text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: accent, borderColor: accent }}
                >
                  Summary
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-800">{data.summary}</p>
              </section>
            )}

            {data.experience.some((e) => e.role.trim() || e.company.trim()) && (
              <section className="mt-4">
                <h3
                  className="border-b pb-0.5 text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: accent, borderColor: accent }}
                >
                  Experience
                </h3>
                <div className="mt-2 space-y-3">
                  {data.experience
                    .filter((e) => e.role.trim() || e.company.trim())
                    .map((exp) => (
                      <div key={exp.id}>
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div className="text-xs font-bold text-slate-950">
                            {exp.role}
                            {exp.company && (
                              <span className="font-normal text-slate-700">
                                {" "}
                                — {exp.company}
                                {exp.location ? ` (${exp.location})` : ""}
                              </span>
                            )}
                          </div>
                          {exp.dates && (
                            <span className="text-[11px] text-slate-500">{exp.dates}</span>
                          )}
                        </div>
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-800">
                          {splitBullets(exp.bullets).map((b, i) => (
                            <li key={i}>{b}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                </div>
              </section>
            )}

            {data.projects.some((p) => p.name.trim() || p.bullets.trim()) && (
              <section className="mt-4">
                <h3
                  className="border-b pb-0.5 text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: accent, borderColor: accent }}
                >
                  Projects
                </h3>
                <div className="mt-2 space-y-2.5">
                  {data.projects
                    .filter((p) => p.name.trim() || p.bullets.trim())
                    .map((proj) => (
                      <div key={proj.id}>
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div className="text-xs font-bold text-slate-950">
                            {proj.name}
                            {proj.stack && (
                              <span className="font-normal text-slate-600"> | {proj.stack}</span>
                            )}
                          </div>
                          {proj.dates && (
                            <span className="text-[11px] text-slate-500">{proj.dates}</span>
                          )}
                        </div>
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-800">
                          {splitBullets(proj.bullets).map((b, i) => (
                            <li key={i}>{b}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                </div>
              </section>
            )}

            {data.education.some((e) => e.school.trim() || e.degree.trim()) && (
              <section className="mt-4">
                <h3
                  className="border-b pb-0.5 text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: accent, borderColor: accent }}
                >
                  Education
                </h3>
                <div className="mt-1.5 space-y-1.5">
                  {data.education
                    .filter((e) => e.school.trim() || e.degree.trim())
                    .map((edu) => (
                      <div key={edu.id}>
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div className="text-xs font-bold text-slate-950">
                            {edu.school}
                            {edu.degree && (
                              <span className="font-normal text-slate-700"> — {edu.degree}</span>
                            )}
                          </div>
                          {edu.dates && (
                            <span className="text-[11px] text-slate-500">{edu.dates}</span>
                          )}
                        </div>
                        {edu.details && (
                          <div className="text-[11px] text-slate-600">{edu.details}</div>
                        )}
                      </div>
                    ))}
                </div>
              </section>
            )}

            {data.skills.trim() && (
              <section className="mt-4">
                <h3
                  className="border-b pb-0.5 text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: accent, borderColor: accent }}
                >
                  Skills
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-800">{data.skills}</p>
              </section>
            )}
          </div>

          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Lock className="size-3.5 text-primary" />
            Autosaved locally in your browser. Zero account required, zero watermarks, zero server upload.
          </p>
        </div>
      </div>
    </div>
  );
}
