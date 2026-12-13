import packageJson from "../../package.json";

export interface ReleaseInfo {
  version: string;
  sha: string;
  builtAt: string;
  /** True means the artifact contained changes not represented by `sha`. */
  dirty: boolean;
}

export function getReleaseInfo(): ReleaseInfo {
  return {
    version: process.env.EASY_RESUME_VERSION ?? packageJson.version,
    sha: process.env.EASY_RESUME_RELEASE_SHA ?? "unknown",
    builtAt: process.env.EASY_RESUME_BUILT_AT ?? "unknown",
    dirty: process.env.EASY_RESUME_RELEASE_DIRTY !== "false",
  };
}
