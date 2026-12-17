import {
  globalIdleCompaction,
  idleCompactionPatch,
  isManagedDriverAllowed,
  isManagedSettingPath,
  managedRuntimeModeDenial,
  ModelSelection,
  ProviderDriverKind,
  ResponseStreamingMode,
  ServerSettings,
  ServerSettingsPatch,
  type IdleCompactionMode,
  type ManagedPolicySummary,
} from "@t3tools/contracts";
import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as SchemaTransformation from "effect/SchemaTransformation";
import { isModelSelectionProviderEnabled } from "./serverSettings.ts";

export const PORTABLE_SETTINGS_FORMAT = "arclight-environment-preferences" as const;
export const PORTABLE_SETTINGS_SCHEMA_VERSION = 1 as const;

/**
 * Explicitly whitelisted portable environment preferences.
 * Excludes secrets, provider/MCP/source-control credentials, host paths, project-ID overrides,
 * host-executed scripts, access controls, destructive cleanup rules, and auto-resume toggles.
 */
export const PORTABLE_SERVER_SETTING_KEYS = [
  "favorites",
  "providerModelPreferences",
  "defaultModelSelection",
  "fallbackModelSelection",
  "textGenerationModelSelection",
  "sourceControlWriterModelSelection",
  "reviewGuideModelSelection",
  "speechPostProcessingModelSelection",
  "responseStreamingMode",
  "defaultRuntimeMode",
  "sidebarAutoSettleAfterDays",
  "idleCompaction",
  "sidebarAutoSettleKeepPullRequests",
  "sidebarAutoSettleOnMerge",
  "snoozeLimitedThreads",
  "snoozePresets",
  "hiddenThreadTags",
  "hideTaggedThreads",
  "promptSuggestionsEnabled",
  "threadTitleInstructions",
  "defaultThreadEnvMode",
  "newWorktreesStartFromOrigin",
  "worktreeSubmodules",
  "defaultAutoPull",
  "ghqCloneLayout",
  "branchNamingMode",
  "branchNamePrefix",
  "branchNameInstructions",
  "removeAgentCreditsOnMerge",
  "sourceControlWritingStyle",
  "reviewGuidesEnabled",
  "reviewGuideInstructions",
  "pullRequestMergeMethod",
  "enableProviderUpdateChecks",
  "keepAwakeWhileAgentsWork",
  "backgroundActivity",
  "backgroundActivityProfile",
  "automaticGitFetchInterval",
  "providerHealthRefreshInterval",
  "speechModelId",
  "speechAcceleration",
  "speechModelUnloadTimeout",
  "speechProjectCustomWords",
  "usageHistoryRetentionDays",
  "usagePriceOverrides",
  "usageModelAliases",
  "disabledSkills",
] as const satisfies ReadonlyArray<keyof ServerSettings & keyof ServerSettingsPatch>;

export type PortableServerSettingKey = (typeof PORTABLE_SERVER_SETTING_KEYS)[number];

const MODEL_SELECTION_PORTABLE_KEYS = new Set<PortableServerSettingKey>([
  "defaultModelSelection",
  "fallbackModelSelection",
  "textGenerationModelSelection",
  "sourceControlWriterModelSelection",
  "reviewGuideModelSelection",
  "speechPostProcessingModelSelection",
]);

const PORTABLE_KEY_SET = new Set<string>(PORTABLE_SERVER_SETTING_KEYS);

const PersistedResponseStreamingMode = Schema.Union([
  ResponseStreamingMode,
  Schema.Literal("token"),
]).pipe(
  Schema.decodeTo(
    ResponseStreamingMode,
    SchemaTransformation.transform({
      decode: (mode): ResponseStreamingMode => (mode === "token" ? "paragraph" : mode),
      encode: (mode) => mode,
    }),
  ),
);

const portablePatchFields = Object.fromEntries(
  PORTABLE_SERVER_SETTING_KEYS.map((key) => {
    if (key === "responseStreamingMode") {
      return [key, Schema.optionalKey(PersistedResponseStreamingMode)];
    }
    if (key === "textGenerationModelSelection") {
      return [key, Schema.optionalKey(ModelSelection)];
    }
    return [key, ServerSettingsPatch.fields[key]];
  }),
) as {
  readonly [K in PortableServerSettingKey]: (typeof ServerSettingsPatch.fields)[K];
};

const PortableServerSettingsPatchSchema = Schema.Struct(portablePatchFields);
const encodePortablePatch = Schema.encodeSync(PortableServerSettingsPatchSchema);

const fieldDecoders = new Map<PortableServerSettingKey, (value: unknown) => Option.Option<unknown>>(
  PORTABLE_SERVER_SETTING_KEYS.map((key) => {
    const fieldSchema = portablePatchFields[key];
    const single = Schema.Struct({ [key]: fieldSchema });
    const decode = Schema.decodeUnknownOption(single);
    return [
      key,
      (value: unknown) =>
        decode({ [key]: value }).pipe(
          Option.map((decoded) => (decoded as Record<string, unknown>)[key]),
        ),
    ];
  }),
);

