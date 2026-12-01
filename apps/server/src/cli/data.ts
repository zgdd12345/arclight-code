// @effect-diagnostics nodeBuiltinImport:off
// node:sqlite supplies the online snapshot API. Staging and the final rename share one filesystem.
import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { backup, DatabaseSync } from "node:sqlite";
import { assertArclightHome, assertManagedPath } from "@t3tools/shared/arclightHomeOwnership";
import { configuredArclightHome } from "@t3tools/shared/arclightProduct";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import { Argument, Command, Flag } from "effect/cli";
import * as CliError from "effect/cli/CliError";
import { migrationManifest } from "../persistence/Migrations.ts";
import { expandHomePath, resolveBaseDir } from "../os-jank.ts";
import { baseDirFlag } from "./config.ts";

const IMPORT_RECEIPT = "arclight-import.json";

async function optional<T>(operation: Promise<T>): Promise<T | undefined> {
  try {
    return await operation;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}

function sanitizeSnapshot(database: DatabaseSync) {
  const names = new Set(
    database
      .prepare("SELECT name FROM sqlite_schema WHERE type = 'table'")
      .all()
      .map((row) => String(row.name)),
  );
  if (!names.has("effect_sql_migrations") || !names.has("projection_projects")) {
    throw new Error("The source must be a T3 Code statev2.sqlite database.");
  }
  const lastKnownMigration = migrationManifest.at(-1)?.[0] ?? 0;
  const migration = database
    .prepare("SELECT MAX(migration_id) AS id FROM effect_sql_migrations")
    .get();
  if (Number(migration?.id) > lastKnownMigration) {
    throw new Error("Upgrade Arclight Code before importing this newer database.");
  }
  database.exec("PRAGMA secure_delete = ON; BEGIN IMMEDIATE");
  for (const table of [
    "auth_connect_devices",
    "auth_sessions",
    "auth_pairing_links",
    "peer_environment_links",
    "layout_command_approvals",
    "provider_session_runtime",
    "orchestration_v2_projection_provider_session_bindings",
    "orchestration_v2_effect_outbox",
    "orchestration_v2_thread_launch_workflows",
    "scheduled_task_webhook_replay_keys",
    "scheduled_task_webhook_pending",
    "scheduled_task_webhook_relay_deliveries",
    "workflow_hooks",
    "workflow_mail",
    "workflow_pool_places",
    "workflow_triggers",
  ]) {
    if (names.has(table)) database.exec("DELETE FROM " + table);
  }
  const pausedTasks = names.has("scheduled_tasks")
    ? Number(
        database.prepare("SELECT COUNT(*) AS count FROM scheduled_tasks WHERE enabled = 1").get()
          ?.count,
      )
    : 0;
  if (names.has("scheduled_tasks")) {
    database.exec("UPDATE scheduled_tasks SET enabled = 0, next_run_at = NULL");
    const columns = database.prepare("PRAGMA table_info(scheduled_tasks)").all();
    if (columns.some((column) => column.name === "webhook_token")) {
      database.exec("UPDATE scheduled_tasks SET webhook_token = NULL, webhook_secret = NULL");
    }
  }
  database.exec("COMMIT");
  if (database.prepare("PRAGMA quick_check").get()?.quick_check !== "ok") {
    throw new Error("The staged database failed SQLite's integrity check.");
  }
  const count = (table: string): number =>
    names.has(table)
      ? Number(database.prepare("SELECT COUNT(*) AS count FROM " + table).get()?.count)
      : 0;
  return {
    projects: count("projection_projects"),
    threads: names.has("orchestration_v2_projection_threads")
      ? count("orchestration_v2_projection_threads")
      : count("projection_threads"),
    messages: names.has("orchestration_v2_projection_messages")
      ? count("orchestration_v2_projection_messages")
      : count("projection_thread_messages"),
    pausedTasks,
  };
}

async function copyAttachments(sourceDir: string, targetDir: string): Promise<number> {
  assertManagedPath(sourceDir);
  const entries = await optional(fs.readdir(sourceDir, { withFileTypes: true }));
  if (entries === undefined) return 0;
  await fs.mkdir(targetDir, { mode: 0o700 });
  let count = 0;
  for (const entry of entries) {
    if (
      entry.name.startsWith("pending-") ||
      entry.name === "_pending" ||
      entry.name.endsWith(".part")
    )
      continue;
    const source = path.join(sourceDir, entry.name);
    const target = path.join(targetDir, entry.name);
    if (entry.isDirectory()) {
      count += await copyAttachments(source, target);
    } else {
      if (!entry.isFile()) throw new Error("Cannot import a non-file attachment: " + source);
      const contents = await fs.readFile(source);
      await fs.writeFile(target, contents, { mode: 0o600, flag: "wx" });
      const digest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
      if (digest(contents) !== digest(await fs.readFile(target))) {
        throw new Error("The copied attachment failed verification: " + source);
      }
      count++;
    }
  }
  return count;
}

export async function importArclightData(input: {
  readonly source: string;
  readonly baseDir: string;
  readonly includeSettings: boolean;
  readonly beforePublish?: () => Promise<void>;
}) {
  assertArclightHome(input.baseDir);
  const source = await fs.realpath(input.source);
  const sourceDb = path.join(source, "statev2.sqlite");
  const target = path.resolve(input.baseDir);
  const settings = input.includeSettings;
  const existing = await optional(fs.lstat(target));
  if (existing !== undefined) {
    const receiptFile = path.join(target, IMPORT_RECEIPT);
    assertManagedPath(receiptFile);
    const text = await optional(fs.readFile(receiptFile, "utf8"));
    const receipt = text === undefined ? undefined : JSON.parse(text);
    if (receipt?.source === source && receipt?.settings === settings) {
      return { ...receipt, alreadyImported: true };
    }
    throw new Error(
      "Choose a new Arclight Code data directory. The target already exists: " + target,
    );
  }
  assertManagedPath(sourceDb);
  await fs.mkdir(path.dirname(target), { recursive: true });
  const staging = await fs.mkdtemp(path.join(path.dirname(target), ".arclight-import-"));
  let phase = "creating the SQLite snapshot";
  try {
    const state = path.join(staging, "userdata");
    await fs.mkdir(state, { mode: 0o700 });
    const stagedDb = path.join(state, "statev2.sqlite");
    using sourceDatabase = new DatabaseSync(sourceDb, { readOnly: true });
    await backup(sourceDatabase, stagedDb);
    phase = "validating the imported history";
    const history = (() => {
      using snapshot = new DatabaseSync(stagedDb, { enableForeignKeyConstraints: false });
      return sanitizeSnapshot(snapshot);
    })();
    phase = "copying attachments";
    const attachments = await copyAttachments(
      path.join(source, "attachments"),
      path.join(state, "attachments"),
    );
    phase = "preparing settings";
    const preferences: Record<string, unknown> = {};
    if (settings) {
      const settingsPath = path.join(source, "settings.json");
      assertManagedPath(settingsPath);
      const raw = await optional(fs.readFile(settingsPath, "utf8"));
      const legacy = raw === undefined ? {} : JSON.parse(raw);
      for (const key of [
        "favorites",
        "providerModelPreferences",
        "responseStreamingMode",
        "defaultThreadEnvMode",
        "worktreeSubmodules",
      ]) {
        if (Object.hasOwn(legacy, key)) preferences[key] = legacy[key];
      }
    }
    await fs.writeFile(
      path.join(state, "settings.json"),
      JSON.stringify({
        ...preferences,
        continueThreadsAfterServerUpdate: false,
        autoResumeLimitedThreads: false,
        workflowsEnabled: false,
        storageCleanup: { worktreeOnDelete: false },
      }),
      { mode: 0o600 },
    );
    const receipt = { source, settings, ...history, attachments };
    await fs.writeFile(path.join(staging, IMPORT_RECEIPT), JSON.stringify(receipt), {
      mode: 0o600,
    });
    phase = "publishing the imported data";
    await input.beforePublish?.();
    await fs.rename(staging, target);
    return { ...receipt, alreadyImported: false };
  } catch (cause) {
    throw new Error(
      "Import failed while " +
        phase +
        ": " +
        (cause instanceof Error ? cause.message : String(cause)),
      { cause },
    );
  } finally {
    await fs.rm(staging, { recursive: true, force: true });
  }
}

const importCommand = Command.make("import", {
  source: Argument.String("source").pipe(
    Argument.withDescription("Path to the old userdata directory containing statev2.sqlite."),
  ),
  baseDir: baseDirFlag,
  includeSettings: Flag.Boolean("include-settings").pipe(
    Flag.withDescription("Copy display, model, and workspace preferences."),
  ),
}).pipe(
  Command.withDescription(
    "Copy project history and attachments into a new Arclight Code data directory.",
  ),
  Command.withHandler((flags) =>
    Effect.gen(function* () {
      const configuredHome = yield* configuredArclightHome;
      const baseDir = yield* resolveBaseDir(
        Option.getOrUndefined(Option.orElse(flags.baseDir, () => configuredHome)),
      );
      const source = yield* expandHomePath(flags.source);
      const result = yield* Effect.tryPromise({
        try: () => importArclightData({ source, baseDir, includeSettings: flags.includeSettings }),
        catch: (cause) =>
          new CliError.UserError({ cause: cause instanceof Error ? cause.message : String(cause) }),
      });
      yield* Console.log(result);
      yield* Console.log(
        "Connect clients and authorize providers again. Enable imported tasks in Settings when you want them to run here.",
      );
    }),
  ),
);

export const dataCommand = Command.make("data").pipe(
  Command.withDescription("Manage Arclight Code data."),
  Command.withSubcommands([importCommand]),
);
