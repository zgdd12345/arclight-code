import type { EnvironmentId, T3ProjectFile } from "@t3tools/contracts";
import { decodeProjectConfig } from "@t3tools/shared/t3ProjectFile";
import { executeAtomQuery } from "@t3tools/client-runtime/state/runtime";
import { AsyncResult } from "effect/reactivity";

import { appAtomRegistry } from "~/rpc/atomRegistry";
import { projectEnvironment } from "~/state/projects";

export async function readT3ProjectFile(
  environmentId: EnvironmentId,
  workspaceRoot: string,
  signal?: AbortSignal,
): Promise<T3ProjectFile | null> {
  const result = await executeAtomQuery(
    appAtomRegistry,
    projectEnvironment.readConfigFile(environmentId, workspaceRoot),
    { reportDefect: false, reportFailure: false, signal },
  );
  return result._tag === "Success" ? (decodeProjectConfig(result.value)?.config ?? null) : null;
}

export function peekT3ProjectFile(
  environmentId: EnvironmentId,
  workspaceRoot: string,
): T3ProjectFile | null | undefined {
  const result = appAtomRegistry.get(
    projectEnvironment.readConfigFile(environmentId, workspaceRoot),
  );
  return AsyncResult.isSuccess(result)
    ? (decodeProjectConfig(result.value)?.config ?? null)
    : undefined;
}