const decodeLegacyCompactIdleThreads = Schema.decodeUnknownOption(
  Schema.Struct({ compactIdleThreads: ServerSettingsPatch.fields.compactIdleThreads }),
);

export type PortableSettingsSourceFormat = typeof PORTABLE_SETTINGS_FORMAT | "raw-settings";

export interface PortableEnvironmentSettingsBundle {
  readonly format: typeof PORTABLE_SETTINGS_FORMAT;
  readonly schemaVersion: typeof PORTABLE_SETTINGS_SCHEMA_VERSION;
  readonly exportedAt: string;
  readonly sourceEnvironmentLabel?: string;
  readonly preferences: Readonly<Record<string, unknown>>;
}

export interface ParsedPortableEnvironmentSettings {
  readonly format: PortableSettingsSourceFormat;
  readonly sourceEnvironmentLabel?: string;
  readonly patch: ServerSettingsPatch;
  readonly portableKeys: ReadonlyArray<PortableServerSettingKey>;
  readonly ignoredKeys: ReadonlyArray<string>;
  readonly invalidKeys: ReadonlyArray<PortableServerSettingKey>;
}

export interface PreparedPortableSettingsPatch {
  readonly patch: ServerSettingsPatch;
  readonly appliedKeys: ReadonlyArray<PortableServerSettingKey>;
  readonly skippedManagedKeys: ReadonlyArray<PortableServerSettingKey>;
  readonly skippedUnavailableModelKeys: ReadonlyArray<PortableServerSettingKey>;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function extractPortableServerSettings(settings: ServerSettings): ServerSettingsPatch {
  const patch: Record<string, unknown> = {};
  for (const key of PORTABLE_SERVER_SETTING_KEYS) {
    if (key === "idleCompaction") {
      patch.idleCompaction = globalIdleCompaction(settings);
      continue;
    }
    const value = settings[key];
    // Null favorites/providerModelPreferences mean "unmigrated"; omit so target choices stay intact.
    if (
      (key === "favorites" || key === "providerModelPreferences") &&
      (value === null || value === undefined)
    ) {
      continue;
    }
    if (value !== undefined) {
      patch[key] = value;
    }
  }
  return patch as ServerSettingsPatch;
}

export function serializePortableEnvironmentSettings(
  settings: ServerSettings,
  options?: {
    readonly sourceEnvironmentLabel?: string;
    readonly exportedAt?: string;
  },
): string {
  const patch = extractPortableServerSettings(settings);
  const encodedPreferences = encodePortablePatch(patch) as Record<string, unknown>;
  const bundle: PortableEnvironmentSettingsBundle = {
    format: PORTABLE_SETTINGS_FORMAT,
    schemaVersion: PORTABLE_SETTINGS_SCHEMA_VERSION,
    exportedAt: options?.exportedAt ?? DateTime.formatIso(DateTime.nowUnsafe()),
    ...(options?.sourceEnvironmentLabel
      ? { sourceEnvironmentLabel: options.sourceEnvironmentLabel }
      : {}),
    preferences: encodedPreferences,
  };
  return `${JSON.stringify(bundle, null, 2)}\n`;
}

function parsePortableEnvironmentSettingsObject(
  input: unknown,
): Option.Option<ParsedPortableEnvironmentSettings> {
  if (!isPlainRecord(input)) return Option.none();

  let format: PortableSettingsSourceFormat = "raw-settings";
  let sourceEnvironmentLabel: string | undefined;
  let sourceRecord: Record<string, unknown> = input;

  if (input.format === PORTABLE_SETTINGS_FORMAT) {
    if (input.schemaVersion !== PORTABLE_SETTINGS_SCHEMA_VERSION) {
      return Option.none();
    }
    if (!isPlainRecord(input.preferences)) {
      return Option.none();
    }
    format = PORTABLE_SETTINGS_FORMAT;
    if (typeof input.sourceEnvironmentLabel === "string" && input.sourceEnvironmentLabel.trim()) {
      sourceEnvironmentLabel = input.sourceEnvironmentLabel.trim();
    }
    sourceRecord = input.preferences;
  }

  const patch: Record<string, unknown> = {};
  const portableKeys: PortableServerSettingKey[] = [];
  const ignoredKeys: string[] = [];
  const invalidKeys: PortableServerSettingKey[] = [];

  for (const key of PORTABLE_SERVER_SETTING_KEYS) {
    if (!Object.hasOwn(sourceRecord, key)) continue;
    const rawValue = sourceRecord[key];
    if (rawValue === undefined) continue;
    if ((key === "favorites" || key === "providerModelPreferences") && rawValue === null) {
      continue;
    }
    const decoder = fieldDecoders.get(key);
    const decoded = decoder ? decoder(rawValue) : Option.none();
    if (Option.isSome(decoded)) {
      patch[key] = decoded.value;
      portableKeys.push(key);
    } else {
      invalidKeys.push(key);
    }
  }

  if (
    !Object.hasOwn(patch, "idleCompaction") &&
    Object.hasOwn(sourceRecord, "compactIdleThreads") &&
    sourceRecord.compactIdleThreads !== undefined
  ) {
    const decodedLegacy = decodeLegacyCompactIdleThreads({
      compactIdleThreads: sourceRecord.compactIdleThreads,
    });
    if (Option.isSome(decodedLegacy) && decodedLegacy.value.compactIdleThreads !== undefined) {
      patch.idleCompaction = globalIdleCompaction({
        compactIdleThreads: decodedLegacy.value.compactIdleThreads,
      });
      portableKeys.push("idleCompaction");
    } else {
      invalidKeys.push("idleCompaction");
    }
  }

  for (const key of Object.keys(sourceRecord)) {
    if (PORTABLE_KEY_SET.has(key)) continue;
    if (key === "compactIdleThreads") continue;
    ignoredKeys.push(key);
  }

  return Option.some({
    format,
    ...(sourceEnvironmentLabel ? { sourceEnvironmentLabel } : {}),
    patch: patch as ServerSettingsPatch,
    portableKeys,
    ignoredKeys,
    invalidKeys,
  });
}

export function parsePortableEnvironmentSettingsJson(
  raw: string,
): Option.Option<ParsedPortableEnvironmentSettings> {
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsePortableEnvironmentSettingsObject(parsed);
  } catch {
    return Option.none();
  }
}

