import { describe, expect, it } from "vitest";
import { runCheckup } from "@/lib/checkup/engine";
import { getResumeExample } from "@/lib/content/examples";
import { getTemplateDetail } from "@/lib/content/templates";
import {
  SHOWCASE_CASES,
  SHOWCASE_TEMPLATES,
  withTemplateAndAccent,
} from "./showcaseData";

describe("homepage showcase cases", () => {
  it("maps every case to an existing resume example and valid template", () => {
    expect(SHOWCASE_CASES.length).toBeGreaterThanOrEqual(4);
    for (const item of SHOWCASE_CASES) {
      expect(getResumeExample(item.exampleSlug)).toBeDefined();
      expect(getTemplateDetail(item.defaultTemplate)).toBeDefined();
      expect(item.screeningPreview).toHaveLength(5);
    }
    for (const tpl of SHOWCASE_TEMPLATES) {
      expect(getTemplateDetail(tpl.id)).toBeDefined();
    }
  });

  it("scores high on the real local 7-dimension checkup engine", () => {
    for (const item of SHOWCASE_CASES) {
      const lowRiskVariant = withTemplateAndAccent(item.resume, "classic", item.defaultAccent);
      const report = runCheckup(lowRiskVariant);
      expect(
        report.total,
        `${item.id} (${item.candidateName}) checkup total=${report.total}, issues=${report.dimensions
          .flatMap((d) => d.issues)
          .map((i) => `${i.dimension}:${i.message}`)
          .join(" | ")}`
      ).toBeGreaterThanOrEqual(88);
    }
  });
});
