import {
  ProjectId,
  repositoryGroupingKeyOf,
  UsageReadError,
  type UsageProject,
} from "@t3tools/contracts";
import type { UsageRecord } from "@t3tools/provider-core/server/usage";
import * as NodeSqliteClient from "@t3tools/shared/nodeSqliteClient";
import { normalizeProjectPathForComparison } from "@t3tools/shared/path";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";

import * as ServerEnvironment from "../environment/ServerEnvironment.ts";
import * as RepositoryIdentityResolver from "../project/RepositoryIdentityResolver.ts";

interface ProjectAttribution {
  readonly projects: readonly UsageProject[];
  readonly keyForRecord: (record: UsageRecord) => string | undefined;
}

export class UsageProjects extends Context.Service<
  UsageProjects,
  {
    readonly resolve: (
      records: Iterable<UsageRecord>,
    ) => Effect.Effect<ProjectAttribution, UsageReadError>;
  }
>()("@zgdd12345/arclight-code/usage/UsageProjects") {}

function addUnique<K, V>(map: Map<K, V | null>, key: K, value: V) {
  const previous = map.get(key);
  map.set(key, previous === undefined || previous === value ? value : null);
}

const repositoryProjectKey = (key: string) => `repository:${key}`;
const sessionKey = (provider: string, id: string) => `${provider}\u0000${id}`;
const encodeSessionIds = Schema.encodeSync(Schema.fromJsonString(Schema.Array(Schema.String)));