function isModelSelectionCompatibleWithTarget(
  selection: ModelSelection,
  targetSettings: ServerSettings,
  sourceSettings: ServerSettings | undefined,
  targetManagedPolicy: ManagedPolicySummary | undefined,
): boolean {
  const sourceDriver =
    sourceSettings?.providerInstances[selection.instanceId]?.driver ??
    ProviderDriverKind.make(selection.instanceId);
  const targetDriver =
    targetSettings.providerInstances[selection.instanceId]?.driver ??
    ProviderDriverKind.make(selection.instanceId);
  if (sourceSettings !== undefined && sourceDriver !== targetDriver) {
    return false;
  }
  if (!isManagedDriverAllowed(targetManagedPolicy, targetDriver)) {
    return false;
  }
  return isModelSelectionProviderEnabled(targetSettings, selection);
}

export function preparePortableSettingsPatchForTarget(
  portablePatch: ServerSettingsPatch,
  options: {
    readonly targetSettings: ServerSettings;
    readonly sourceSettings?: ServerSettings | undefined;
    readonly targetManagedPolicy?: ManagedPolicySummary | undefined;
  },
): PreparedPortableSettingsPatch {
  const { targetSettings, sourceSettings, targetManagedPolicy } = options;
  const nextPatch: Record<string, unknown> = {};
  const appliedKeys: PortableServerSettingKey[] = [];
  const skippedManagedKeys: PortableServerSettingKey[] = [];
  const skippedUnavailableModelKeys: PortableServerSettingKey[] = [];

  for (const key of PORTABLE_SERVER_SETTING_KEYS) {
    if (!Object.hasOwn(portablePatch, key)) continue;
    const value = portablePatch[key];
    if (value === undefined) continue;

    if (
      isManagedSettingPath(targetManagedPolicy, key) ||
      (key === "idleCompaction" && isManagedSettingPath(targetManagedPolicy, "compactIdleThreads"))
    ) {
      skippedManagedKeys.push(key);
      continue;
    }

    if (
      key === "defaultRuntimeMode" &&
      typeof value === "string" &&
      managedRuntimeModeDenial(
        targetManagedPolicy,
        value as ServerSettings["defaultRuntimeMode"],
      ) !== undefined
    ) {
      skippedManagedKeys.push(key);
      continue;
    }

    if (MODEL_SELECTION_PORTABLE_KEYS.has(key) && value !== null) {
      const selection = value as ModelSelection;
      if (
        !isModelSelectionCompatibleWithTarget(
          selection,
          targetSettings,
          sourceSettings,
          targetManagedPolicy,
        )
      ) {
        skippedUnavailableModelKeys.push(key);
        continue;
      }
    }

    if (key === "idleCompaction") {
      Object.assign(nextPatch, idleCompactionPatch(targetSettings, value as IdleCompactionMode));
      appliedKeys.push(key);
      continue;
    }

    nextPatch[key] = value;
    appliedKeys.push(key);
  }

  return {
    patch: nextPatch as ServerSettingsPatch,
    appliedKeys,
    skippedManagedKeys,
    skippedUnavailableModelKeys,
  };
}
