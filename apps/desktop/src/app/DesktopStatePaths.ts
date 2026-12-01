import { defaultArclightHome } from "@t3tools/shared/arclightProduct";
import * as Option from "effect/Option";

export type JoinPath = (first: string, ...segments: string[]) => string;

function normalizeConfiguredBaseDir(t3Home: Option.Option<string>): Option.Option<string> {
  if (Option.isNone(t3Home)) {
    return Option.none();
  }
  const trimmed = t3Home.value.trim();
  return trimmed.length > 0 ? Option.some(trimmed) : Option.none();
}

export function resolveDesktopBaseDir(input: {
  readonly homeDirectory: string;
  readonly platform: NodeJS.Platform;
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly joinPath: JoinPath;
  readonly t3Home: Option.Option<string>;
}): string {
  const configured = Option.getOrUndefined(normalizeConfiguredBaseDir(input.t3Home));
  if (configured === "~") return input.homeDirectory;
  if (configured?.startsWith("~/") || configured?.startsWith("~\\")) {
    return input.joinPath(input.homeDirectory, configured.slice(2));
  }
  return configured ?? defaultArclightHome(input.joinPath, input.platform, input.homeDirectory, input.env);
}

export function resolveDesktopStateDir(input: {
  readonly baseDir: string;
  readonly isDevelopment: boolean;
  readonly joinPath: JoinPath;
  readonly t3Home: Option.Option<string>;
}): string {
  const useDevSubdir =
    input.isDevelopment && Option.isNone(normalizeConfiguredBaseDir(input.t3Home));
  return input.joinPath(input.baseDir, useDevSubdir ? "dev" : "userdata");
}
