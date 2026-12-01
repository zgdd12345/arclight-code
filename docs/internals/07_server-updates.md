# Server updates

## Launcher ownership and compatibility

A [stable launcher](../../apps/server/src/serviceLauncher.ts) owns the runtime selected by systemd,
launchd, or Task Scheduler and is the only runtime writer of durable service state. Server children
request updates over inherited IPC and never rewrite their service definition. Foreground CLI
processes do not self-update.

Remote updates replace only the server child, not the launcher, so every existing background service
lags behind after a launcher-protocol bump. Keep new server runtimes compatible with the previous
launcher protocol unless impossible, and validate protocol compatibility during preflight.

Installations use exact versions and stage/preflight before publishing an immutable runtime so
restarts never depend on npm cache eviction or a moving tag.

## Release source

Every install and update path resolves to this project's own releases. Upstream T3 Code builds report
product events by default, so a path that installs one turns telemetry back on.

- **One set of coordinates.** The CLI, service install, server self-update, SSH launches, and mobile
  release checks read [`arclightProduct.ts`](../../packages/shared/src/arclightProduct.ts) through
  [`cliRelease.ts`](../../packages/shared/src/cliRelease.ts). `scripts/install.sh`,
  `scripts/install.ps1`, and `scripts/npm-launcher/` run before dependencies exist and repeat the
  repository name, so change them together. WSL backends use the archive bundled in the desktop app.
- **Never hand out upstream commands.** Copyable commands and error text name the `arclight` CLI or
  the `ARCLIGHT_CLI_PACKAGE` npm package. `npx t3` or `t3 update` fetches a different product, and on
  a machine with both installed it acts on the wrong one.
- **Hosts download, clients only ask.** A client sends a target version and the host's own build picks
  the source, so updating a connected upstream host still installs upstream.
- **Desktop feeds are fixed at build time** from `T3CODE_DESKTOP_UPDATE_REPOSITORY` or
  `GITHUB_REPOSITORY`. A build with neither has no feed and never checks.
- **Mirrors.** `T3CODE_RELEASE_BASE_URL` replaces the download base. A managed policy's update mirror
  outranks it for `arclight update` and server updates.

## Commit boundary and database rollback

1. Record the pending update durably (atomic rename + fsync) before stopping the old child.
2. Refuse the update if a database snapshot will not fit on disk. After the old child exits, snapshot
   SQLite (main, WAL, SHM) once per update so failed trial migrations are reversible without down
   migrations. Never overwrite that snapshot on retry. Files outside SQLite (such as attachments)
   are outside this rollback boundary.
3. Start the new runtime as a trial. It must finish migrations, acquire fallible dependencies, bind
   HTTP, and hold long-running roots at the activation gate before reporting `prepared`.
4. Only after the launcher commits the new version durably and replies `committed` may the child
   release activation gates and accept work. A failed or timed-out trial stops and restores the
   snapshot before booting the old version.

## Client acknowledgement

An accepted update RPC is only pending. Clients correlate the launcher's update ID with the
reconnected ready state to distinguish commit from rollback. Desktop updates use a two-phase handoff
(prepare token while connected, commit after receiving it) because installing stops the bundled
backend.

## Recovering interrupted threads

- On startup, retire effects tied to the lost process before admitting new work.
- Persist restart-continuation intent in the durable outbox and wait for activation before running
  it so slow providers never delay readiness or the launcher's commit boundary.
- Cap consecutive crash recoveries per unfinished turn so a crashing turn cannot loop forever.
- Never auto-continue a turn that is archived, settled, snoozed, user-stopped, or waiting on a
  blocking user action (approval, question, or secret).
