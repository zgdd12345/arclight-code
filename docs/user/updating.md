# Updating Arclight Code

Arclight Code clients and servers can run on different machines and must share a compatible orchestration protocol.

## Update a source checkout

Stop the running app, pull the latest changes in your `arclight-code` checkout, run `vp i`, and restart using the command you originally ran. Rebuild any CLI or desktop artifacts you use. See the [installation guide](./install.md).

For packages published by this project, use [Arclight Code releases](https://github.com/zgdd12345/arclight-code/releases).

## Update an upstream installation

The npm `t3` package, app store builds, and upstream installation scripts follow T3 Code's release feeds. Use the original installation method to update those builds. See the [upstream update guide](https://github.com/pingdotgg/t3code/blob/main/docs/user/updating.md).

## Continue threads after restarts

**Settings → Maintenance → Continue threads after restarts** is enabled by default. After an update, crash, or reboot (once Arclight Code starts again), supported active threads automatically resume—and threads waiting on subagents or monitors are woken and notified that background work stopped.

- Threads waiting for your approval/answer/secret—or archived, snoozed, or settled—are not auto-resumed.
- After 3 consecutive crash recoveries of an unfinished turn, the thread waits for your next message.
- Updating from V1? Read [Migrate threads from V1](./thread-migration.md).

## Update providers

Open **Settings → Providers** and click **Update now** on individual providers or **Update all** across connected environments. Running chats keep using their current CLI until they end; new sessions and model catalogs refresh automatically. (Provider update checks in **Settings → Maintenance** must be enabled to fetch model catalog updates.)

## Troubleshooting

- **Version mismatch**: Update whichever side (app or server) the connection notice names.
- If an update fails, confirm that you updated the host machine and that only one server is using the data directory.
- If the desktop app won't start, use **Copy details** in the recovery window for a bug report. You can rebuild the desktop app from a working checkout.
