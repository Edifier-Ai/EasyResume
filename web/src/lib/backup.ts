import type { LocalShareRecord, Resume, ScreeningReport } from "./types";

export const BACKUP_SCHEMA = "https://resume.esaylab.com/schema/backup-v1.json";
export const BACKUP_VERSION = 1;

export interface ParsedBackup {
  resumes: Resume[];
  reports: ScreeningReport[];
  shares: LocalShareRecord[];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}

/** Portable backups intentionally never contain credentials. */
export function redactResumeSecrets(resume: Resume): Resume {
  const copy = structuredClone(resume);
  copy.basics = { ...copy.basics, githubKey: "" };
  return copy;
}

export function buildBackupPayload(input: ParsedBackup) {
  return {
    $schema: BACKUP_SCHEMA,
    app: "easy-resume" as const,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    resumes: input.resumes.map(redactResumeSecrets),
    reports: input.reports,
    // Keep the field for backup-v1 compatibility, but never export local share
    // pointers: revocation authority lives in a non-portable HttpOnly cookie.
    shares: [] as LocalShareRecord[],
    credentialsExcluded: true,
    sharePointersExcluded: true,
  };
}

export function isFullBackupEnvelope(raw: unknown): boolean {
  return isObject(raw) && "resumes" in raw;
}

/**
 * Full backups must match the versioned envelope. A single editor export remains
 * backwards compatible, but credentials are stripped before it enters storage.
 */
export function parseBackup(raw: unknown): ParsedBackup | null {
  if (!isObject(raw)) return null;

  if (isFullBackupEnvelope(raw)) {
    if (
      raw.$schema !== BACKUP_SCHEMA ||
      raw.app !== "easy-resume" ||
      raw.version !== BACKUP_VERSION ||
      !Array.isArray(raw.resumes)
    ) {
      return null;
    }
    return {
      resumes: raw.resumes.filter(isObject).map((resume) =>
        redactResumeSecrets(resume as unknown as Resume)
      ),
      reports: (Array.isArray(raw.reports) ? raw.reports.filter(isObject) : []) as unknown as ScreeningReport[],
      // Legacy backup-v1 files may contain public codes, but importing those on
      // another browser creates records that cannot be revoked there.
      shares: [],
    };
  }

  const inner = isObject(raw.resume) ? raw.resume : raw;
  if (!isObject(inner.basics) || !Array.isArray(inner.sections)) return null;
  return {
    resumes: [redactResumeSecrets(inner as unknown as Resume)],
    reports: [],
    shares: [],
  };
}
