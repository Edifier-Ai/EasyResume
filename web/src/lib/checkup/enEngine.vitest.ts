import { describe, expect, it } from "vitest";
import { analyzeEnglishJdMatch, evaluateEnglishResume } from "./enEngine";

describe("English resume scoring & JD keyword engine", () => {
  it("penalizes passive duty phrasing, buzzwords, and zero metrics while rewarding quantified bullets", () => {
    const weak = evaluateEnglishResume(`
      Hardworking team player who is passionate about technology and detail-oriented.
      Responsible for building frontend features and worked on backend services.
      Helped with bug fixes and assisted in weekly team meetings.
    `);

    const strong = evaluateEnglishResume(`
      Alex Rivera | alex@example.com
      Experience
      Senior Software Engineer, CloudFlow (2022 - Present)
      - Architected a TypeScript and Next.js checkout pipeline that cut p95 latency from 420ms to 115ms across 1.2M monthly users.
      - Automated CI/CD Playwright test suites, reducing production regressions by 64% and saving 14 engineering hours per week.
      - Led migration from legacy REST endpoints to GraphQL, lifting conversion by 8.4% ($410K incremental ARR).
      Skills: TypeScript, React, Next.js, PostgreSQL, Docker, AWS
      Education: B.S. Computer Science, University of Washington
    `);

    expect(strong.totalScore).toBeGreaterThan(weak.totalScore + 25);
    expect(strong.totalScore).toBeGreaterThanOrEqual(80);
    expect(weak.issues.some((i) => i.id === "no-metrics")).toBe(true);
    expect(weak.issues.some((i) => i.id === "weak-openers")).toBe(true);
    expect(weak.issues.some((i) => i.id === "cliches")).toBe(true);
  });

  it("matches curated skills and identifies missing JD keywords", () => {
    const jd = `
      We are hiring a Senior Full-Stack Engineer.
      Requirements:
      - 4+ years with TypeScript, React, Next.js, and Node.js
      - Hands-on experience with PostgreSQL, Redis, Docker, and Kubernetes
      - Experience with Playwright testing and CI/CD pipelines on AWS
    `;
    const resume = `
      Built SaaS products with TypeScript, React, Next.js, Node.js, PostgreSQL, and Docker.
      Deployed services on AWS with GitHub Actions.
    `;
    const match = analyzeEnglishJdMatch(jd, resume);
    expect(match).not.toBeNull();
    expect(match!.matched.map((k) => k.term)).toContain("TypeScript");
    expect(match!.matched.map((k) => k.term)).toContain("PostgreSQL");
    expect(match!.missing.map((k) => k.term)).toContain("Kubernetes");
    expect(match!.missing.map((k) => k.term)).toContain("Playwright");
    expect(match!.coveragePercent).toBeGreaterThan(40);
    expect(match!.coveragePercent).toBeLessThan(90);
  });
});
