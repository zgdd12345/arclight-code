import {
  LegacyT3SettingsImportError,
  type LegacyT3SettingsImportInput,
  type LegacyT3SettingsImportResult,
  type LegacyT3SettingsInspectResult,
  type LegacyT3SettingsInspectStatus,
  type ServerSettingsError,
  type ServerSettingsPatch,
} from "@t3tools/contracts";
import * as HostProcess from "@t3tools/shared/HostProcess";
import {
  parsePortableEnvironmentSettingsJson,
  preparePortableSettingsPatchForTarget,
} from "@t3tools/shared/portableSettings";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as ServerConfig from "./config.ts";
import { expandHomePath } from "./os-jank.ts";
import * as ServerSettings from "./serverSettings.ts";

const MAX_LEGACY_SETTINGS_BYTES = 5 * 1024 * 1024;

type PreparedLegacyImport =
  | {
      readonly status: "ready";
      readonly defaultSourcePath: string;
      readonly sourcePath: string;
      readonly patch: ServerSettingsPatch;
      readonly portableKeys: ReadonlyArray<string>;
      readonly skippedManagedKeys: ReadonlyArray<string>;
      readonly skippedUnavailableModelKeys: ReadonlyArray<string>;
      readonly ignoredKeys: ReadonlyArray<string>;
      readonly invalidKeys: ReadonlyArray<string>;
    }
  | {
      readonly status: Exclude<LegacyT3SettingsInspectStatus, "ready">;
      readonly defaultSourcePath: string;
      readonly sourcePath: string;
      readonly portableKeys: ReadonlyArray<string>;
      readonly skippedManagedKeys: ReadonlyArray<string>;
      readonly skippedUnavailableModelKeys: ReadonlyArray<string>;
      readonly ignoredKeys: ReadonlyArray<string>;
      readonly invalidKeys: ReadonlyArray<string>;
      readonly cause?: unknown;
    };

export class LegacyT3SettingsImport extends Context.Service<
  LegacyT3SettingsImport,
  {
    readonly inspect: (
      input: LegacyT3SettingsImportInput,
    ) => Effect.Effect<LegacyT3SettingsInspectResult, ServerSettingsError>;
    readonly importSettings: (
      input: LegacyT3SettingsImportInput,
    ) => Effect.Effect<
      LegacyT3SettingsImportResult,
      LegacyT3SettingsImportError | ServerSettingsError
    >;
  }
>()("@zgdd12345/arclight-code/legacyT3SettingsImport") {}