const make = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const path = yield* Path.Path;
  const identities = yield* RepositoryIdentityResolver.RepositoryIdentityResolver;
  const environment = yield* ServerEnvironment.ServerEnvironmentIdentity;

  const resolve = Effect.fn("UsageProjects.resolve")(function* (records: Iterable<UsageRecord>) {
    const sessions = new Map<string, UsageRecord["workspace"]>();
    const nativeIds = new Set<string>();
    for (const record of records) {
      if (!record.sessionId) continue;
      nativeIds.add(record.sessionId);
      const key = sessionKey(record.provider, record.sessionId);
      if (!sessions.has(key) || (sessions.get(key) === undefined && record.workspace)) {
        sessions.set(key, record.workspace);
      }
    }
    const sessionIds = encodeSessionIds([...nativeIds]);
    const environmentId = yield* environment.getEnvironmentId;
    const [projectRows, bindings, checkouts] = yield* Effect.all([
      sql<{
        readonly project_id: string;
        readonly workspace_root: string;
        readonly title: string;
        readonly deleted_at: string | null;
      }>`
        SELECT project_id, workspace_root, title, deleted_at FROM projection_projects
        ORDER BY deleted_at IS NOT NULL, has_custom_title DESC, project_id
      `.pipe(NodeSqliteClient.readOnly),
      sql<{
        readonly provider: string;
        readonly native_id: string;
        readonly project_id: string;
      }>`
        WITH session_ids AS (SELECT value FROM json_each(${sessionIds}))
        SELECT CASE native.driver WHEN 'claudeAgent' THEN 'claude' ELSE native.driver END AS provider,
          native.native_id, thread.project_id
        FROM (
          SELECT thread_id, driver, json_extract(payload_json, '$.nativeThreadRef.nativeId') AS native_id
          FROM orchestration_v2_projection_provider_threads
          WHERE json_extract(payload_json, '$.nativeThreadRef.nativeId') IN session_ids
          UNION ALL
          SELECT attempt.thread_id, provider_thread.driver,
            json_extract(attempt.payload_json, '$.nativeThreadId') AS native_id
          FROM orchestration_v2_projection_run_attempts AS attempt
          JOIN orchestration_v2_projection_provider_threads AS provider_thread
            ON provider_thread.provider_thread_id = attempt.provider_thread_id
          WHERE json_extract(attempt.payload_json, '$.nativeThreadId') IN session_ids
        ) AS native
        JOIN orchestration_v2_projection_threads AS thread ON thread.thread_id = native.thread_id
      `.pipe(NodeSqliteClient.readOnly),
      sql<{ readonly project_id: string; readonly cwd: string }>`
        SELECT DISTINCT project_id, json_extract(payload_json, '$.worktreePath') AS cwd
        FROM orchestration_v2_projection_threads
        WHERE json_type(payload_json, '$.worktreePath') = 'text'
      `.pipe(NodeSqliteClient.readOnly),
    ]).pipe(
      Effect.mapError(
        (cause) =>
          new UsageReadError({
            reason: "scanFailed",
            detail: "Could not read project usage attribution.",
            cause,
          }),
      ),
    );

    const projectBySession = new Map<string, string | null>();
    for (const binding of bindings) {
      const key = sessionKey(binding.provider, binding.native_id);
      if (sessions.has(key)) addUnique(projectBySession, key, binding.project_id);
    }
    const usedProjectIds = new Set(projectBySession.values());
    const recordedRepositories = new Map<string, string | null>();
    for (const [key, projectId] of projectBySession) {
      const repositoryKey = sessions.get(key)?.repositoryKey;
      if (projectId && repositoryKey) addUnique(recordedRepositories, projectId, repositoryKey);
    }

    const projectsById = new Map(
      yield* Effect.forEach(
        projectRows.filter((row) => row.deleted_at === null || usedProjectIds.has(row.project_id)),
        Effect.fnUntraced(function* (row) {
          const identity = yield* identities.resolve(row.workspace_root);
          const repositoryKey = identity
            ? repositoryGroupingKeyOf(identity)
            : recordedRepositories.get(row.project_id);
          const project: UsageProject = {
            projectId: ProjectId.make(row.project_id),
            key: repositoryKey
              ? repositoryProjectKey(repositoryKey)
              : `project:${environmentId.length}:${environmentId}${row.project_id}`,
            title: row.title.trim() || path.basename(row.workspace_root) || row.project_id,
          };
          return [row.project_id, project] as const;
        }),
        { concurrency: 4 },
      ),
    );
    const projects = [...projectsById.values()];
    const knownKeys = new Set(projects.map((project) => project.key));
    const paths = new Map<string, string | null>();
    for (const row of projectRows) {
      if (row.deleted_at === null) {
        addUnique(paths, normalizeProjectPathForComparison(row.workspace_root), row.project_id);
      }
    }
    for (const { project_id, cwd } of checkouts) {
      if (projectsById.has(project_id)) {
        addUnique(paths, normalizeProjectPathForComparison(cwd), project_id);
      }
    }
    const projectByDirectory = new Map<string, string | null>();
    const findProjectAt = (cwd: string) => {
      if (!path.isAbsolute(cwd)) return null;
      const normalized = normalizeProjectPathForComparison(path.normalize(cwd));
      const saved = projectByDirectory.get(normalized);
      if (saved !== undefined) return saved;
      let dir = normalized;
      let project: string | null = null;
      while (true) {
        const match = paths.get(dir);
        if (match !== undefined) {
          project = match;
          break;
        }
        const parent = path.dirname(dir);
        if (parent === dir) break;
        dir = parent;
      }
      projectByDirectory.set(normalized, project);
      return project;
    };

    const keyForWorkspace = (workspace: UsageRecord["workspace"]) => {
      const projectId = workspace?.cwd ? findProjectAt(workspace.cwd) : null;
      const project = projectId === null ? undefined : projectsById.get(projectId);
      if (project) return project.key;
      if (!workspace?.repositoryKey) return undefined;
      const key = repositoryProjectKey(workspace.repositoryKey);
      if (!knownKeys.has(key)) {
        knownKeys.add(key);
        projects.push({ key, title: workspace.repositoryKey });
      }
      return key;
    };
    const keyBySession = new Map<string, string | undefined>();
    for (const [key, workspace] of sessions) {
      const projectId = projectBySession.get(key);
      const boundProject = projectId ? projectsById.get(projectId) : undefined;
      keyBySession.set(key, boundProject?.key ?? keyForWorkspace(workspace));
    }

    return {
      projects,
      keyForRecord: (record) =>
        record.sessionId
          ? keyBySession.get(sessionKey(record.provider, record.sessionId))
          : keyForWorkspace(record.workspace),
    } satisfies ProjectAttribution;
  });

  return UsageProjects.of({ resolve });
});

export const layer = Layer.effect(UsageProjects, make);
