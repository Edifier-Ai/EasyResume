import { describe, expect, it } from "vitest";
import { buildBackupPayload, parseBackup } from "./backup";
import { createResume } from "./schema";

describe("credential-free backups", () => {
  it("removes the GitHub token without mutating the live resume", () => {
    const resume = createResume();
    resume.basics.githubKey = "github_pat_secret";

    const backup = buildBackupPayload({
      resumes: [resume],
      reports: [],
      shares: [
        {
          code: "public-code",
          resumeId: resume.id,
          reportKey: "report-1",
          createdAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
        },
      ],
    });

    expect(backup.credentialsExcluded).toBe(true);
    expect(backup.sharePointersExcluded).toBe(true);
    expect(backup.shares).toEqual([]);
    expect(backup.resumes[0].basics.githubKey).toBe("");
    expect(resume.basics.githubKey).toBe("github_pat_secret");
  });

  it("rejects an unversioned full-backup envelope", () => {
    expect(parseBackup({ resumes: [] })).toBeNull();
  });

  it("accepts a legacy single-resume export but strips credentials", () => {
    const resume = createResume();
    resume.basics.githubKey = "legacy-secret";

    const parsed = parseBackup({ resume });

    expect(parsed?.resumes).toHaveLength(1);
    expect(parsed?.resumes[0].basics.githubKey).toBe("");
  });

  it("ignores share pointers from older versioned backups", () => {
    const parsed = parseBackup({
      $schema: "https://resume.esaylab.com/schema/backup-v1.json",
      app: "easy-resume",
      version: 1,
      resumes: [],
      reports: [],
      shares: [
        {
          code: "legacy-code",
          resumeId: "resume-1",
          reportKey: "report-1",
          createdAt: "2026-01-01T00:00:00.000Z",
          expiresAt: "2026-02-01T00:00:00.000Z",
        },
      ],
    });

    expect(parsed?.shares).toEqual([]);
  });
});
