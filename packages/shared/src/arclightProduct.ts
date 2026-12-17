import * as Config from "effect/Config";
import * as Option from "effect/Option";

export const ARCLIGHT_REPOSITORY = "zgdd12345/arclight-code";
export const ARCLIGHT_RELEASES_URL = `https://github.com/${ARCLIGHT_REPOSITORY}/releases`;
export const ARCLIGHT_INSTALL_SCRIPT_BASE_URL = `https://raw.githubusercontent.com/${ARCLIGHT_REPOSITORY}/main/scripts/install`;
export const ARCLIGHT_APP_ID = "com.github.zgdd12345.arclightcode";
export const ARCLIGHT_CLI_PACKAGE = "@zgdd12345/arclight-code";
/** Project-owned analytics and diagnostic exports are disabled in Arclight builds. */
export const ARCLIGHT_FIRST_PARTY_TELEMETRY_ENABLED = false;
const ARCLIGHT_HOME_VARIABLE = "ARCLIGHT_HOME";
export const ARCLIGHT_RUNTIME_DIRECTORY = "arclight-runtime";
export const ARCLIGHT_RUNTIME_MARKER = ".arclight-install";
const ARCLIGHT_STATE_NAME = "arclight-code";

export function readArclightHome(env: Readonly<Record<string, string | undefined>>) {
  return env.ARCLIGHT_HOME?.trim() || env.T3CODE_HOME?.trim() || undefined;
}

export const configuredArclightHome = Config.all({
  ARCLIGHT_HOME: Config.String(ARCLIGHT_HOME_VARIABLE).pipe(Config.option),
  T3CODE_HOME: Config.String("T3CODE_HOME").pipe(Config.option),
}).pipe(
  Config.map((env) =>
    Option.fromUndefinedOr(
      readArclightHome({
        ARCLIGHT_HOME: Option.getOrUndefined(env.ARCLIGHT_HOME),
        T3CODE_HOME: Option.getOrUndefined(env.T3CODE_HOME),
      }),
    ),
  ),
);

export function defaultArclightHome(
  join: (first: string, ...parts: string[]) => string,
  platform: NodeJS.Platform,
  userHome: string,
  env: Readonly<Record<string, string | undefined>>,
): string {
  if (platform === "win32") {
    return join(
      env.LOCALAPPDATA?.trim() || join(userHome, "AppData", "Local"),
      ARCLIGHT_STATE_NAME,
    );
  }
  if (platform === "darwin") {
    return join(userHome, "Library", "Application Support", ARCLIGHT_STATE_NAME);
  }
  const stateHome = env.XDG_STATE_HOME?.trim();
  return join(
    stateHome?.startsWith("/") ? stateHome : join(userHome, ".local", "state"),
    ARCLIGHT_STATE_NAME,
  );
}
