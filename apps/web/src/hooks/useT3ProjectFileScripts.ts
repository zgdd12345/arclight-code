import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import {
  ARCLIGHT_PROJECT_FILE_NAME,
  PROJECT_FILE_NAMES,
  type EnvironmentId,
  type ProjectFileName,
  type ProjectReadFileResult,
  type T3ProjectFileScript,
} from "@t3tools/contracts";
import { decodeProjectConfig } from "@t3tools/shared/t3ProjectFile";
import * as Cause from "effect/Cause";
import { AsyncResult, Atom } from "effect/reactivity";

import { useFilesystemReadAccess } from "~/state/filesystem";
import { projectEnvironment } from "~/state/projects";

const NO_SCRIPTS: ReadonlyArray<T3ProjectFileScript> = [];
const DISABLED = Atom.make(AsyncResult.initial<ProjectReadFileResult, never>());

export function useT3ProjectFileState(environmentId: EnvironmentId, cwd: string | null) {
  const access = useFilesystemReadAccess(environmentId);
  const atom = cwd !== null && access.canReadFiles
    ? projectEnvironment.readConfigFile(environmentId, cwd)
    : DISABLED;
  const result = useAtomValue(atom);
  const refresh = useAtomRefresh(atom);
  const loaded = result._tag === "Success" ? decodeProjectConfig(result.value) : null;
  const error = result._tag === "Failure" ? Cause.squash(result.cause) : null;
  const failedPath = typeof error === "object" && error !== null && "relativePath" in error
    ? error.relativePath
    : null;
  const fileName: ProjectFileName = loaded?.name ??
    PROJECT_FILE_NAMES.find((name) => name === failedPath) ??
    ARCLIGHT_PROJECT_FILE_NAME;
  const status = access.isPending || result.waiting
    ? "loading"
    : loaded?.config
      ? "valid"
      : loaded !== null || error !== null
        ? "invalid"
        : "missing";
  return { status, fileName, scripts: loaded?.config?.scripts ?? NO_SCRIPTS, refresh };
}
