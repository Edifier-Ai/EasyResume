#!/usr/bin/env node
import {
  cp,
  lstat,
  mkdir,
  readlink,
  readdir,
  realpath,
  stat,
  symlink,
  unlink,
} from "node:fs/promises";
import { basename, dirname, isAbsolute, relative, resolve } from "node:path";

const projectRoot = resolve(".");
const projectNodeModulesRoot = resolve(projectRoot, "node_modules");
const standaloneRoot = resolve(".next/standalone");
const linkRoots = [
  resolve(standaloneRoot, "node_modules"),
  resolve(standaloneRoot, ".next/node_modules"),
];

function isContained(base, candidate) {
  const pathFromBase = relative(base, candidate);
  return pathFromBase === "" || (!pathFromBase.startsWith("..") && !isAbsolute(pathFromBase));
}

function assertContained(base, candidate, label) {
  if (isContained(base, candidate)) return;
  const pathFromBase = relative(base, candidate);
  throw new Error(`${label} escapes its allowed root: ${pathFromBase}`);
}

async function collectLinks(directory, result = []) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isSymbolicLink()) result.push(path);
    else if (entry.isDirectory()) await collectLinks(path, result);
  }
  return result;
}

async function exists(path) {
  try {
    await lstat(path);
    return true;
  } catch (error) {
    if (error?.code === "ENOENT") return false;
    throw error;
  }
}

async function collectStandaloneLinks() {
  const links = [];
  for (const root of linkRoots) {
    if (await exists(root)) await collectLinks(root, links);
  }
  return links;
}

async function safeSourceTarget(path) {
  assertContained(projectNodeModulesRoot, path, "Standalone source link target");
  const resolved = await realpath(path).catch(() => null);
  if (!resolved) return null;
  assertContained(projectNodeModulesRoot, resolved, "Standalone source link target");
  return resolved;
}

/**
 * Next 16.3 creates traced symlinks without a Windows `dir` type. pnpm's
 * relative directory links then become file symlinks and `server.js` fails with
 * EPERM on first stat. Repair the generated artifact only; source node_modules
 * stays untouched. Missing traced targets are materialized from the matching
 * source path before links are recreated with the correct type.
 */
async function repairWindowsPnpmLinks() {
  if (process.platform !== "win32") return;

  let links;
  while (true) {
    links = await collectStandaloneLinks();
    let materialized = 0;
    for (const linkPath of links) {
      assertContained(standaloneRoot, linkPath, "Standalone link");
      const target = await readlink(linkPath);
      const outputTarget = resolve(dirname(linkPath), target);

      if (!isContained(standaloneRoot, outputTarget)) {
        if (!isAbsolute(target)) {
          throw new Error(
            `Relative standalone link escapes the artifact: ${relative(standaloneRoot, linkPath)}`,
          );
        }
        const sourceTarget = await safeSourceTarget(outputTarget);
        if (!sourceTarget) {
          throw new Error(
            `External standalone link target is missing: ${relative(standaloneRoot, linkPath)}`,
          );
        }
        const sourceStats = await stat(sourceTarget);
        await unlink(linkPath);
        await cp(sourceTarget, linkPath, {
          recursive: sourceStats.isDirectory(),
          force: true,
          dereference: false,
          verbatimSymlinks: true,
        });
        materialized += 1;
        continue;
      }

      assertContained(standaloneRoot, outputTarget, "Standalone link target");
      if (await exists(outputTarget)) continue;

      const sourceTarget = await safeSourceTarget(
        resolve(projectRoot, relative(standaloneRoot, outputTarget)),
      );
      if (!sourceTarget) {
        throw new Error(`Standalone link target is missing: ${relative(standaloneRoot, linkPath)}`);
      }
      const sourceStats = await stat(sourceTarget);
      await mkdir(dirname(outputTarget), { recursive: true });
      await cp(sourceTarget, outputTarget, {
        recursive: sourceStats.isDirectory(),
        force: true,
        dereference: false,
        verbatimSymlinks: true,
      });
      materialized += 1;
    }
    if (materialized === 0) break;
  }

  // Materializing a missing package may introduce additional pnpm links.
  links = await collectStandaloneLinks();
  for (const linkPath of links) {
    assertContained(standaloneRoot, linkPath, "Standalone link");
    const target = await readlink(linkPath);
    const outputTarget = resolve(dirname(linkPath), target);
    assertContained(standaloneRoot, outputTarget, "Standalone link target");
    const targetStats = await stat(outputTarget);
    await unlink(linkPath);
    await symlink(target, linkPath, targetStats.isDirectory() ? "dir" : "file");
  }
}

const skipAppleDouble = (src) => !basename(src).startsWith("._");

await mkdir(".next/standalone/.next", { recursive: true });
await Promise.all([
  cp("public", ".next/standalone/public", {
    recursive: true,
    force: true,
    filter: skipAppleDouble,
  }),
  cp(".next/static", ".next/standalone/.next/static", {
    recursive: true,
    force: true,
    filter: skipAppleDouble,
  }),
]);
await repairWindowsPnpmLinks();

console.log("Standalone artifact prepared: assets copied and pnpm links verified");
