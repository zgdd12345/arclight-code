import {
  AuthSettingsWriteScope,
  DEFAULT_SERVER_SETTINGS,
  ProviderDriverKind,
  ProviderInstanceId,
  containsSecretReference,
  requiredScopesForServerSettingsPatch,
  type ManagedPolicySummary,
  type ServerSettings,
} from "@t3tools/contracts";
import * as Duration from "effect/Duration";
import * as Option from "effect/Option";
import { describe, expect, it } from "vite-plus/test";

import {
  PORTABLE_SERVER_SETTING_KEYS,
  PORTABLE_SETTINGS_FORMAT,
  PORTABLE_SETTINGS_SCHEMA_VERSION,
  extractPortableServerSettings,
  parsePortableEnvironmentSettingsJson,
  preparePortableSettingsPatchForTarget,
  serializePortableEnvironmentSettings,
} from "./portableSettings.ts";

describe("portableSettings", () => {
  it("excludes secrets, host paths, scripts, and unsafe automation toggles from exports", () => {
    const richSettings: ServerSettings = {
      ...DEFAULT_SERVER_SETTINGS,
      responseStreamingMode: "turn",
      defaultThreadEnvMode: "worktree",
      worktreeSubmodules: "top-level",
      branchNamePrefix: "arc",
      threadTitleInstructions: "Keep titles concise",
      worktreesDirectory: "/Users/alice/worktrees",
      addProjectBaseDirectory: "/Users/alice/code",
      previousWorktreesDirectories: ["/tmp/old-worktrees"],
      fastWorktreeCheckout: true,
      cloudSpeechCredentials: {
        openai: "sk-secret-openai",
        xai: "xai-secret",
        openrouter: "or-secret",
      },
      sourceControlHosts: {
        github: { tokens: { "github.com": "ghp_supersecret" } },
      },
      providerInstances: {
        [ProviderInstanceId.make("custom-codex")]: {
          driver: ProviderDriverKind.make("codex"),
          displayName: "Work Codex",
          enabled: true,
          config: { binaryPath: "/opt/local/codex" },
          environment: [{ name: "OPENAI_API_KEY", value: "sk-inline", sensitive: true }],
        },
      } as ServerSettings["providerInstances"],
      mcpServers: {
        localTool: {
          enabled: true,
          transport: { type: "stdio", command: "/usr/local/bin/tool", args: [], env: [] },
        },
      },
      defaultProjectScripts: [
        {
          id: "setup",
          name: "Setup",
          command: "rm -rf /tmp/x",
          icon: "configure",
          runOnWorktreeCreate: true,
        },
      ],
      continueThreadsAfterServerUpdate: true,
      autoResumeLimitedThreads: true,
      workflowsEnabled: true,
      guestSharingEnabled: true,
      linkedEnvironmentsEnabled: true,
      requireConnectDeviceApproval: true,
      enablePreviewTunnel: false,
      storageCleanup: {
        ...DEFAULT_SERVER_SETTINGS.storageCleanup,
        worktreeOnDelete: true,
      },
      observability: {
        otlpTracesUrl: "https://internal.example.com/v1/traces",
        otlpMetricsUrl: "",
        otlpLogsUrl: "",
      },
    };

    const patch = extractPortableServerSettings(richSettings);
    const json = serializePortableEnvironmentSettings(richSettings, {
      sourceEnvironmentLabel: "Work Mac",
      exportedAt: "2026-12-07T00:00:00.000Z",
    });

    expect(requiredScopesForServerSettingsPatch(patch)).toEqual([AuthSettingsWriteScope]);
    expect(containsSecretReference(patch)).toBe(false);

    // None of the sensitive, host-specific, or risky fields may appear in the serialized output.
    for (const forbidden of [
      "sk-secret-openai",
      "ghp_supersecret",
      "sk-inline",
      "/Users/alice/worktrees",
      "/Users/alice/code",
      "/opt/local/codex",
      "/usr/local/bin/tool",
      "rm -rf",
      "internal.example.com",
      "worktreesDirectory",
      "addProjectBaseDirectory",
      "cloudSpeechCredentials",
      "sourceControlHosts",
      "providerInstances",
      "mcpServers",
      "defaultProjectScripts",
      "continueThreadsAfterServerUpdate",
      "autoResumeLimitedThreads",
      "workflowsEnabled",
      "guestSharingEnabled",
      "linkedEnvironmentsEnabled",
      "requireConnectDeviceApproval",
      "enablePreviewTunnel",
      "storageCleanup",
      "observability",
    ]) {
      expect(json).not.toContain(forbidden);
    }

    const parsed = parsePortableEnvironmentSettingsJson(json);
    expect(Option.isSome(parsed)).toBe(true);
    const value = Option.getOrThrow(parsed);
    expect(value.format).toBe(PORTABLE_SETTINGS_FORMAT);
    expect(value.sourceEnvironmentLabel).toBe("Work Mac");
    expect(value.patch.responseStreamingMode).toBe("turn");
    expect(value.patch.defaultThreadEnvMode).toBe("worktree");
    expect(value.patch.worktreeSubmodules).toBe("top-level");
    expect(value.patch.branchNamePrefix).toBe("arc");
    expect(value.patch.threadTitleInstructions).toBe("Keep titles concise");
    expect(value.invalidKeys).toEqual([]);
    expect(value.ignoredKeys).toEqual([]);
  });

  it("parses raw legacy T3 settings.json leniently and normalizes retired values", () => {
    const rawLegacy = JSON.stringify({
      responseStreamingMode: "token",
      compactIdleThreads: true,
      defaultThreadEnvMode: "worktree",
      worktreeSubmodules: "none",
      favorites: [{ provider: "codex", model: "gpt-5.4" }],
      providerModelPreferences: null,
      automaticGitFetchInterval: 120_000,
      branchNamePrefix: "feat",
      // Non-portable & legacy fields that must be ignored rather than failing import:
      worktreesDirectory: "/home/old/.t3/worktrees",
      cloudSpeechCredentials: { openai: "sk-old" },
      continueThreadsAfterServerUpdate: true,
      providers: { codex: { binaryPath: "/usr/bin/codex" } },
      // Malformed portable field should be recorded in invalidKeys without dropping valid fields:
      sidebarAutoSettleAfterDays: "not-a-number",
    });

    const parsed = parsePortableEnvironmentSettingsJson(rawLegacy);
    expect(Option.isSome(parsed)).toBe(true);
    const value = Option.getOrThrow(parsed);
    expect(value.format).toBe("raw-settings");
    expect(value.patch.responseStreamingMode).toBe("paragraph");
    expect(value.patch.idleCompaction).toBe("beforeCacheExpires");
    expect(value.patch.defaultThreadEnvMode).toBe("worktree");
    expect(value.patch.worktreeSubmodules).toBe("none");
    expect(value.patch.favorites).toEqual([{ provider: "codex", model: "gpt-5.4" }]);
    expect(value.patch.providerModelPreferences).toBeUndefined();
    expect(value.patch.automaticGitFetchInterval).toEqual(Duration.millis(120_000));
    expect(value.patch.branchNamePrefix).toBe("feat");
    expect(value.invalidKeys).toEqual(["sidebarAutoSettleAfterDays"]);
    expect(value.ignoredKeys).toEqual(
      expect.arrayContaining([
        "worktreesDirectory",
        "cloudSpeechCredentials",
        "continueThreadsAfterServerUpdate",
        "providers",
      ]),
    );
    expect(requiredScopesForServerSettingsPatch(value.patch)).toEqual([AuthSettingsWriteScope]);
  });

  it("filters locked managed settings, disallowed runtime modes, and unavailable models for target", () => {
    const sourceSettings: ServerSettings = {
      ...DEFAULT_SERVER_SETTINGS,
      branchNamePrefix: "arc",
      defaultRuntimeMode: "full-access",
      enableProviderUpdateChecks: false,
      idleCompaction: "beforeCacheExpires",
      defaultModelSelection: {
        instanceId: ProviderInstanceId.make("custom-only"),
        model: "custom-model",
      },
      fallbackModelSelection: {
        instanceId: ProviderInstanceId.make("codex"),
        model: "gpt-5.4",
      },
      providerInstances: {
        [ProviderInstanceId.make("custom-only")]: {
          driver: ProviderDriverKind.make("codex"),
          enabled: true,
          config: {},
        },
      },
    };
    const { idleCompaction: _idleCompaction, ...withoutIdleCompaction } = DEFAULT_SERVER_SETTINGS;
    const targetSettings: ServerSettings = {
      ...withoutIdleCompaction,
      // Simulate an older remote server without `idleCompaction` mode support.
      compactIdleThreads: false,
    };
    const targetManagedPolicy: ManagedPolicySummary = {
      organization: "Acme Corp",
      lockedSettings: ["enableProviderUpdateChecks"],
      limits: {
        maxRuntimeMode: "auto-accept-edits",
      },
    };

    const portable = extractPortableServerSettings(sourceSettings);
    const prepared = preparePortableSettingsPatchForTarget(portable, {
      targetSettings,
      sourceSettings,
      targetManagedPolicy,
    });

    expect(prepared.skippedManagedKeys).toEqual(
      expect.arrayContaining(["enableProviderUpdateChecks", "defaultRuntimeMode"]),
    );
    expect(prepared.skippedUnavailableModelKeys).toContain("defaultModelSelection");
    expect(prepared.patch.enableProviderUpdateChecks).toBeUndefined();
    expect(prepared.patch.defaultRuntimeMode).toBeUndefined();
    expect(prepared.patch.defaultModelSelection).toBeUndefined();
    expect(prepared.patch.fallbackModelSelection).toEqual({
      instanceId: ProviderInstanceId.make("codex"),
      model: "gpt-5.4",
    });
    expect(prepared.patch.branchNamePrefix).toBe("arc");
    expect(prepared.patch.compactIdleThreads).toBe(true);
    expect(prepared.patch.idleCompaction).toBeUndefined();
    expect(requiredScopesForServerSettingsPatch(prepared.patch)).toEqual([AuthSettingsWriteScope]);
  });

  it("rejects unsupported bundle schema versions and non-JSON payloads", () => {
    expect(Option.isNone(parsePortableEnvironmentSettingsJson("{not json"))).toBe(true);
    expect(Option.isNone(parsePortableEnvironmentSettingsJson("[]"))).toBe(true);
    expect(
      Option.isNone(
        parsePortableEnvironmentSettingsJson(
          JSON.stringify({
            format: PORTABLE_SETTINGS_FORMAT,
            schemaVersion: PORTABLE_SETTINGS_SCHEMA_VERSION + 1,
            preferences: {},
          }),
        ),
      ),
    ).toBe(true);
    expect(PORTABLE_SERVER_SETTING_KEYS.length).toBeGreaterThan(20);
  });
});
