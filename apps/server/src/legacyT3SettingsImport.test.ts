import * as NodeServices from "@effect/platform-node/NodeServices";
import {
  DEFAULT_SERVER_SETTINGS,
  ProviderDriverKind,
  ProviderInstanceId,
  type ManagedPolicySummary,
} from "@t3tools/contracts";
import * as HostProcess from "@t3tools/shared/HostProcess";
import { it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import { describe, expect } from "vite-plus/test";

import * as ServerConfig from "./config.ts";
import * as LegacyT3SettingsImport from "./legacyT3SettingsImport.ts";
import * as ServerSettings from "./serverSettings.ts";

const makeTestLayer = (homeDir: string, baseDir: string, managedPolicy?: ManagedPolicySummary) => {
  const settingsLayer = ServerSettings.ServerSettingsService.layerTest({}, managedPolicy);
  const configLayer = ServerConfig.ServerConfig.layerTest(baseDir, baseDir);
  return LegacyT3SettingsImport.layer.pipe(
    Layer.provideMerge(settingsLayer),
    Layer.provideMerge(configLayer),
    Layer.provide(Layer.succeed(HostProcess.HomeDirectory, homeDir)),
  );
};

it.layer(NodeServices.layer)("LegacyT3SettingsImport", (it) => {
  describe("inspect and importSettings", () => {
    it.effect(
      "inspects and imports portable settings from the default ~/.t3/userdata/settings.json without modifying the legacy file",
      () =>
        Effect.gen(function* () {
          const fs = yield* FileSystem.FileSystem;
          const path = yield* Path.Path;
          const root = yield* fs.makeTempDirectoryScoped();
          const homeDir = path.join(root, "home");
          const arclightDir = path.join(root, "arclight");
          const legacyDir = path.join(homeDir, ".t3", "userdata");
          const legacySettingsPath = path.join(legacyDir, "settings.json");

          yield* fs.makeDirectory(legacyDir, { recursive: true });
          const legacyContents = JSON.stringify({
            responseStreamingMode: "token",
            defaultThreadEnvMode: "worktree",
            worktreeSubmodules: "top-level",
            branchNamePrefix: "legacy-arc",
            worktreesDirectory: "/should/not/import",
            continueThreadsAfterServerUpdate: true,
            cloudSpeechCredentials: { openai: "sk-secret" },
          });
          yield* fs.writeFileString(legacySettingsPath, legacyContents);

          const testLayer = makeTestLayer(homeDir, arclightDir);
          const { inspected, imported, saved } = yield* Effect.gen(function* () {
            const service = yield* LegacyT3SettingsImport.LegacyT3SettingsImport;
            const settingsService = yield* ServerSettings.ServerSettingsService;
            const inspected = yield* service.inspect({});
            const imported = yield* service.importSettings({});
            const saved = yield* settingsService.getSettings;
            return { inspected, imported, saved };
          }).pipe(Effect.provide(testLayer));

          expect(inspected.status).toBe("ready");
          expect(inspected.sourcePath).toBe(legacySettingsPath);
          expect(inspected.portableKeys).toEqual(
            expect.arrayContaining([
              "responseStreamingMode",
              "defaultThreadEnvMode",
              "worktreeSubmodules",
              "branchNamePrefix",
            ]),
          );
          expect(inspected.ignoredKeys).toEqual(
            expect.arrayContaining([
              "worktreesDirectory",
              "continueThreadsAfterServerUpdate",
              "cloudSpeechCredentials",
            ]),
          );

          expect(imported.appliedKeys).toEqual(inspected.portableKeys);
          expect(saved.responseStreamingMode).toBe("paragraph");
          expect(saved.defaultThreadEnvMode).toBe("worktree");
          expect(saved.worktreeSubmodules).toBe("top-level");
          expect(saved.branchNamePrefix).toBe("legacy-arc");
          expect(saved.worktreesDirectory).toBe(DEFAULT_SERVER_SETTINGS.worktreesDirectory);
          expect(saved.cloudSpeechCredentials).toEqual(
            DEFAULT_SERVER_SETTINGS.cloudSpeechCredentials,
          );
          // Source file must remain completely untouched.
          expect(yield* fs.readFileString(legacySettingsPath)).toBe(legacyContents);
        }),
    );

    it.effect("resolves directory paths (~/.t3 and ~/.t3/userdata) and skips locked settings", () =>
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem;
        const path = yield* Path.Path;
        const root = yield* fs.makeTempDirectoryScoped();
        const homeDir = path.join(root, "home");
        const arclightDir = path.join(root, "arclight");
        const customT3Root = path.join(root, "custom-t3");
        const legacyUserdata = path.join(customT3Root, "userdata");
        const legacyFile = path.join(legacyUserdata, "settings.json");

        yield* fs.makeDirectory(legacyUserdata, { recursive: true });
        yield* fs.writeFileString(
          legacyFile,
          JSON.stringify({
            branchNamePrefix: "custom",
            enableProviderUpdateChecks: false,
            defaultModelSelection: {
              instanceId: ProviderInstanceId.make("missing-instance"),
              model: "missing-model",
            },
          }),
        );

        const policy: ManagedPolicySummary = {
          organization: "Acme",
          lockedSettings: ["enableProviderUpdateChecks"],
          limits: {
            providers: {
              allowedDrivers: [ProviderDriverKind.make("codex")],
            },
          },
        };
        const testLayer = makeTestLayer(homeDir, arclightDir, policy);
        const inspected = yield* Effect.gen(function* () {
          const service = yield* LegacyT3SettingsImport.LegacyT3SettingsImport;
          return yield* service.inspect({ sourcePath: customT3Root });
        }).pipe(Effect.provide(testLayer));

        expect(inspected.status).toBe("ready");
        expect(inspected.sourcePath).toBe(legacyFile);
        expect(inspected.portableKeys).toEqual(["branchNamePrefix"]);
        expect(inspected.skippedManagedKeys).toEqual(["enableProviderUpdateChecks"]);
        expect(inspected.skippedUnavailableModelKeys).toEqual(["defaultModelSelection"]);
      }),
    );

    it.effect("rejects missing files, symlinks, invalid JSON, and the active settings file", () =>
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem;
        const path = yield* Path.Path;
        const root = yield* fs.makeTempDirectoryScoped();
        const homeDir = path.join(root, "home");
        const arclightDir = path.join(root, "arclight");
        const activeSettingsDir = path.join(arclightDir, "userdata");
        const activeSettingsPath = path.join(activeSettingsDir, "settings.json");
        const realTarget = path.join(root, "real-settings.json");
        const symlinkPath = path.join(root, "linked-settings.json");
        const badJsonPath = path.join(root, "bad.json");

        yield* fs.makeDirectory(activeSettingsDir, { recursive: true });
        yield* fs.writeFileString(activeSettingsPath, JSON.stringify({ branchNamePrefix: "arc" }));
        yield* fs.writeFileString(realTarget, JSON.stringify({ branchNamePrefix: "arc" }));
        yield* fs.symlink(realTarget, symlinkPath);
        yield* fs.writeFileString(badJsonPath, "{broken");

        const testLayer = makeTestLayer(homeDir, arclightDir);
        const results = yield* Effect.gen(function* () {
          const service = yield* LegacyT3SettingsImport.LegacyT3SettingsImport;
          const missing = yield* service.inspect({});
          const symlink = yield* service
            .importSettings({ sourcePath: symlinkPath })
            .pipe(Effect.flip);
          const sameFile = yield* service
            .importSettings({ sourcePath: activeSettingsPath })
            .pipe(Effect.flip);
          const invalid = yield* service
            .importSettings({ sourcePath: badJsonPath })
            .pipe(Effect.flip);
          return { missing, symlink, sameFile, invalid };
        }).pipe(Effect.provide(testLayer));

        expect(results.missing.status).toBe("not-found");
        expect(results.symlink._tag).toBe("LegacyT3SettingsImportError");
        if (results.symlink._tag === "LegacyT3SettingsImportError") {
          expect(results.symlink.reason).toBe("symlink-not-allowed");
        }
        expect(results.sameFile._tag).toBe("LegacyT3SettingsImportError");
        if (results.sameFile._tag === "LegacyT3SettingsImportError") {
          expect(results.sameFile.reason).toBe("same-file");
        }
        expect(results.invalid._tag).toBe("LegacyT3SettingsImportError");
        if (results.invalid._tag === "LegacyT3SettingsImportError") {
          expect(results.invalid.reason).toBe("invalid-json");
        }
      }),
    );
  });
});
