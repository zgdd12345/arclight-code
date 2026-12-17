import {
  AuthFilesystemReadScope,
  AuthSettingsWriteScope,
  type EnvironmentId,
  type LegacyT3SettingsInspectResult,
} from "@t3tools/contracts";
import { errorDisplayMessage } from "@t3tools/client-runtime/errors";
import {
  isAtomCommandInterrupted,
  settlePromise,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import {
  extractPortableServerSettings,
  parsePortableEnvironmentSettingsJson,
  preparePortableSettingsPatchForTarget,
  serializePortableEnvironmentSettings,
} from "@t3tools/shared/portableSettings";
import { useAtomValue } from "@effect/atom-react";
import { AsyncResult } from "effect/reactivity";
import * as Option from "effect/Option";
import { CheckIcon, CopyIcon, DownloadIcon, FolderInputIcon, UploadIcon } from "lucide-react";
import { T, useGT, Var } from "gt-react";
import { type ChangeEvent, useRef, useState } from "react";

import { m as resolveMessage } from "~/i18n/messages";
import { type EnvironmentPresentation, useEnvironments } from "~/state/environments";
import { serverEnvironment } from "~/state/server";
import { useEnvironmentScope, useEnvironmentsWithScope } from "~/state/session";
import { useAtomCommand } from "~/state/use-atom-command";
import { Alert, AlertDescription } from "../ui/alert";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../ui/dialog";
import { Input } from "../ui/input";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../ui/select";
import { Textarea } from "../ui/textarea";
import { stackedThreadToast, toastManager } from "../ui/toast";
import { useSettingsScope } from "./SettingsScopeContext";
import { settingsScopeEnvironmentLabel } from "./settingsScopeAxis";
import { SettingsRow, SettingsSection } from "./settingsLayout";
import { useSearchableSetting } from "./settingsSearch";

const MAX_PREFERENCES_FILE_BYTES = 5 * 1024 * 1024;

function toFileSlug(label: string): string {
  const normalized = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return normalized || "environment";
}

function downloadJsonFile(filename: string, contents: string): void {
  const blob = new Blob([contents], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function inspectStatusMessage(
  gt: ReturnType<typeof useGT>,
  result: LegacyT3SettingsInspectResult,
): string {
  switch (result.status) {
    case "ready":
      return gt(
        "{count, plural, one {Found {count} portable preference in {path}.} other {Found {count} portable preferences in {path}.}}",
        { count: result.portableKeys.length, path: result.sourcePath },
      );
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
  }
}

function ImportLegacyT3Dialog({
  open,
  onOpenChange,
  environmentId,
  environmentLabel,
  initialInspection,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly environmentId: EnvironmentId;
  readonly environmentLabel: string;
  readonly initialInspection: LegacyT3SettingsInspectResult | null;
}) {
  const gt = useGT();
  const canReadFilesystem = useEnvironmentScope(environmentId, AuthFilesystemReadScope);
  const inspectLegacy = useAtomCommand(serverEnvironment.inspectLegacyT3Settings, {
    reportFailure: false,
  });
  const importLegacy = useAtomCommand(serverEnvironment.importLegacyT3Settings, {
    reportFailure: false,
  });
  const [customPath, setCustomPath] = useState("");
  const [inspection, setInspection] = useState<LegacyT3SettingsInspectResult | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeInspection = inspection ?? initialInspection;
  const trimmedPath = customPath.trim();
  const isCustomPath = trimmedPath.length > 0;
  const canInspectCurrent = !isCustomPath || canReadFilesystem;

  const handleInspect = async () => {
    if (inspecting || importing || !canInspectCurrent) return;
    setInspecting(true);
    setError(null);
    const result = await inspectLegacy({
      environmentId,
      input: isCustomPath ? { sourcePath: trimmedPath } : {},
    });
    setInspecting(false);
    if (AsyncResult.isFailure(result)) {
      if (isAtomCommandInterrupted(result)) return;
      const cause = squashAtomCommandFailure(result);
      setError(
        cause instanceof Error
          ? (errorDisplayMessage(cause, resolveMessage) ?? cause.message)
          : gt("Could not inspect the T3 Code settings file."),
      );
      return;
    }
    setInspection(result.value);
  };

  const handleImport = async () => {
    if (importing || inspecting || !canInspectCurrent) return;
    setImporting(true);
    setError(null);
    const result = await importLegacy({
      environmentId,
      input: isCustomPath ? { sourcePath: trimmedPath } : {},
    });
    setImporting(false);
    if (AsyncResult.isFailure(result)) {
      if (isAtomCommandInterrupted(result)) return;
      const cause = squashAtomCommandFailure(result);
      setError(
        cause instanceof Error
          ? (errorDisplayMessage(cause, resolveMessage) ?? cause.message)
          : gt("Could not import T3 Code preferences."),
      );
      return;
    }
    toastManager.add(
      stackedThreadToast({
        type: "success",
        title: gt("Imported T3 Code preferences"),
        description: gt(
          "{count, plural, one {Applied {count} portable preference to {environment}.} other {Applied {count} portable preferences to {environment}.}}",
          { count: result.value.appliedKeys.length, environment: environmentLabel },
        ),
      }),
    );
    onOpenChange(false);
  };

  const readyToImport = activeInspection?.status === "ready" && canInspectCurrent;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setError(null);
          setInspection(null);
          setCustomPath("");
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogPopup className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            <T>Import preferences from T3 Code</T>
          </DialogTitle>
          <DialogDescription>
            <T>
              Copy compatible display, model, and workspace preferences from an existing T3 Code
              settings file into <Var>{environmentLabel}</Var>.
            </T>
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label
                className="text-xs font-medium text-foreground"
                htmlFor="legacy-t3-source-path"
              >
                <T>Legacy T3 Code path (optional)</T>
              </label>
              <div className="flex items-center gap-2">
                <Input
                  id="legacy-t3-source-path"
                  value={customPath}
                  disabled={!canReadFilesystem || inspecting || importing}
                  placeholder={
                    activeInspection?.defaultSourcePath ?? "~/.t3/userdata/settings.json"
                  }
                  onChange={(event) => {
                    setCustomPath(event.target.value);
                    setInspection(null);
                    setError(null);
                  }}
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={inspecting || importing || !canInspectCurrent}
                  onClick={() => void handleInspect()}
                >
                  {inspecting ? <T>Checking…</T> : <T>Check</T>}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                {canReadFilesystem ? (
                  <T>
                    Leave empty to use the default T3 Code settings file, or enter a folder or{" "}
                    <code>settings.json</code> path on this machine.
                  </T>
                ) : (
                  <T>
                    This connection can import from the default T3 Code location only. Custom paths
                    require filesystem read permission.
                  </T>
                )}
              </p>
            </div>

            {activeInspection ? (
              <Alert variant={activeInspection.status === "ready" ? "info" : "warning"}>
                <AlertDescription>
                  <div className="space-y-1">
                    <p>{inspectStatusMessage(gt, activeInspection)}</p>
                    {activeInspection.skippedManagedKeys.length > 0 ? (
                      <p className="text-xs opacity-85">
                        {gt(
                          "{count, plural, one {{count} preference is locked by organization policy and will be skipped.} other {{count} preferences are locked by organization policy and will be skipped.}}",
                          { count: activeInspection.skippedManagedKeys.length },
                        )}
                      </p>
                    ) : null}
                    {activeInspection.skippedUnavailableModelKeys.length > 0 ? (
                      <p className="text-xs opacity-85">
                        {gt(
                          "{count, plural, one {{count} model selection uses a provider unavailable here and will be skipped.} other {{count} model selections use providers unavailable here and will be skipped.}}",
                          { count: activeInspection.skippedUnavailableModelKeys.length },
                        )}
                      </p>
                    ) : null}
                    {activeInspection.ignoredKeys.length > 0 ? (
                      <p className="text-xs opacity-85">
                        {gt(
                          "{count, plural, one {{count} host-specific or sensitive entry will be ignored.} other {{count} host-specific or sensitive entries will be ignored.}}",
                          { count: activeInspection.ignoredKeys.length },
                        )}
                      </p>
                    ) : null}
                  </div>
                </AlertDescription>
              </Alert>
            ) : null}

            <p className="text-xs text-muted-foreground">
              <T>
                Secrets, provider credentials, host paths, MCP servers, project scripts, and
                automatic resume or cleanup rules are never imported. The original T3 Code file is
                not modified.
              </T>
            </p>

            {error ? (
              <Alert variant="error">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
          </div>
        </DialogPanel>
        <DialogFooter>
          <DialogClose render={<Button size="sm" variant="outline" />}>
            <T>Cancel</T>
          </DialogClose>
          <Button
            size="sm"
            disabled={!readyToImport || importing || inspecting}
            onClick={() => void handleImport()}
          >
            {importing ? <T>Importing…</T> : <T>Import preferences</T>}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}

function CopyEnvironmentPreferencesDialog({
  open,
  onOpenChange,
  connectedEnvironments,
  writableTargets,
  defaultSourceId,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly connectedEnvironments: ReadonlyArray<EnvironmentPresentation>;
  readonly writableTargets: ReadonlyArray<EnvironmentPresentation>;
  readonly defaultSourceId: EnvironmentId | null;
}) {
  const gt = useGT();
  const updateServerSettings = useAtomCommand(serverEnvironment.updateSettings, {
    reportFailure: false,
  });
  const [sourceId, setSourceId] = useState<EnvironmentId | null>(null);
  const [targetId, setTargetId] = useState<EnvironmentId | null>(null);
  const [copying, setCopying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolvedSource =
    connectedEnvironments.find((entry) => entry.environmentId === (sourceId ?? defaultSourceId)) ??
    connectedEnvironments[0] ??
    null;
  const availableTargets = writableTargets.filter(
    (entry) => entry.environmentId !== resolvedSource?.environmentId,
  );
  const resolvedTarget =
    availableTargets.find((entry) => entry.environmentId === targetId) ??
    availableTargets[0] ??
    null;

  const preview =
    resolvedSource?.serverConfig && resolvedTarget?.serverConfig
      ? preparePortableSettingsPatchForTarget(
          extractPortableServerSettings(resolvedSource.serverConfig.settings),
          {
            targetSettings: resolvedTarget.serverConfig.settings,
            sourceSettings: resolvedSource.serverConfig.settings,
            targetManagedPolicy: resolvedTarget.serverConfig.managedPolicy,
          },
        )
      : null;

  const handleCopy = async () => {
    if (
      copying ||
      !resolvedSource ||
      !resolvedTarget ||
      !preview ||
      preview.appliedKeys.length === 0
    ) {
      return;
    }
    setCopying(true);
    setError(null);
    const result = await updateServerSettings({
      environmentId: resolvedTarget.environmentId,
      input: { patch: preview.patch },
    });
    setCopying(false);
    if (AsyncResult.isFailure(result)) {
      if (isAtomCommandInterrupted(result)) return;
      const cause = squashAtomCommandFailure(result);
      setError(
        cause instanceof Error
          ? (errorDisplayMessage(cause, resolveMessage) ?? cause.message)
          : gt("Could not copy preferences to the selected environment."),
      );
      return;
    }
    toastManager.add(
      stackedThreadToast({
        type: "success",
        title: gt("Copied environment preferences"),
        description: gt(
          "{count, plural, one {Copied {count} portable preference from {source} to {target}.} other {Copied {count} portable preferences from {source} to {target}.}}",
          {
            count: preview.appliedKeys.length,
            source: settingsScopeEnvironmentLabel(resolvedSource, connectedEnvironments),
            target: settingsScopeEnvironmentLabel(resolvedTarget, connectedEnvironments),
          },
        ),
      }),
    );
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setSourceId(null);
          setTargetId(null);
          setError(null);
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogPopup className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            <T>Copy preferences to another environment</T>
          </DialogTitle>
          <DialogDescription>
            <T>
              Transfer portable model, thread, worktree, and source-control preferences without
              copying secrets or machine-specific paths.
            </T>
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-foreground">
                  <T>From environment</T>
                </span>
                <Select
                  value={resolvedSource?.environmentId ?? ""}
                  onValueChange={(value) => {
                    if (value) {
                      setSourceId(value as EnvironmentId);
                      setError(null);
                    }
                  }}
                >
                  <SelectTrigger size="sm" aria-label={gt("Source environment")}>
                    <SelectValue>
                      {resolvedSource
                        ? settingsScopeEnvironmentLabel(resolvedSource, connectedEnvironments)
                        : gt("Select environment")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectPopup alignItemWithTrigger={false}>
                    {connectedEnvironments.map((environment) => (
                      <SelectItem
                        hideIndicator
                        key={environment.environmentId}
                        value={environment.environmentId}
                      >
                        {settingsScopeEnvironmentLabel(environment, connectedEnvironments)}
                      </SelectItem>
                    ))}
                  </SelectPopup>
                </Select>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-foreground">
                  <T>To environment</T>
                </span>
                <Select
                  value={resolvedTarget?.environmentId ?? ""}
                  onValueChange={(value) => {
                    if (value) {
                      setTargetId(value as EnvironmentId);
                      setError(null);
                    }
                  }}
                >
                  <SelectTrigger size="sm" aria-label={gt("Target environment")}>
                    <SelectValue>
                      {resolvedTarget
                        ? settingsScopeEnvironmentLabel(resolvedTarget, connectedEnvironments)
                        : gt("Select environment")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectPopup alignItemWithTrigger={false}>
                    {availableTargets.map((environment) => (
                      <SelectItem
                        hideIndicator
                        key={environment.environmentId}
                        value={environment.environmentId}
                      >
                        {settingsScopeEnvironmentLabel(environment, connectedEnvironments)}
                      </SelectItem>
                    ))}
                  </SelectPopup>
                </Select>
              </div>
            </div>

            {preview ? (
              <Alert variant={preview.appliedKeys.length > 0 ? "info" : "warning"}>
                <AlertDescription>
                  <div className="space-y-1">
                    <p>
                      {gt(
                        "{count, plural, one {Ready to copy {count} portable preference.} other {Ready to copy {count} portable preferences.}}",
                        { count: preview.appliedKeys.length },
                      )}
                    </p>
                    {preview.skippedManagedKeys.length > 0 ? (
                      <p className="text-xs opacity-85">
                        {gt(
                          "{count, plural, one {{count} preference is locked by organization policy on the target and will be skipped.} other {{count} preferences are locked by organization policy on the target and will be skipped.}}",
                          { count: preview.skippedManagedKeys.length },
                        )}
                      </p>
                    ) : null}
                    {preview.skippedUnavailableModelKeys.length > 0 ? (
                      <p className="text-xs opacity-85">
                        {gt(
                          "{count, plural, one {{count} model selection is not available on the target and will be skipped.} other {{count} model selections are not available on the target and will be skipped.}}",
                          { count: preview.skippedUnavailableModelKeys.length },
                        )}
                      </p>
                    ) : null}
                  </div>
                </AlertDescription>
              </Alert>
            ) : null}

            <p className="text-xs text-muted-foreground">
              <T>
                Secrets, provider credentials, host paths, MCP servers, project scripts, and
                automatic resume or cleanup rules are excluded.
              </T>
            </p>

            {error ? (
              <Alert variant="error">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
          </div>
        </DialogPanel>
        <DialogFooter>
          <DialogClose render={<Button size="sm" variant="outline" />}>
            <T>Cancel</T>
          </DialogClose>
          <Button
            size="sm"
            disabled={copying || !preview || preview.appliedKeys.length === 0 || !resolvedTarget}
            onClick={() => void handleCopy()}
          >
            {copying ? <T>Copying…</T> : <T>Copy preferences</T>}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}

function ImportPreferencesJsonDialog({
  open,
  onOpenChange,
  targetEnvironment,
  targetLabel,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly targetEnvironment: EnvironmentPresentation;
  readonly targetLabel: string;
}) {
  const gt = useGT();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const updateServerSettings = useAtomCommand(serverEnvironment.updateSettings, {
    reportFailure: false,
  });
  const [jsonText, setJsonText] = useState("");
  const [fileError, setFileError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmed = jsonText.trim();
  const parsedOption =
    trimmed.length > 0 ? parsePortableEnvironmentSettingsJson(trimmed) : Option.none();
  const parsed = Option.isSome(parsedOption) ? parsedOption.value : null;
  const prepared =
    parsed && targetEnvironment.serverConfig
      ? preparePortableSettingsPatchForTarget(parsed.patch, {
          targetSettings: targetEnvironment.serverConfig.settings,
          targetManagedPolicy: targetEnvironment.serverConfig.managedPolicy,
        })
      : null;

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_PREFERENCES_FILE_BYTES) {
      setFileError(gt("That file is too large to import (limit 5 MB)."));
      return;
    }
    setFileError(null);
    setError(null);
    const readResult = await settlePromise(() => file.text());
    if (AsyncResult.isFailure(readResult)) {
      setFileError(gt("Could not read the selected file."));
      return;
    }
    setJsonText(readResult.value);
  };

  const handleImport = async () => {
    if (importing || !prepared || prepared.appliedKeys.length === 0) return;
    setImporting(true);
    setError(null);
    const result = await updateServerSettings({
      environmentId: targetEnvironment.environmentId,
      input: { patch: prepared.patch },
    });
    setImporting(false);
    if (AsyncResult.isFailure(result)) {
      if (isAtomCommandInterrupted(result)) return;
      const cause = squashAtomCommandFailure(result);
      setError(
        cause instanceof Error
          ? (errorDisplayMessage(cause, resolveMessage) ?? cause.message)
          : gt("Could not apply the imported preferences."),
      );
      return;
    }
    toastManager.add(
      stackedThreadToast({
        type: "success",
        title: gt("Imported environment preferences"),
        description: gt(
          "{count, plural, one {Applied {count} portable preference to {environment}.} other {Applied {count} portable preferences to {environment}.}}",
          { count: prepared.appliedKeys.length, environment: targetLabel },
        ),
      }),
    );
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setJsonText("");
          setFileError(null);
          setError(null);
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogPopup className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            <T>Import preferences JSON</T>
          </DialogTitle>
          <DialogDescription>
            <T>
              Choose an exported preferences file or a <code>settings.json</code> file to apply its
              portable preferences to <Var>{targetLabel}</Var>.
            </T>
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(event) => void handleFileChange(event)}
              />
              <Button
                size="sm"
                variant="outline"
                disabled={importing}
                onClick={() => fileInputRef.current?.click()}
              >
                <UploadIcon className="size-3.5" />
                <T>Choose JSON file…</T>
              </Button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground" htmlFor="portable-prefs-json">
                <T>Or paste JSON</T>
              </label>
              <Textarea
                id="portable-prefs-json"
                rows={6}
                spellCheck={false}
                value={jsonText}
                disabled={importing}
                placeholder={
                  // oxlint-disable-next-line t3code/no-untranslated-copy -- example JSON
                  '{\n  "format": "arclight-environment-preferences",\n  "schemaVersion": 1,\n  "preferences": { ... }\n}'
                }
                onChange={(event) => {
                  setJsonText(event.target.value);
                  setFileError(null);
                  setError(null);
                }}
              />
            </div>

            {fileError ? (
              <Alert variant="error">
                <AlertDescription>{fileError}</AlertDescription>
              </Alert>
            ) : trimmed.length > 0 && !parsed ? (
              <Alert variant="warning">
                <AlertDescription>
                  <T>Could not parse valid preferences JSON.</T>
                </AlertDescription>
              </Alert>
            ) : prepared ? (
              <Alert variant={prepared.appliedKeys.length > 0 ? "info" : "warning"}>
                <AlertDescription>
                  <div className="space-y-1">
                    <p>
                      {prepared.appliedKeys.length > 0
                        ? gt(
                            "{count, plural, one {Ready to apply {count} portable preference.} other {Ready to apply {count} portable preferences.}}",
                            { count: prepared.appliedKeys.length },
                          )
                        : gt("No compatible portable preferences were found in this JSON.")}
                    </p>
                    {parsed && parsed.ignoredKeys.length > 0 ? (
                      <p className="text-xs opacity-85">
                        {gt(
                          "{count, plural, one {{count} host-specific or sensitive entry will be ignored.} other {{count} host-specific or sensitive entries will be ignored.}}",
                          { count: parsed.ignoredKeys.length },
                        )}
                      </p>
                    ) : null}
                    {prepared.skippedManagedKeys.length > 0 ? (
                      <p className="text-xs opacity-85">
                        {gt(
                          "{count, plural, one {{count} preference is locked by organization policy and will be skipped.} other {{count} preferences are locked by organization policy and will be skipped.}}",
                          { count: prepared.skippedManagedKeys.length },
                        )}
                      </p>
                    ) : null}
                    {prepared.skippedUnavailableModelKeys.length > 0 ? (
                      <p className="text-xs opacity-85">
                        {gt(
                          "{count, plural, one {{count} model selection is not available here and will be skipped.} other {{count} model selections are not available here and will be skipped.}}",
                          { count: prepared.skippedUnavailableModelKeys.length },
                        )}
                      </p>
                    ) : null}
                  </div>
                </AlertDescription>
              </Alert>
            ) : null}

            <p className="text-xs text-muted-foreground">
              <T>
                Secrets, provider credentials, host paths, MCP servers, project scripts, and
                automatic resume or cleanup rules are never imported.
              </T>
            </p>

            {error ? (
              <Alert variant="error">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
          </div>
        </DialogPanel>
        <DialogFooter>
          <DialogClose render={<Button size="sm" variant="outline" />}>
            <T>Cancel</T>
          </DialogClose>
          <Button
            size="sm"
            disabled={importing || !prepared || prepared.appliedKeys.length === 0}
            onClick={() => void handleImport()}
          >
            {importing ? <T>Importing…</T> : <T>Import preferences</T>}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}

function LegacyT3ImportSettingsRow({
  environment,
  environmentLabel,
}: {
  readonly environment: EnvironmentPresentation;
  readonly environmentLabel: string;
}) {
  const gt = useGT();
  const setting = useSearchableSetting();
  const [dialogOpen, setDialogOpen] = useState(false);
  const canWriteSettings = useEnvironmentScope(environment.environmentId, AuthSettingsWriteScope);
  const supportsLegacyImport =
    environment.serverConfig?.environment.capabilities.legacyT3SettingsImport === true;
  const shouldQueryDefault = supportsLegacyImport && canWriteSettings;

  return (
    <>
      {shouldQueryDefault ? (
        <LegacyT3ImportDetectedRow
          environmentId={environment.environmentId}
          environmentLabel={environmentLabel}
          dialogOpen={dialogOpen}
          onDialogOpenChange={setDialogOpen}
        />
      ) : (
        <SettingsRow
          {...setting("import-legacy-t3-settings")}
          description={gt(
            "Explicitly import portable display, model, and workspace preferences from an existing T3 Code installation on this machine without touching secrets or host paths.",
          )}
          status={
            !supportsLegacyImport
              ? gt("This environment's server does not support legacy T3 Code import.")
              : gt("This connection lacks permission to change settings on this environment.")
          }
          control={
            <Button size="sm" variant="outline" disabled>
              <FolderInputIcon className="size-3.5" />
              <T>Import from T3 Code…</T>
            </Button>
          }
        />
      )}
    </>
  );
}

function LegacyT3ImportDetectedRow({
  environmentId,
  environmentLabel,
  dialogOpen,
  onDialogOpenChange,
}: {
  readonly environmentId: EnvironmentId;
  readonly environmentLabel: string;
  readonly dialogOpen: boolean;
  readonly onDialogOpenChange: (open: boolean) => void;
}) {
  const gt = useGT();
  const setting = useSearchableSetting();
  const statusResult = useAtomValue(
    serverEnvironment.legacyT3SettingsStatus({ environmentId, input: {} }),
  );
  const inspection = AsyncResult.isSuccess(statusResult) ? statusResult.value : null;

  return (
    <>
      <SettingsRow
        {...setting("import-legacy-t3-settings")}
        description={gt(
          "Explicitly import portable display, model, and workspace preferences from an existing T3 Code installation on this machine without touching secrets or host paths.",
        )}
        status={inspection ? inspectStatusMessage(gt, inspection) : undefined}
        control={
          <Button size="sm" variant="outline" onClick={() => onDialogOpenChange(true)}>
            <FolderInputIcon className="size-3.5" />
            <T>Import from T3 Code…</T>
          </Button>
        }
      />
      <ImportLegacyT3Dialog
        open={dialogOpen}
        onOpenChange={onDialogOpenChange}
        environmentId={environmentId}
        environmentLabel={environmentLabel}
        initialInspection={inspection}
      />
    </>
  );
}

export function EnvironmentPreferencesTransferSection() {
  const gt = useGT();
  const setting = useSearchableSetting();
  const { scope, environment } = useSettingsScope();
  const { environments: allEnvironments } = useEnvironments();
  const connectedAll = allEnvironments.filter(
    (entry) => entry.connection.phase === "connected" && entry.serverConfig !== null,
  );
  const writableAllSet = useEnvironmentsWithScope(connectedAll, AuthSettingsWriteScope);
  const writableAll = connectedAll.filter((entry) => writableAllSet.has(entry.environmentId));

  const [copyDialogOpen, setCopyDialogOpen] = useState(false);
  const [importJsonDialogOpen, setImportJsonDialogOpen] = useState(false);

  const isSingleEnvironmentScope = scope.environmentIds.length === 1 && environment !== null;
  const targetEnvironment = isSingleEnvironmentScope ? environment : null;
  const targetLabel = targetEnvironment
    ? settingsScopeEnvironmentLabel(targetEnvironment, allEnvironments)
    : "";
  const canWriteTarget =
    targetEnvironment !== null && writableAllSet.has(targetEnvironment.environmentId);

  const canCopyAcrossEnvironments =
    connectedAll.length >= 2 &&
    writableAll.some((target) =>
      connectedAll.some((source) => source.environmentId !== target.environmentId),
    );

  const handleExport = () => {
    if (!targetEnvironment?.serverConfig) return;
    const json = serializePortableEnvironmentSettings(targetEnvironment.serverConfig.settings, {
      sourceEnvironmentLabel: targetLabel,
    });
    downloadJsonFile(`arclight-preferences-${toFileSlug(targetLabel)}.json`, json);
    toastManager.add(
      stackedThreadToast({
        type: "success",
        title: gt("Exported environment preferences"),
        description: gt(
          "Saved portable preferences for {environment}. Secrets and host-specific paths were excluded.",
          { environment: targetLabel },
        ),
      }),
    );
  };

  return (
    <SettingsSection id="preferences-transfer" title={gt("Configuration & migration")}>
      {targetEnvironment ? (
        <LegacyT3ImportSettingsRow environment={targetEnvironment} environmentLabel={targetLabel} />
      ) : (
        <SettingsRow
          {...setting("import-legacy-t3-settings")}
          description={gt(
            "Explicitly import portable display, model, and workspace preferences from an existing T3 Code installation on one environment at a time.",
          )}
          status={gt(
            "Select a single connected environment in the scope bar to import from T3 Code.",
          )}
          control={
            <Button size="sm" variant="outline" disabled>
              <FolderInputIcon className="size-3.5" />
              <T>Import from T3 Code…</T>
            </Button>
          }
        />
      )}

      <SettingsRow
        {...setting("copy-environment-preferences")}
        description={gt(
          "Copy portable preferences from one connected environment to another without transferring secrets, provider credentials, or host paths.",
        )}
        status={
          connectedAll.length < 2
            ? gt("Connect at least two environments to copy preferences between them.")
            : !canCopyAcrossEnvironments
              ? gt("You need settings write permission on a target environment.")
              : undefined
        }
        control={
          <Button
            size="sm"
            variant="outline"
            disabled={!canCopyAcrossEnvironments}
            onClick={() => setCopyDialogOpen(true)}
          >
            <CopyIcon className="size-3.5" />
            <T>Copy to environment…</T>
          </Button>
        }
      />

      <SettingsRow
        {...setting("export-import-environment-preferences")}
        description={gt(
          "Export portable preferences as JSON to share or back up, or import a preferences file or settings.json without secrets or host paths.",
        )}
        status={
          !targetEnvironment
            ? gt("Select a single connected environment to export or import a JSON file.")
            : !canWriteTarget
              ? gt("Export is available, but importing requires settings write permission.")
              : undefined
        }
        control={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={!targetEnvironment?.serverConfig}
              onClick={handleExport}
            >
              <DownloadIcon className="size-3.5" />
              <T>Export JSON</T>
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!targetEnvironment?.serverConfig || !canWriteTarget}
              onClick={() => setImportJsonDialogOpen(true)}
            >
              <UploadIcon className="size-3.5" />
              <T>Import JSON…</T>
            </Button>
          </div>
        }
      />

      <CopyEnvironmentPreferencesDialog
        open={copyDialogOpen}
        onOpenChange={setCopyDialogOpen}
        connectedEnvironments={connectedAll}
        writableTargets={writableAll}
        defaultSourceId={targetEnvironment?.environmentId ?? connectedAll[0]?.environmentId ?? null}
      />

      {targetEnvironment ? (
        <ImportPreferencesJsonDialog
          open={importJsonDialogOpen}
          onOpenChange={setImportJsonDialogOpen}
          targetEnvironment={targetEnvironment}
          targetLabel={targetLabel}
        />
      ) : null}
    </SettingsSection>
  );
}

/**
 * First-run migration band shown on the Welcome page only when this environment supports
 * legacy T3 import and actually detects portable preferences in `~/.t3/userdata/settings.json`.
 */
export function WelcomeLegacyT3ImportSection({
  environmentId,
  disabled = false,
}: {
  readonly environmentId: EnvironmentId;
  readonly disabled?: boolean;
}) {
  const serverConfig = useAtomValue(serverEnvironment.configValueAtom(environmentId));
  const canWriteSettings = useEnvironmentScope(environmentId, AuthSettingsWriteScope);
  const supportsLegacyImport =
    serverConfig?.environment.capabilities.legacyT3SettingsImport === true;

  if (!supportsLegacyImport || !canWriteSettings) return null;

  return <WelcomeLegacyT3ImportBand environmentId={environmentId} disabled={disabled} />;
}

function WelcomeLegacyT3ImportBand({
  environmentId,
  disabled,
}: {
  readonly environmentId: EnvironmentId;
  readonly disabled: boolean;
}) {
  const gt = useGT();
  const statusResult = useAtomValue(
    serverEnvironment.legacyT3SettingsStatus({ environmentId, input: {} }),
  );
  const importLegacy = useAtomCommand(serverEnvironment.importLegacyT3Settings, {
    reportFailure: false,
  });
  const [importing, setImporting] = useState(false);
  const [importedCount, setImportedCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!AsyncResult.isSuccess(statusResult)) return null;
  const inspection = statusResult.value;
  if (inspection.status !== "ready" || inspection.portableKeys.length === 0) return null;

  const handleImport = async () => {
    if (importing || disabled || importedCount !== null) return;
    setImporting(true);
    setError(null);
    const result = await importLegacy({ environmentId, input: {} });
    setImporting(false);
    if (AsyncResult.isFailure(result)) {
      if (isAtomCommandInterrupted(result)) return;
      const cause = squashAtomCommandFailure(result);
      setError(
        cause instanceof Error
          ? (errorDisplayMessage(cause, resolveMessage) ?? cause.message)
          : gt("Could not import T3 Code preferences."),
      );
      return;
    }
    setImportedCount(result.value.appliedKeys.length);
  };

  return (
    <section className="grid gap-x-10 border-b border-border/60 py-4 sm:grid-cols-[6rem_minmax(0,1fr)]">
      <h2 className="text-sm leading-10 text-muted-foreground">
        <T>Migration</T>
      </h2>
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3 py-1.5">
          <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-medium text-foreground">
              <T>Import preferences from T3 Code</T>
            </p>
            <p className="text-xs text-muted-foreground">
              {gt(
                "{count, plural, one {Found {count} portable preference in {path}. Secrets, host paths, and provider credentials are not imported.} other {Found {count} portable preferences in {path}. Secrets, host paths, and provider credentials are not imported.}}",
                { count: inspection.portableKeys.length, path: inspection.sourcePath },
              )}
            </p>
          </div>
          {importedCount !== null ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <CheckIcon className="size-3.5 text-success" />
              {gt(
                "{count, plural, one {Imported {count} preference} other {Imported {count} preferences}}",
                { count: importedCount },
              )}
            </span>
          ) : (
            <Button
              size="sm"
              variant="outline"
              disabled={disabled || importing}
              onClick={() => void handleImport()}
            >
              <FolderInputIcon className="size-3.5" />
              {importing ? <T>Importing…</T> : <T>Import preferences</T>}
            </Button>
          )}
        </div>
        {error ? <p className="text-xs text-destructive">{error}</p> : null}
      </div>
    </section>
  );
}
