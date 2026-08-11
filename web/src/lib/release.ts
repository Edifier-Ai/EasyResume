export interface ReleaseInfo {
  sha: string;
  builtAt: string;
  /** True means the artifact contained changes not represented by `sha`. */
  dirty: boolean;
}

export function getReleaseInfo(): ReleaseInfo {
  return {
    sha: process.env.EASY_RESUME_RELEASE_SHA ?? "unknown",
    builtAt: process.env.EASY_RESUME_BUILT_AT ?? "unknown",
    dirty: process.env.EASY_RESUME_RELEASE_DIRTY !== "false",
  };
}
