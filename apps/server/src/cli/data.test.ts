// @effect-diagnostics nodeBuiltinImport:off
import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, it } from "vite-plus/test";

import { importArclightData } from "./data.ts";

it("copies a WAL snapshot, isolates authorization, and retries after an interrupted import", async () => {
  const root = await fs.mkdtemp(join(tmpdir(), "arclight-import-test-"));
  try {
    const source = join(root, ".t3", "userdata");
    const target = join(root, "arclight");
    await fs.mkdir(join(source, "attachments"), { recursive: true });
    const bytes = Buffer.from("import fixture attachment");
    await fs.writeFile(join(source, "attachments", "file.txt"), bytes);
    await fs.writeFile(join(source, "environment-id"), "legacy-environment");
    await fs.writeFile(
      join(source, "settings.json"),
      JSON.stringify({ responseStreamingMode: "token", continueThreadsAfterServerUpdate: true }),
    );
    using old = new DatabaseSync(join(source, "statev2.sqlite"));
    old.exec(`
      PRAGMA journal_mode=WAL;
      CREATE TABLE effect_sql_migrations (migration_id INTEGER);
      INSERT INTO effect_sql_migrations VALUES (1);
      CREATE TABLE projection_projects (project_id TEXT);
      INSERT INTO projection_projects VALUES ('one'), ('two');
      CREATE TABLE orchestration_v2_projection_threads (thread_id TEXT, archived_at TEXT);
      INSERT INTO orchestration_v2_projection_threads VALUES ('a', NULL), ('b', NULL), ('c', 'archived');
      CREATE TABLE orchestration_v2_projection_messages (message_id TEXT, text TEXT);
      INSERT INTO orchestration_v2_projection_messages VALUES ('one', 'message fixture');
      CREATE TABLE auth_sessions (session_id TEXT);
      INSERT INTO auth_sessions VALUES ('upstream-session');
      CREATE TABLE peer_environment_links (id TEXT);
      INSERT INTO peer_environment_links VALUES ('upstream-peer');
      CREATE TABLE layout_command_approvals (id TEXT);
      INSERT INTO layout_command_approvals VALUES ('upstream-approval');
      CREATE TABLE scheduled_tasks (enabled INTEGER, next_run_at TEXT, webhook_token TEXT, webhook_secret TEXT);
      INSERT INTO scheduled_tasks VALUES (1, 'soon', 'token', 'secret');
    `);
    const input = { source, baseDir: target, includeSettings: true };
    await expect(
      importArclightData({
        ...input,
        beforePublish: () => Promise.reject(new Error("injected publish failure")),
      }),
    ).rejects.toThrow("publishing the imported data");
    expect(await fs.readdir(root)).toEqual([".t3"]);

    const imported = await importArclightData(input);
    expect(imported).toMatchObject({
      projects: 2,
      threads: 3,
      messages: 1,
      attachments: 1,
      pausedTasks: 1,
      alreadyImported: false,
    });
    const retry = await importArclightData(input);
    expect(retry).toEqual({ ...imported, alreadyImported: true });
    const state = join(target, "userdata");
    using copy = new DatabaseSync(join(state, "statev2.sqlite"), { readOnly: true });
    expect(
      copy
        .prepare(
          "SELECT archived_at FROM orchestration_v2_projection_threads WHERE thread_id = 'c'",
        )
        .get(),
    ).toMatchObject({ archived_at: "archived" });
    expect(
      copy.prepare("SELECT text FROM orchestration_v2_projection_messages").get(),
    ).toMatchObject({ text: "message fixture" });
    for (const table of ["auth_sessions", "peer_environment_links", "layout_command_approvals"]) {
      expect(copy.prepare("SELECT * FROM " + table).all()).toEqual([]);
      expect(old.prepare("SELECT * FROM " + table).all()).toHaveLength(1);
    }
    expect(copy.prepare("SELECT * FROM scheduled_tasks").get()).toMatchObject({
      enabled: 0,
      next_run_at: null,
      webhook_token: null,
      webhook_secret: null,
    });
    expect(old.prepare("SELECT enabled FROM scheduled_tasks").get()).toMatchObject({ enabled: 1 });
    const digest = (value: Uint8Array) => createHash("sha256").update(value).digest("hex");
    expect(digest(await fs.readFile(join(state, "attachments", "file.txt")))).toBe(digest(bytes));
    expect(JSON.parse(await fs.readFile(join(state, "settings.json"), "utf8"))).toMatchObject({
      responseStreamingMode: "token",
      continueThreadsAfterServerUpdate: false,
    });
    await expect(fs.stat(join(state, "environment-id"))).rejects.toMatchObject({ code: "ENOENT" });
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});
