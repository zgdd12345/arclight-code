// @effect-diagnostics nodeBuiltinImport:off
// The standalone launcher and the CLI both validate paths before creating any state.
import { lstatSync, readdirSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { ARCLIGHT_RUNTIME_DIRECTORY } from "./arclightProduct.ts";

function lstatIfPresent(path: string) {
  try {
    return lstatSync(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return undefined;
  }
}

function canonicalExistingAncestor(path: string): string {
  if (lstatIfPresent(path)) return realpathSync(path);
  const parent = dirname(path);
  return parent === path
    ? path
    : join(canonicalExistingAncestor(parent), path.slice(parent.length).replace(/^[\\/]/, ""));
}

export function assertArclightHome(input: string): void {
  const absolute = resolve(input);
  const canonical = canonicalExistingAncestor(absolute);
  const legacyPath = (path: string) => /(?:^|[\\/])\.t3(?:[\\/]|$)/i.test(path);
  if (legacyPath(absolute) || legacyPath(canonical)) {
    throw new Error(
      `Choose a separate Arclight Code data directory and use arclight data import for ${input}.`,
    );
  }
  const legacyVersions = join(canonical, "runtime", "versions");
  if (lstatIfPresent(legacyVersions)?.isDirectory()) {
    for (const version of readdirSync(legacyVersions)) {
      if (
        lstatIfPresent(join(legacyVersions, version, "t3")) ||
        lstatIfPresent(join(legacyVersions, version, "t3.exe"))
      ) {
        throw new Error(`T3 Code owns ${input}. Choose a separate Arclight Code data directory.`);
      }
    }
  }
  for (const relative of [
    "userdata",
    "dev",
    "caches",
    "worktrees",
    "workflows",
    "ssh-launch",
    ARCLIGHT_RUNTIME_DIRECTORY,
    join(ARCLIGHT_RUNTIME_DIRECTORY, "versions"),
  ]) {
    assertManagedPath(join(canonical, relative));
  }
}

export function assertManagedPath(path: string): void {
  if (lstatIfPresent(path)?.isSymbolicLink()) {
    throw new Error(
      `Arclight Code cannot manage the symbolic link ${path}. Choose a separate data directory.`,
    );
  }
}