const make = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const config = yield* ServerConfig.ServerConfig;
  const serverSettings = yield* ServerSettings.ServerSettingsService;
  const homeDirectory = yield* HostProcess.HomeDirectory;

  const defaultSourcePath = path.join(homeDirectory, ".t3", "userdata", "settings.json");

  const isSymlink = (targetPath: string) =>
    fs.readLink(targetPath).pipe(
      Effect.as(true),
      Effect.orElseSucceed(() => false),
    );

  const canonicalOrResolved = (targetPath: string) =>
    fs.realPath(targetPath).pipe(Effect.orElseSucceed(() => path.resolve(targetPath)));

  const resolveCandidateFilePath = Effect.fnUntraced(function* (rawInput: string | undefined) {
    if (rawInput === undefined) return defaultSourcePath;
    const expanded = yield* expandHomePath(rawInput).pipe(
      Effect.provideService(Path.Path, path),
      Effect.provideService(HostProcess.HomeDirectory, homeDirectory),
    );
    const resolved = path.resolve(expanded);
    if (yield* isSymlink(resolved)) {
      return resolved;
    }
    const stat = yield* fs.stat(resolved).pipe(Effect.option);
    if (Option.isSome(stat) && stat.value.type === "Directory") {
      const directSettings = path.join(resolved, "settings.json");
      if (
        (yield* isSymlink(directSettings)) ||
        Option.isSome(yield* fs.stat(directSettings).pipe(Effect.option))
      ) {
        return directSettings;
      }
      const userdataSettings = path.join(resolved, "userdata", "settings.json");
      if (
        (yield* isSymlink(userdataSettings)) ||
        Option.isSome(yield* fs.stat(userdataSettings).pipe(Effect.option))
      ) {
        return userdataSettings;
      }
      return directSettings;
    }
    return resolved;
  });

  const analyze = Effect.fn("LegacyT3SettingsImport.analyze")(function* (
    input: LegacyT3SettingsImportInput,
  ): Effect.fn.Return<PreparedLegacyImport, ServerSettingsError> {
    const sourcePath = yield* resolveCandidateFilePath(input.sourcePath);
    const empty = {
      defaultSourcePath,
      sourcePath,
      portableKeys: [] as ReadonlyArray<string>,
      skippedManagedKeys: [] as ReadonlyArray<string>,
      skippedUnavailableModelKeys: [] as ReadonlyArray<string>,
      ignoredKeys: [] as ReadonlyArray<string>,
      invalidKeys: [] as ReadonlyArray<string>,
    };

    if (yield* isSymlink(sourcePath)) {
      return { ...empty, status: "symlink-not-allowed" };
    }

    const statResult = yield* fs.stat(sourcePath).pipe(
      Effect.map((info) => ({ _tag: "ok" as const, info })),
      Effect.catch((error) =>
        Effect.succeed({
          _tag: "error" as const,
          notFound: error._tag === "PlatformError" && error.reason._tag === "NotFound",
          error,
        }),
      ),
    );
    if (statResult._tag === "error") {
      return {
        ...empty,
        status: statResult.notFound ? "not-found" : "not-readable",
        cause: statResult.error,
      };
    }
    if (statResult.info.type !== "File") {
      return { ...empty, status: "not-readable" };
    }

    const [canonicalSource, canonicalCurrent] = yield* Effect.all([
      canonicalOrResolved(sourcePath),
      canonicalOrResolved(config.settingsPath),
    ]);
    if (canonicalSource === canonicalCurrent) {
      return { ...empty, status: "same-file" };
    }

    if (Number(statResult.info.size) > MAX_LEGACY_SETTINGS_BYTES) {
      return { ...empty, status: "file-too-large" };
    }

    const rawResult = yield* fs.readFileString(sourcePath).pipe(
      Effect.map((content) => ({ _tag: "ok" as const, content })),
      Effect.catch((error) => Effect.succeed({ _tag: "error" as const, error })),
    );
    if (rawResult._tag === "error") {
      return { ...empty, status: "not-readable", cause: rawResult.error };
    }

    const parsed = parsePortableEnvironmentSettingsJson(rawResult.content);
    if (Option.isNone(parsed)) {
      return { ...empty, status: "invalid-json" };
    }

    const currentSettings = yield* serverSettings.getSettings;
    const prepared = preparePortableSettingsPatchForTarget(parsed.value.patch, {
      targetSettings: currentSettings,
      targetManagedPolicy: serverSettings.managedPolicy,
    });

    if (prepared.appliedKeys.length === 0) {
      return {
        defaultSourcePath,
        sourcePath,
        status: "no-portable-settings",
        portableKeys: [],
        skippedManagedKeys: prepared.skippedManagedKeys,
        skippedUnavailableModelKeys: prepared.skippedUnavailableModelKeys,
        ignoredKeys: parsed.value.ignoredKeys,
        invalidKeys: parsed.value.invalidKeys,
      };
    }

    return {
      status: "ready",
      defaultSourcePath,
      sourcePath,
      patch: prepared.patch,
      portableKeys: prepared.appliedKeys,
      skippedManagedKeys: prepared.skippedManagedKeys,
      skippedUnavailableModelKeys: prepared.skippedUnavailableModelKeys,
      ignoredKeys: parsed.value.ignoredKeys,
      invalidKeys: parsed.value.invalidKeys,
    };
  });

  const inspect: LegacyT3SettingsImport["Service"]["inspect"] = Effect.fn(
    "LegacyT3SettingsImport.inspect",
  )(function* (input) {
    const analysis = yield* analyze(input);
    return {
      status: analysis.status,
      defaultSourcePath: analysis.defaultSourcePath,
      sourcePath: analysis.sourcePath,
      portableKeys: analysis.portableKeys,
      skippedManagedKeys: analysis.skippedManagedKeys,
      skippedUnavailableModelKeys: analysis.skippedUnavailableModelKeys,
      ignoredKeys: analysis.ignoredKeys,
      invalidKeys: analysis.invalidKeys,
    };
  });

  const importSettings: LegacyT3SettingsImport["Service"]["importSettings"] = Effect.fn(
    "LegacyT3SettingsImport.importSettings",
  )(function* (input) {
    const analysis = yield* analyze(input);
    if (analysis.status !== "ready") {
      return yield* new LegacyT3SettingsImportError({
        sourcePath: analysis.sourcePath,
        reason: analysis.status,
        ...(analysis.cause === undefined ? {} : { cause: analysis.cause }),
      });
    }
    const settings = yield* serverSettings.updateSettings(analysis.patch);
    return {
      sourcePath: analysis.sourcePath,
      appliedKeys: analysis.portableKeys,
      skippedManagedKeys: analysis.skippedManagedKeys,
      skippedUnavailableModelKeys: analysis.skippedUnavailableModelKeys,
      ignoredKeys: analysis.ignoredKeys,
      invalidKeys: analysis.invalidKeys,
      settings,
    };
  });

  return LegacyT3SettingsImport.of({ inspect, importSettings });
});

export const layer = Layer.effect(LegacyT3SettingsImport, make);
