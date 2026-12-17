import { errorDisplayMessage } from "@t3tools/client-runtime/errors";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import { AuthSettingsWriteScope, type LegacyT3SettingsInspectResult } from "@t3tools/contracts";
import {
  extractPortableServerSettings,
  preparePortableSettingsPatchForTarget,
} from "@t3tools/shared/portableSettings";
import { AsyncResult } from "effect/reactivity";
import { useGT } from "gt-react-native";
import { useState } from "react";
import { View } from "react-native";

import * as Dialog from "../../../components/ui/Dialog";
import { ListActionRow } from "../../../components/ui/ListActionRow";
import { m } from "../../../i18n/messages";
import { serverEnvironment } from "../../../state/server";
import { useEnvironmentsWithScope } from "../../../state/session";
import { useAtomCommand } from "../../../state/use-atom-command";
import type { SettingsTarget } from "../settings-environment-filter";
import { SettingsSection } from "./SettingsSection";

function inspectProblemMessage(
  gt: ReturnType<typeof useGT>,
  result: LegacyT3SettingsInspectResult,
): string {
  switch (result.status) {
    case "not-found":
      return gt("No T3 Code settings file was found at {path}.", { path: result.sourcePath });
    case "not-readable":
      return gt("Could not read the T3 Code settings file at {path}.", { path: result.sourcePath });
    case "invalid-json":
      return gt("The file at {path} is not valid JSON.", { path: result.sourcePath });
    case "no-portable-settings":
      return gt("No compatible portable preferences were found in {path}.", {
        path: result.sourcePath,
      });
    case "same-file":
      return gt("That file is already this environment's active settings file.");
    case "symlink-not-allowed":
      return gt("Symbolic links cannot be imported directly ({path}).", {
        path: result.sourcePath,
      });
    case "file-too-large":
      return gt("The file at {path} is too large to import.", { path: result.sourcePath });
    case "ready":
      return "";
  }
}

