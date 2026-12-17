import "~/index.css";
import { render } from "../../../test/render";
import {
  DEFAULT_SERVER_SETTINGS,
  EnvironmentId,
  type LegacyT3SettingsInspectResult,
  type ServerSettings,
} from "@t3tools/contracts";
import { AsyncResult } from "effect/reactivity";
import { describe, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

const ENV_LOCAL = EnvironmentId.make("env-local");
const ENV_REMOTE = EnvironmentId.make("env-remote");

const {
  state,
  inspectLegacy,
  importLegacy,
  updateSettings,
  inspectCommand,
  importCommand,
  updateCommand,
} = vi.hoisted(() => ({
  state: {
    localSettings: {} as ServerSettings,
    remoteSettings: {} as ServerSettings,
    inspection: null as LegacyT3SettingsInspectResult | null,
    legacySupported: true,
    canWriteLocal: true,
    canWriteRemote: true,
    canReadFilesystem: true,
  },
  inspectLegacy: vi.fn(async (_request: unknown) =>
    AsyncResult.success({
      status: "ready" as const,
      defaultSourcePath: "/home/alice/.t3/userdata/settings.json",
      sourcePath: "/home/alice/.t3/userdata/settings.json",
      portableKeys: ["branchNamePrefix", "defaultThreadEnvMode"],
      skippedManagedKeys: [],
      skippedUnavailableModelKeys: [],
      ignoredKeys: ["worktreesDirectory", "cloudSpeechCredentials"],
      invalidKeys: [],
    }),
  ),
  importLegacy: vi.fn(async (_request: unknown) =>
    AsyncResult.success({
      sourcePath: "/home/alice/.t3/userdata/settings.json",
      appliedKeys: ["branchNamePrefix", "defaultThreadEnvMode"],
      skippedManagedKeys: [],
      skippedUnavailableModelKeys: [],
      ignoredKeys: ["worktreesDirectory"],
      invalidKeys: [],
      settings: {} as ServerSettings,
    }),
  ),
  updateSettings: vi.fn(async (_request: unknown) => AsyncResult.success({} as ServerSettings)),
  inspectCommand: { tag: "inspectLegacy" },
  importCommand: { tag: "importLegacy" },
  updateCommand: { tag: "updateSettings" },
}));

vi.mock(import("@effect/atom-react"), async (original) => ({
  ...(await original()),
  useAtomValue: ((atom: unknown) => {
    if (atom === "legacyStatusAtom") {
      return state.inspection ? AsyncResult.success(state.inspection) : AsyncResult.initial(true);
    }
    return undefined;
  }) as never,
}));

vi.mock(import("../../state/use-atom-command"), async (original) => ({
  ...(await original()),
  useAtomCommand: ((command: unknown) => {
    if (command === inspectCommand) return inspectLegacy;
    if (command === importCommand) return importLegacy;
    if (command === updateCommand) return updateSettings;
    return vi.fn();
  }) as never,
}));

vi.mock(import("../../state/server"), async (original) => {
  const actual = await original();
  return {
    ...actual,
    serverEnvironment: {
      ...actual.serverEnvironment,
      legacyT3SettingsStatus: () => "legacyStatusAtom",
      inspectLegacyT3Settings: inspectCommand,
      importLegacyT3Settings: importCommand,
      updateSettings: updateCommand,
    } as unknown as typeof actual.serverEnvironment,
  };
});

function buildEnvironments() {
  const local = {
    environmentId: ENV_LOCAL,
    label: "Local Mac",
    connection: { phase: "connected" as const },
    serverConfig: {
      environment: {
        environmentId: ENV_LOCAL,
        label: "Local Mac",
        capabilities: { legacyT3SettingsImport: state.legacySupported },
      },
      settings: state.localSettings,
    },
  };
  const remote = {
    environmentId: ENV_REMOTE,
    label: "Remote Linux",
    connection: { phase: "connected" as const },
    serverConfig: {
      environment: {
        environmentId: ENV_REMOTE,
        label: "Remote Linux",
        capabilities: {},
      },
      settings: state.remoteSettings,
    },
  };
  return [local, remote];
}

vi.mock(import("../../state/environments"), async (original) => ({
  ...(await original()),
  useEnvironments: (() => ({ environments: buildEnvironments(), isReady: true })) as never,
  usePrimaryEnvironment: (() => ({ environment: buildEnvironments()[0], isReady: true })) as never,
  usePrimaryEnvironmentId: (() => ENV_LOCAL) as never,
}));

vi.mock(import("../../state/session"), async (original) => ({
  ...(await original()),
  useEnvironmentScope: ((environmentId: string, scope: string) => {
    if (scope === "filesystem:read") return state.canReadFilesystem;
    if (environmentId === ENV_LOCAL) return state.canWriteLocal;
    return state.canWriteRemote;
  }) as never,
  useEnvironmentsWithScope: (() => {
    const allowed = new Set<string>();
    if (state.canWriteLocal) allowed.add(ENV_LOCAL);
    if (state.canWriteRemote) allowed.add(ENV_REMOTE);
    return allowed;
  }) as never,
}));

vi.mock(import("./SettingsScopeContext"), async (original) => ({
  ...(await original()),
  useOptionalSettingsScope: (() => {
    const [local] = buildEnvironments();
    return {
      scope: { kind: "environment", environmentIds: [ENV_LOCAL], label: "Local Mac" },
      environment: local,
      connectedEnvironments: [local],
      environments: [local],
      targets: [],
      target: null,
    };
  }) as never,
  useSettingsScope: (() => {
    const [local] = buildEnvironments();
    return {
      scope: { kind: "environment", environmentIds: [ENV_LOCAL], label: "Local Mac" },
      environment: local,
      connectedEnvironments: [local],
      environments: [local],
      targets: [],
      target: null,
    };
  }) as never,
}));

import { EnvironmentPreferencesTransferSection } from "./EnvironmentPreferencesTransfer";

function setup() {
  inspectLegacy.mockClear();
  importLegacy.mockClear();
  updateSettings.mockClear();
  state.localSettings = {
    ...DEFAULT_SERVER_SETTINGS,
    branchNamePrefix: "local-arc",
    worktreesDirectory: "/Users/alice/local-worktrees",
    cloudSpeechCredentials: { openai: "sk-local-secret", xai: "", openrouter: "" },
    continueThreadsAfterServerUpdate: true,
  };
  state.remoteSettings = {
    ...DEFAULT_SERVER_SETTINGS,
    branchNamePrefix: "remote-old",
    worktreesDirectory: "/srv/remote-worktrees",
  };
  state.inspection = {
    status: "ready",
    defaultSourcePath: "/home/alice/.t3/userdata/settings.json",
    sourcePath: "/home/alice/.t3/userdata/settings.json",
    portableKeys: ["branchNamePrefix", "defaultThreadEnvMode"],
    skippedManagedKeys: [],
    skippedUnavailableModelKeys: [],
    ignoredKeys: ["worktreesDirectory", "cloudSpeechCredentials"],
    invalidKeys: [],
  };
  state.legacySupported = true;
  state.canWriteLocal = true;
  state.canWriteRemote = true;
  state.canReadFilesystem = true;
}

describe("EnvironmentPreferencesTransferSection", () => {
  it("opens the legacy T3 import dialog and imports portable preferences", async () => {
    setup();
    await using screen = await render(<EnvironmentPreferencesTransferSection />);

    expect(screen.container.textContent).toContain(
      "Found 2 portable preferences in /home/alice/.t3/userdata/settings.json.",
    );

    await userEvent.click(screen.getByRole("button", { name: "Import from T3 Code…" }));
    await userEvent.click(
      page.getByRole("dialog").getByRole("button", { name: "Import preferences" }),
    );

    expect(importLegacy).toHaveBeenCalledExactlyOnceWith({
      environmentId: ENV_LOCAL,
      input: {},
    });
  });

  it("copies only portable preferences to another connected environment", async () => {
    setup();
    await using screen = await render(<EnvironmentPreferencesTransferSection />);

    await userEvent.click(screen.getByRole("button", { name: "Copy to environment…" }));
    await userEvent.click(
      page.getByRole("dialog").getByRole("button", { name: "Copy preferences" }),
    );

    expect(updateSettings).toHaveBeenCalledOnce();
    const call = updateSettings.mock.calls[0]![0] as {
      environmentId: string;
      input: { patch: Record<string, unknown> };
    };
    expect(call.environmentId).toBe(ENV_REMOTE);
    expect(call.input.patch.branchNamePrefix).toBe("local-arc");
    expect(call.input.patch.worktreesDirectory).toBeUndefined();
    expect(call.input.patch.cloudSpeechCredentials).toBeUndefined();
    expect(call.input.patch.continueThreadsAfterServerUpdate).toBeUndefined();
  });

  it("imports pasted settings.json while stripping secrets and host paths", async () => {
    setup();
    await using screen = await render(<EnvironmentPreferencesTransferSection />);

    await userEvent.click(screen.getByRole("button", { name: "Import JSON…" }));
    const dialog = page.getByRole("dialog");
    const textarea = dialog.getByLabelText("Or paste JSON");
    const rawJson = JSON.stringify({
      branchNamePrefix: "imported-prefix",
      defaultThreadEnvMode: "worktree",
      worktreesDirectory: "/evil/path",
      cloudSpeechCredentials: { openai: "sk-pasted-secret" },
    });
    await userEvent.fill(textarea, rawJson);
    await userEvent.click(dialog.getByRole("button", { name: "Import preferences" }));

    expect(updateSettings).toHaveBeenCalledOnce();
    const call = updateSettings.mock.calls[0]![0] as {
      environmentId: string;
      input: { patch: Record<string, unknown> };
    };
    expect(call.environmentId).toBe(ENV_LOCAL);
    expect(call.input.patch.branchNamePrefix).toBe("imported-prefix");
    expect(call.input.patch.defaultThreadEnvMode).toBe("worktree");
    expect(call.input.patch.worktreesDirectory).toBeUndefined();
    expect(call.input.patch.cloudSpeechCredentials).toBeUndefined();
  });
});
