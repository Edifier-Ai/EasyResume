import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import config from "@/lib/checkup/config.json";
import { DIMENSION_LABELS } from "@/lib/checkup/engine";

const APP_DIR = join(process.cwd(), "src/app");
const COMPONENTS_DIR = join(process.cwd(), "src/components");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (name.startsWith("._")) return [];
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.vitest\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("public checkup copy", () => {
  it("describes the same number of dimensions as the scoring config", () => {
    const weights = Object.keys(config.weights);
    expect(weights).toHaveLength(7);
    expect(Object.keys(DIMENSION_LABELS).sort()).toEqual([...weights].sort());
  });

  it("never advertises the retired five-dimension model", () => {
    const offenders = [...sourceFiles(APP_DIR), ...sourceFiles(COMPONENTS_DIR)]
      .filter((path) => /五维|五个维度|5 ?维/.test(readFileSync(path, "utf8")))
      .map((path) => relative(process.cwd(), path));
    expect(offenders).toEqual([]);
  });
});
