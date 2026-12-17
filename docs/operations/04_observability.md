# Observability

Arclight keeps logs on stdout and spans in local NDJSON files.

## Local traces and event-loop stalls

Default trace paths (`server.trace.ndjson`), where `<home>` is the [data directory](../user/install.md#import-a-previous-installation):

- Production / explicit `--home-dir` / `ARCLIGHT_HOME`: `<home>/userdata/logs/server.trace.ndjson`
- Linked worktree dev run: `<worktree>/.arclight/userdata/logs/server.trace.ndjson`
- Non-worktree dev run: `<home>/dev/logs/server.trace.ndjson`

Summarize counts, rates, and latency percentiles offline (even while a server is stalled or stopped):

```sh
arclight trace summary --since 30m --limit 40
# Set T3CODE_TRACE_FILE=/path/to/server.trace.ndjson for dev or copied traces
```

Logs emitted inside an active span (`Effect.log*`) attach as span events.

Event-loop stalls (>2 s) write `server.eventLoop.stall` spans and append to `event-loop-stalls.ndjson` beside the trace file. SQLite spans carry `db.connection` (`writer`/`reader`) and `db.lock_wait_ms` (queue wait off the event loop—subtract it before blaming query speed). Runtime metrics live in process and power local diagnostics.

At trace level Info or above (the default), with timing enabled, the local server file samples routine spans: SQLite, workflow runs (step code, retry schedules, cleanup and the agent threads a run starts are excluded; spans an author adds in the workflow body itself are sampled), and spans marked with `routineSpan` from `@t3tools/shared/observability` (high-volume lookups and sweeps). A routine span that succeeds in under 10 ms without events is kept only when its own span ID ends in `00` (about one in 256). The key is per span, not per trace or parent, because background fibers share the server's boot trace and recurring ticks reuse one parent span. Counts and averages for these spans in the local file and Settings → Diagnostics are therefore a biased sample. `T3CODE_TRACE_MIN_LEVEL=Debug` keeps everything.

## Diagnostic exports

Arclight disables network export of traces, metrics, and logs. Saved OTLP endpoints, desktop
bootstrap inputs, and OpenTelemetry environment variables cannot enable export. The Settings
probe is disabled at the server and old clients' browser trace uploads receive an empty response.

- **Trace tuning** uses `T3CODE_TRACE_FILE`, `T3CODE_TRACE_MAX_BYTES`, `T3CODE_TRACE_MAX_FILES`,
  `T3CODE_TRACE_MIN_LEVEL`, and `T3CODE_TRACE_TIMING_ENABLED`.
- Trace operation boundaries via `Effect.fn("Service.operation")`. Put high-cardinality IDs and
  paths on span attributes. See [Effect services](../internals/02_effect-services.md).

## Heap snapshots

On macOS and Linux (not Windows), send `SIGUSR2` to the server PID from `server-runtime.json` (in the server's state dir beside `logs/`) to write `<logsDir>/server-<pid>-<timestamp>.heapsnapshot` for Chrome DevTools Memory tab:

```sh
home="${ARCLIGHT_HOME:-${XDG_STATE_HOME:-$HOME/.local/state}/arclight-code}" # macOS: ~/Library/Application Support/arclight-code
pid="$(jq .pid "$home/userdata/server-runtime.json")"
ps -p "$pid" -o command=   # verify it is the Arclight server—never signal desktop or launcher
kill -USR2 "$pid"
```

- Writing pauses the server (up to a minute+ on large heaps) and needs roughly as much free RAM as the heap—send once, and avoid on a swapping host.
- Snapshots contain tokens, secrets, and thread content. Never share them publicly, and delete them manually when finished.
