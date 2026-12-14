export interface EnResumeExample {
  slug: string;
  role: string;
  category: "Engineering" | "Data & AI" | "Product & Design" | "Business & Finance" | "Entry-Level";
  preset: "swe" | "pm" | "data" | "newgrad";
  headline: string;
  summary: string;
  atsKeywords: string[];
  rewrites: Array<{ weak: string; strong: string; why: string }>;
  checklist: string[];
  faqs: Array<{ q: string; a: string }>;
}

export const EN_CONTENT_UPDATED = "2026-12-14";

export const EN_RESUME_EXAMPLES: readonly EnResumeExample[] = [
  {
    slug: "software-engineer",
    role: "Software Engineer",
    category: "Engineering",
    preset: "swe",
    headline: "ATS-Friendly Software Engineer Resume Example & Bullet Rewrites",
    summary:
      "Lead with production systems, latency/throughput numbers, and concrete ownership across architecture, testing, and CI/CD delivery.",
    atsKeywords: ["TypeScript", "Python", "Go", "Distributed Systems", "REST API", "PostgreSQL", "Docker", "Kubernetes", "CI/CD", "AWS"],
    rewrites: [
      {
        weak: "Responsible for maintaining backend APIs and fixing production bugs.",
        strong: "Refactored 14 high-traffic order APIs in Go and PostgreSQL, cutting p95 latency from 390ms to 110ms across 1.2M daily requests.",
        why: "Replaces passive duty wording with stack specificity, request scale, and measurable latency gain.",
      },
      {
        weak: "Worked on automated tests for the web team.",
        strong: "Built an end-to-end Playwright suite in GitHub Actions covering 42 checkout scenarios, cutting post-release defects by 61%.",
        why: "Connects testing effort directly to release reliability.",
      },
    ],
    checklist: [
      "Place core languages, frameworks, and cloud tools in a scannable single-column Skills section.",
      "Attach latency, uptime, user scale, or developer-hours saved to at least 60% of experience bullets.",
      "Include GitHub or technical portfolio links only if repositories contain clean READMEs.",
    ],
    faqs: [
      {
        q: "Should software engineers use a single-column or two-column resume?",
        a: "Single-column layouts parse reliably across Workday, Greenhouse, Lever, and iCIMS without interleaving sidebar text.",
      },
      {
        q: "How many pages should a Software Engineer resume be?",
        a: "Keep it to 1 page for under 7 years of experience; Staff/Principal engineers with 8+ years can extend cleanly to 2 pages.",
      },
    ],
  },
  {
    slug: "frontend-developer",
    role: "Frontend Engineer",
    category: "Engineering",
    preset: "swe",
    headline: "Frontend Developer Resume Example (React, TypeScript, Next.js)",
    summary:
      "Emphasize Core Web Vitals, bundle optimization, design system adoption, accessibility (WCAG), and conversion impact.",
    atsKeywords: ["React", "TypeScript", "Next.js", "Tailwind CSS", "Core Web Vitals", "Accessibility", "WCAG", "Playwright", "Vite", "Design Systems"],
    rewrites: [
      {
        weak: "Built UI components using React and CSS.",
        strong: "Architected a 38-component accessible React and TypeScript design system adopted by 6 product squads, cutting duplicate UI code by 45%.",
        why: "Shows architectural leverage, team adoption, and concrete code reduction.",
      },
      {
        weak: "Improved website performance and SEO.",
        strong: "Reduced LCP from 3.4s to 1.3s by migrating critical routes to Next.js Server Components and code-splitting heavy charts, lifting organic signups by 19%.",
        why: "Ties technical web performance work to business conversion.",
      },
    ],
    checklist: [
      "Cite concrete Web Vitals (LCP, INP, CLS) or bundle-size reductions.",
      "Highlight accessibility compliance (WCAG 2.1 AA), automated testing, and cross-browser stability.",
      "Verify your exported PDF text layer contains selectable text rather than screenshot raster output.",
    ],
    faqs: [
      {
        q: "What metrics matter most on a Frontend Engineer resume?",
        a: "Core Web Vitals (LCP/INP), JavaScript bundle reduction, component reuse across squads, automated test coverage, and checkout/signup conversion lift.",
      },
    ],
  },
  {
    slug: "backend-engineer",
    role: "Backend Engineer",
    category: "Engineering",
    preset: "swe",
    headline: "Backend Engineer Resume Example (APIs, Databases, Cloud Scale)",
    summary:
      "Highlight throughput, p99 latency, database indexing, queue reliability, cost savings, and on-call incident reduction.",
    atsKeywords: ["Go", "Java", "Python", "Node.js", "PostgreSQL", "Redis", "Kafka", "Microservices", "gRPC", "Docker", "Kubernetes", "AWS"],
    rewrites: [
      {
        weak: "Managed SQL databases and wrote backend services.",
        strong: "Eliminated N+1 queries and added composite PostgreSQL indexes plus Redis read-through caching, dropping database CPU from 86% to 31%.",
        why: "Demonstrates real database tuning judgment with before-and-after metrics.",
      },
      {
        weak: "Helped migrate services to the cloud.",
        strong: "Containerized 9 monolith workers onto AWS ECS with autoscaling policies, reducing monthly compute spend by $14,500 (34%).",
        why: "Connects infrastructure work directly to cloud cost efficiency.",
      },
    ],
    checklist: [
      "State QPS/RPS, event throughput, dataset size, or SLA availability (e.g., 99.95%).",
      "Specify exact data stores, messaging systems, and observability stacks.",
      "Avoid vague phrasing like 'responsible for server stability.'",
    ],
    faqs: [
      {
        q: "How do I show scale if I worked at a small startup?",
        a: "Highlight reliability gains, cost reductions, latency cuts, or engineering time saved rather than raw traffic numbers.",
      },
    ],
  },
  {
    slug: "full-stack-developer",
    role: "Full-Stack Developer",
    category: "Engineering",
    preset: "swe",
    headline: "Full-Stack Developer Resume Example (End-to-End Product Delivery)",
    summary:
      "Show ownership from database schema and API contracts through responsive UI, payments, authentication, and production deployments.",
    atsKeywords: ["TypeScript", "React", "Next.js", "Node.js", "PostgreSQL", "GraphQL", "REST API", "Docker", "AWS", "OAuth", "Stripe"],
    rewrites: [
      {
        weak: "Developed full-stack features for our SaaS web app.",
        strong: "Shipped self-serve Stripe billing, webhook reconciliation, and usage dashboards in Next.js and PostgreSQL, supporting $1.8M ARR with zero billing incidents.",
        why: "Demonstrates end-to-end ownership across UI, payments, and data integrity.",
      },
    ],
    checklist: [
      "Balance frontend and backend bullets so hiring managers see true full-stack depth.",
      "Name authentication, billing, deployment, and testing tools explicitly.",
      "Keep formatting clean single-column for ATS compatibility.",
    ],
    faqs: [
      {
        q: "Should a Full-Stack resume separate frontend and backend skills?",
        a: "Yes — grouping Skills into Frontend, Backend/Data, and DevOps/Testing helps recruiters scan your stack in 3 seconds.",
      },
    ],
  },
  {
    slug: "data-scientist",
    role: "Data Scientist",
    category: "Data & AI",
    preset: "data",
    headline: "Data Scientist Resume Example (Experimentation, Modeling & Impact)",
    summary:
      "Pair statistical rigor and production ML deployment with measurable business lift in retention, risk, or revenue.",
    atsKeywords: ["Python", "SQL", "Machine Learning", "PyTorch", "scikit-learn", "A/B Testing", "Causal Inference", "Snowflake", "Spark", "Statistics"],
    rewrites: [
      {
        weak: "Built machine learning models to predict customer churn.",
        strong: "Trained and deployed an XGBoost churn model (0.86 ROC-AUC) integrated with CRM triggers, saving $720K in annual recurring revenue across 18K accounts.",
        why: "Moves from offline model metric to production integration and revenue impact.",
      },
    ],
    checklist: [
      "State both offline validation metrics (AUC, F1, RMSE) and live business metrics.",
      "Clarify whether models ran in production pipelines versus exploratory notebooks.",
      "Highlight SQL and experimentation frameworks alongside Python.",
    ],
    faqs: [
      {
        q: "Should Data Scientists include Kaggle competitions on a resume?",
        a: "Include top-percentile competitions only for entry-level roles; experienced candidates should prioritize shipped production models and business experiments.",
      },
    ],
  },
  {
    slug: "data-analyst",
    role: "Data Analyst",
    category: "Data & AI",
    preset: "data",
    headline: "Data Analyst Resume Example (SQL, dbt, Tableau & Decision Impact)",
    summary:
      "Focus on automated data pipelines, executive dashboards, experimentation readouts, and decisions influenced by your analysis.",
    atsKeywords: ["SQL", "Python", "dbt", "Snowflake", "Tableau", "Power BI", "Looker", "Excel", "Funnel Analysis", "Cohort Analysis", "A/B Testing"],
    rewrites: [
      {
        weak: "Created weekly reports and dashboards for management.",
        strong: "Automated 12 Snowflake + dbt models feeding executive Tableau dashboards, eliminating 16 hours/week of manual reporting for 30 stakeholders.",
        why: "Quantifies automation leverage and active dashboard adoption.",
      },
    ],
    checklist: [
      "Always link dashboards and SQL analyses to a concrete operational or budget decision.",
      "List BI tools (Tableau, Power BI, Looker) and warehouse dialects (Snowflake, BigQuery, Redshift).",
      "Quantify hours saved, spend reallocated, or conversion gaps uncovered.",
    ],
    faqs: [
      {
        q: "Is Excel still worth listing for Data Analysts?",
        a: "Yes — especially for finance, operations, and retail roles where stakeholders rely on Excel models alongside SQL and BI tools.",
      },
    ],
  },
  {
    slug: "machine-learning-engineer",
    role: "Machine Learning / AI Engineer",
    category: "Data & AI",
    preset: "swe",
    headline: "Machine Learning & LLM Engineer Resume Example",
    summary:
      "Demonstrate inference optimization, RAG/evaluation pipelines, GPU cost control, and reliable production model serving.",
    atsKeywords: ["Python", "PyTorch", "LLM", "RAG", "NLP", "Embeddings", "Vector Search", "Docker", "Kubernetes", "AWS", "MLOps", "Evaluation"],
    rewrites: [
      {
        weak: "Worked on LLM chatbot features using OpenAI APIs.",
        strong: "Engineered a hybrid BM25 + vector RAG pipeline with offline golden-set evaluation, raising citation accuracy from 68% to 92% while cutting token cost by 47%.",
        why: "Shows systematic evaluation, latency/cost control, and measurable quality lift.",
      },
    ],
    checklist: [
      "Highlight evaluation harnesses, latency p95, throughput, and inference cost reduction.",
      "Distinguish fine-tuning/training experience from prompt/RAG orchestration.",
      "Include core software engineering practices (CI/CD, monitoring, rollback).",
    ],
    faqs: [
      {
        q: "What differentiates an ML Engineer resume from a Data Scientist resume?",
        a: "ML Engineer resumes emphasize production serving, latency/cost budgets, distributed training/inference, and software reliability.",
      },
    ],
  },
  {
    slug: "devops-engineer",
    role: "DevOps / SRE Engineer",
    category: "Engineering",
    preset: "swe",
    headline: "DevOps & Site Reliability Engineer (SRE) Resume Example",
    summary:
      "Lead with IaC automation, deployment velocity, MTTR reduction, uptime SLAs, security hardening, and cloud FinOps savings.",
    atsKeywords: ["AWS", "Terraform", "Kubernetes", "Docker", "CI/CD", "GitHub Actions", "Linux", "Prometheus", "Datadog", "Observability", "SOC 2"],
    rewrites: [
      {
        weak: "Maintained CI/CD pipelines and Kubernetes clusters.",
        strong: "Standardized 24 microservices onto Terraform-managed EKS clusters with canary rollouts, cutting mean time to recovery (MTTR) from 48 minutes to 6 minutes.",
        why: "Uses concrete fleet scale and standard SRE reliability metrics.",
      },
    ],
    checklist: [
      "Report DORA metrics: deployment frequency, lead time, change failure rate, and MTTR.",
      "Specify Infrastructure-as-Code tooling (Terraform, Pulumi, Helm) and cloud providers.",
      "Include measurable cloud cost reductions (FinOps) and security compliance work.",
    ],
    faqs: [
      {
        q: "Should DevOps resumes list certifications like AWS SAA or CKA?",
        a: "Yes — place active, relevant cloud/Kubernetes certifications concisely under Education or Certifications.",
      },
    ],
  },
  {
    slug: "product-manager",
    role: "Product Manager",
    category: "Product & Design",
    preset: "pm",
    headline: "Product Manager Resume Example (B2B SaaS, Growth & Roadmaps)",
    summary:
      "Frame every product launch around user problem, shipped scope, cross-functional squad size, and business metrics moved.",
    atsKeywords: ["Product Strategy", "Product Roadmap", "PRD", "SQL", "A/B Testing", "Funnel Analysis", "B2B", "SaaS", "Figma", "Jira", "Stakeholder Management"],
    rewrites: [
      {
        weak: "Managed product backlog and collaborated with engineering and design.",
        strong: "Redesigned self-serve workspace onboarding across 14K monthly signups, increasing Day-7 activation from 24% to 39% and adding $480K ARR.",
        why: "Shows decisive product outcomes rather than generic Agile ceremonies.",
      },
    ],
    checklist: [
      "State business model (B2B SaaS, marketplace, fintech, consumer) and team scope clearly.",
      "Back product decisions with funnel, retention, activation, or ARR metrics.",
      "Keep jargon out — avoid 'synergy,' 'thought leader,' or 'visionary.'",
    ],
    faqs: [
      {
        q: "How technical should a Product Manager resume be?",
        a: "Mention hands-on data and workflow tools (SQL, Looker, Amplitude, APIs, Figma) honestly without exaggerating coding roles.",
      },
    ],
  },
  {
    slug: "ux-ui-designer",
    role: "Product / UX Designer",
    category: "Product & Design",
    preset: "pm",
    headline: "Product & UX/UI Designer Resume Example (ATS-Readable Format)",
    summary:
      "Save complex visual layouts for your portfolio site; keep your PDF resume clean and ATS-parseable with research and conversion metrics.",
    atsKeywords: ["Figma", "Design Systems", "User Research", "Usability Testing", "Prototyping", "Accessibility", "WCAG", "Information Architecture", "A/B Testing"],
    rewrites: [
      {
        weak: "Designed wireframes and prototypes in Figma.",
        strong: "Conducted 28 moderated usability sessions and redesigned mobile checkout flows in Figma, reducing form abandonment by 23%.",
        why: "Links user research directly to measurable conversion improvement.",
      },
    ],
    checklist: [
      "Put your clickable portfolio URL right in the header next to email and location.",
      "Avoid exporting resumes directly from Figma frames with outlined vector text (ATS cannot read paths).",
      "Quantify design system adoption, task-completion gains, or support-ticket reductions.",
    ],
    faqs: [
      {
        q: "Why do Figma-exported resumes sometimes fail ATS checks?",
        a: "Complex multi-column frames and outlined fonts break plain-text extraction order. Run any designer PDF through our local ATS PDF Checker before applying.",
      },
    ],
  },
  {
    slug: "project-manager",
    role: "Technical Project Manager",
    category: "Product & Design",
    preset: "pm",
    headline: "Technical Project / Program Manager Resume Example",
    summary:
      "Quantify program budgets, cross-team dependencies, on-time delivery rates, and risk mitigations across complex launches.",
    atsKeywords: ["Agile", "Scrum", "Jira", "Stakeholder Management", "Cross-Functional", "Risk Management", "Budgeting", "Vendor Management", "SOC 2"],
    rewrites: [
      {
        weak: "Tracked project schedules and ran status meetings.",
        strong: "Directed a 14-week SOC 2 Type II readiness program across 5 engineering and legal teams, completing audit zero findings ahead of schedule.",
        why: "Proves cross-team delivery accountability with scope and outcome.",
      },
    ],
    checklist: [
      "Specify budget size, headcount/teams coordinated, and deadline predictability.",
      "Include delivery frameworks (Agile, Kanban, Waterfall) and certifications (PMP, CSM) if held.",
      "Avoid listing routine meeting facilitation without deliverable outcomes.",
    ],
    faqs: [
      {
        q: "How do I tailor a Project Manager resume for tech companies?",
        a: "Highlight engineering dependency management, release readiness, cloud migrations, or compliance programs using concrete timelines.",
      },
    ],
  },
  {
    slug: "digital-marketing",
    role: "Digital Marketing / Growth Manager",
    category: "Business & Finance",
    preset: "pm",
    headline: "Digital Marketing & Growth Manager Resume Example (SEO, Paid & Lifecycle)",
    summary:
      "Lead with pipeline generated, CAC/ROAS efficiency, organic traffic growth, and lifecycle conversion lifts.",
    atsKeywords: ["SEO", "SEM", "Google Analytics", "HubSpot", "CRM", "A/B Testing", "Funnel Analysis", "Lifecycle Marketing", "Paid Acquisition", "Content Strategy"],
    rewrites: [
      {
        weak: "Managed social media and SEO campaigns for the brand.",
        strong: "Scaled programmatic SEO landing pages from 12K to 94K monthly organic visits in 8 months, lowering blended customer acquisition cost (CAC) by 29%.",
        why: "Demonstrates channel mastery with real traffic and CAC numbers.",
      },
    ],
    checklist: [
      "State budgets managed, ROAS/CAC ratios, organic traffic growth, or pipeline sourced.",
      "Specify marketing tech stack (GA4, HubSpot, Salesforce, Search Console, SQL).",
      "Match terminology directly to the job description's acquisition channels.",
    ],
    faqs: [
      {
        q: "Should growth marketers include vanity metrics like total impressions?",
        a: "Prioritize qualified leads, signups, revenue, CAC, and retention over raw impressions whenever possible.",
      },
    ],
  },
  {
    slug: "financial-analyst",
    role: "Financial Analyst (FP&A)",
    category: "Business & Finance",
    preset: "data",
    headline: "Financial Analyst & FP&A Resume Example (Modeling, Forecasting & P&L)",
    summary:
      "Highlight P&L ownership, forecast variance accuracy, Excel/SQL modeling speed, and executive capital-allocation support.",
    atsKeywords: ["Financial Modeling", "Forecasting", "Budgeting", "Valuation", "P&L", "Excel", "SQL", "Power BI", "Tableau", "Variance Analysis", "SaaS"],
    rewrites: [
      {
        weak: "Assisted with monthly financial close and budgeting.",
        strong: "Built a 3-statement SaaS rolling forecast model across $42M ARR, tightening quarterly revenue forecast variance from 6.2% to 1.8%.",
        why: "Shows concrete business scale and forecast precision.",
      },
    ],
    checklist: [
      "Use conservative single-column classic or executive serif formatting.",
      "Quantify revenue/cost scope managed, forecast accuracy, and close-cycle time saved.",
      "Include financial modeling tools (Excel, Power Query, SQL, Adaptive, NetSuite).",
    ],
    faqs: [
      {
        q: "Do finance and consulting firms prefer Word (.docx) or PDF?",
        a: "Direct portals accept PDF, while recruiting agencies and executive search firms frequently request editable Word (.docx). Export both cleanly from the same source.",
      },
    ],
  },
  {
    slug: "business-analyst",
    role: "Business Analyst",
    category: "Business & Finance",
    preset: "data",
    headline: "Business Analyst Resume Example (Requirements, SQL & Process Improvement)",
    summary:
      "Bridge business stakeholders and engineering by quantifying process cycle-time reductions, cost savings, and requirement clarity.",
    atsKeywords: ["SQL", "Excel", "Power BI", "Tableau", "Stakeholder Management", "Process Mapping", "CRM", "Salesforce", "Jira", "Agile", "Requirements Gathering"],
    rewrites: [
      {
        weak: "Gathered requirements from business units and wrote documentation.",
        strong: "Mapped quote-to-cash bottlenecks across 4 regional sales teams and specced Salesforce automation, shrinking order approval time from 3 days to 4 hours.",
        why: "Translates requirements work into tangible operational speed.",
      },
    ],
    checklist: [
      "Combine technical analysis tools (SQL, BI) with stakeholder/process outcomes.",
      "Quantify operational error reduction, SLA turnaround, or cost avoidance.",
      "Keep headings conventional (Summary, Experience, Education, Skills).",
    ],
    faqs: [
      {
        q: "What makes a Business Analyst resume stand out to ATS filters?",
        a: "Exact tool alignment (SQL, Tableau/Power BI, Salesforce/ERP, Jira) paired with domain terminology from the target job description.",
      },
    ],
  },
  {
    slug: "new-grad-cs",
    role: "Computer Science New Grad",
    category: "Entry-Level",
    preset: "newgrad",
    headline: "Computer Science New Grad & Entry-Level SWE Resume Example",
    summary:
      "Put Education (with GPA if >=3.5 and relevant coursework) at the top, followed by internships and deployed technical projects.",
    atsKeywords: ["Python", "Java", "TypeScript", "C++", "React", "SQL", "Docker", "Git", "Linux", "REST API", "Data Structures", "Algorithms"],
    rewrites: [
      {
        weak: "Built a class project website using React and Python.",
        strong: "Engineered a local-first PDF search engine in Python (FastAPI) and React indexing 2,500 documents in under 9 seconds with 94% test coverage.",
        why: "Treats a capstone/personal project with real engineering rigor and benchmarks.",
      },
    ],
    checklist: [
      "Strictly 1 page; put Education first if graduating within 12 months.",
      "Replace generic coursework lists with 2–3 deployed projects featuring architecture choices and benchmarks.",
      "Run your final PDF through an ATS text-layer checker before submitting to campus portals.",
    ],
    faqs: [
      {
        q: "What if I have zero internships as a CS graduate?",
        a: "Lead with 3 substantial deployed projects (with live demos or clean GitHub repos), open-source pull requests, TA experience, or hackathon builds with clear technical metrics.",
      },
    ],
  },
];

export function findEnExample(slug: string): EnResumeExample | undefined {
  return EN_RESUME_EXAMPLES.find((e) => e.slug === slug);
}