export function EnvironmentPreferencesTransferSection(props: {
  readonly selectedTargets: readonly SettingsTarget[];
  readonly allTargets: readonly SettingsTarget[];
}) {
  const gt = useGT();
  const inspectLegacy = useAtomCommand(serverEnvironment.inspectLegacyT3Settings, {
    reportFailure: false,
  });
  const importLegacy = useAtomCommand(serverEnvironment.importLegacyT3Settings, {
    reportFailure: false,
  });
  const updateSettings = useAtomCommand(serverEnvironment.updateSettings, {
    reportFailure: false,
  });
  const writableSet = useEnvironmentsWithScope(props.allTargets, AuthSettingsWriteScope);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const singleTarget = props.selectedTargets.length === 1 ? props.selectedTargets[0]! : null;
  const canImportLegacy =
    singleTarget !== null &&
    singleTarget.serverConfig.environment.capabilities.legacyT3SettingsImport === true &&
    writableSet.has(singleTarget.environmentId);

  const copySource = singleTarget;
  const copyDestinations =
    copySource === null
      ? []
      : props.allTargets.filter(
          (candidate) =>
            candidate.environmentId !== copySource.environmentId &&
            writableSet.has(candidate.environmentId),
        );

  if (!canImportLegacy && copyDestinations.length === 0) {
    return null;
  }

  const handleLegacyImportPress = async () => {
    if (!singleTarget || !canImportLegacy || busyKey !== null) return;
    setBusyKey("legacy-inspect");
    const inspected = await inspectLegacy({
      environmentId: singleTarget.environmentId,
      input: {},
    });
    setBusyKey(null);
    if (AsyncResult.isFailure(inspected)) {
      if (isAtomCommandInterrupted(inspected)) return;
      const cause = squashAtomCommandFailure(inspected);
      Dialog.alert(
        gt("Import failed"),
        cause instanceof Error
          ? (errorDisplayMessage(cause, m) ?? cause.message)
          : gt("Could not inspect the T3 Code settings file."),
      );
      return;
    }
    const result = inspected.value;
    if (result.status !== "ready") {
      Dialog.alert(gt("Cannot import preferences"), inspectProblemMessage(gt, result));
      return;
    }
    Dialog.alert(
      gt("Import from T3 Code?"),
      gt(
        "{count, plural, one {Import {count} portable preference from {path} into {environment}? Secrets, provider credentials, and host paths are excluded.} other {Import {count} portable preferences from {path} into {environment}? Secrets, provider credentials, and host paths are excluded.}}",
        {
          count: result.portableKeys.length,
          path: result.sourcePath,
          environment: singleTarget.label,
        },
      ),
      [
        { text: gt("Cancel"), style: "cancel" },
        {
          text: gt("Import"),
          onPress: () => {
            void (async () => {
              setBusyKey("legacy-import");
              const imported = await importLegacy({
                environmentId: singleTarget.environmentId,
                input: {},
              });
              setBusyKey(null);
              if (AsyncResult.isFailure(imported)) {
                if (isAtomCommandInterrupted(imported)) return;
                const cause = squashAtomCommandFailure(imported);
                Dialog.alert(
                  gt("Import failed"),
                  cause instanceof Error
                    ? (errorDisplayMessage(cause, m) ?? cause.message)
                    : gt("Could not import T3 Code preferences."),
                );
                return;
              }
              Dialog.alert(
                gt("Imported preferences"),
                gt(
                  "{count, plural, one {Applied {count} portable preference to {environment}.} other {Applied {count} portable preferences to {environment}.}}",
                  {
                    count: imported.value.appliedKeys.length,
                    environment: singleTarget.label,
                  },
                ),
              );
            })();
          },
        },
      ],
    );
  };

  const handleCopyToDestination = (destination: SettingsTarget) => {
    if (!copySource || busyKey !== null) return;
    const prepared = preparePortableSettingsPatchForTarget(
      extractPortableServerSettings(copySource.serverConfig.settings),
      {
        targetSettings: destination.serverConfig.settings,
        sourceSettings: copySource.serverConfig.settings,
        targetManagedPolicy: destination.serverConfig.managedPolicy,
      },
    );
    if (prepared.appliedKeys.length === 0) {
      Dialog.alert(
        gt("Nothing to copy"),
        gt("No compatible portable preferences are available to copy to {target}.", {
          target: destination.label,
        }),
      );
      return;
    }
    Dialog.alert(
      gt("Copy preferences to {target}?", { target: destination.label }),
      gt(
        "{count, plural, one {Copy {count} portable preference from {source} to {target}? Secrets, provider credentials, and host paths are excluded.} other {Copy {count} portable preferences from {source} to {target}? Secrets, provider credentials, and host paths are excluded.}}",
        {
          count: prepared.appliedKeys.length,
          source: copySource.label,
          target: destination.label,
        },
      ),
      [
        { text: gt("Cancel"), style: "cancel" },
        {
          text: gt("Copy"),
          onPress: () => {
            void (async () => {
              setBusyKey(`copy:${destination.environmentId}`);
              const saved = await updateSettings({
                environmentId: destination.environmentId,
                input: { patch: prepared.patch },
              });
              setBusyKey(null);
              if (AsyncResult.isFailure(saved)) {
                if (isAtomCommandInterrupted(saved)) return;
                const cause = squashAtomCommandFailure(saved);
                Dialog.alert(
                  gt("Copy failed"),
                  cause instanceof Error
                    ? (errorDisplayMessage(cause, m) ?? cause.message)
                    : gt("Could not copy preferences to the selected environment."),
                );
                return;
              }
              Dialog.alert(
                gt("Copied preferences"),
                gt(
                  "{count, plural, one {Copied {count} portable preference to {target}.} other {Copied {count} portable preferences to {target}.}}",
                  { count: prepared.appliedKeys.length, target: destination.label },
                ),
              );
            })();
          },
        },
      ],
    );
  };

  return (
    <SettingsSection
      title={gt("Configuration & migration")}
      footer={gt(
        "Secrets, provider credentials, host paths, MCP servers, and project scripts are never copied.",
      )}
    >
      {canImportLegacy ? (
        <ListActionRow
          icon="tray.and.arrow.down"
          label={gt("Import preferences from T3 Code")}
          description={gt("Copy portable preferences from this machine's T3 Code settings file.")}
          loading={busyKey === "legacy-inspect" || busyKey === "legacy-import"}
          disabled={busyKey !== null}
          onPress={() => void handleLegacyImportPress()}
        />
      ) : null}
      {copyDestinations.map((destination, index) => (
        <View
          key={destination.environmentId}
          className={canImportLegacy || index > 0 ? "border-t border-border-subtle" : undefined}
        >
          <ListActionRow
            icon="doc.on.doc"
            label={gt("Copy preferences to {target}", { target: destination.label })}
            description={gt("Transfer portable preferences from {source} to {target}.", {
              source: copySource?.label ?? "",
              target: destination.label,
            })}
            loading={busyKey === `copy:${destination.environmentId}`}
            disabled={busyKey !== null}
            onPress={() => handleCopyToDestination(destination)}
          />
        </View>
      ))}
    </SettingsSection>
  );
}
