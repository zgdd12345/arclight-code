# Product usage data and diagnostics

Arclight Code ships with product usage reporting, relay connection tracing, and mobile crash reporting off by default.

## Product usage events

Product reporting requires `T3CODE_TELEMETRY_ENABLED=true`, `T3CODE_TELEMETRY_HOST`, and `T3CODE_TELEMETRY_KEY` on the server. Events use a hashed random install ID and contain the provider, catalog model, permission mode, request outcome, duration, release channel, and token counts. Prompts, responses, and file contents are excluded from usage events. You can choose to attach conversation text when approving an [agent feedback](#agent-feedback) card.

## Disable telemetry

- **Server / CLI**: If you enabled telemetry, set `T3CODE_TELEMETRY_ENABLED=false` or `DO_NOT_TRACK=1` before starting. `DO_NOT_TRACK=1` takes precedence and also stops [OpenTelemetry export](#export-diagnostics-to-your-own-opentelemetry-receiver).
- **Desktop app**: Export `T3CODE_TELEMETRY_ENABLED=false` or `DO_NOT_TRACK=1` in your shell profile (macOS/Linux) or user environment variables (Windows) and restart.
- **Managed policy**: Administrators can set `"telemetry": false` in [managed policy](./managed-policy.md#other-capabilities) for servers and desktop apps.
- **Mobile app**: Builds with reporting configured show separate **Send crash reports** and **Send connection traces** controls in **Settings → About → Diagnostics**.

## Relay connection diagnostics

When configured and enabled, T3 Connect tracing reports connection timings, request paths, environment and thread IDs, and error types to the configured collector. Browser and mobile builds require `T3CODE_TELEMETRY_ENABLED=true` at build time. The environment opt-outs above and `T3CODE_OTEL_SDK_DISABLED` / `OTEL_SDK_DISABLED` also apply to relay tracing.

## Agent feedback

Optional tool for agents to report Arclight Code bugs or missing capabilities. Configure in **Settings → Labs → Agent feedback**:

- **Off** (default): Feedback tools and `t3 feedback` are disabled.
- **When I ask**: Agents submit a report only when you ask, shown as an interactive approval card before anything leaves your machine.
- With **Automatic**, a failure in an Arclight Code tool can also send the problem type and tool or command name. This setting enables up to 10 reports per hour through `t3 feedback`.

Approval cards show exact payloads (expected/actual/workaround, turn outline with no text, and optional **Include the conversation** up to 16 KB). File paths, usernames, hostnames, git remotes, and secret-like strings are scrubbed before saving, and reports use one-off random IDs. Inspect local reports with `t3 feedback list [--json]`.

## Agent activity for mobile notifications

**Settings → Sharing & access → Publish agent activity** sends project/thread titles, model names, and turn status to the T3 Connect relay for [mobile notifications and live activities](./mobile-notifications.md). This is independent of telemetry—turn it off directly on the host if you don't want it.

## Export diagnostics to your own OpenTelemetry receiver

Open **Settings → Maintenance → Diagnostics** (per environment) and enter OTLP HTTP endpoints (e.g. `http://localhost:4318/v1/traces`), save, and restart the server. Use **Test** to verify connectivity.

`T3CODE_OTLP_*_URL` and standard `OTEL_EXPORTER_OTLP_*` env vars override saved settings (use `T3CODE_OTLP_HEADERS` / `T3CODE_OTLP_PROTOCOL=http/protobuf` or the standard `OTEL_EXPORTER_OTLP_*` equivalents for auth and protobuf).

Nothing is exported, even to an endpoint saved in Settings, while the server or desktop app starts with `DO_NOT_TRACK=1`, `OTEL_SDK_DISABLED=true`, or `T3CODE_OTEL_SDK_DISABLED=true`. Set `T3CODE_OTEL_SDK_DISABLED=false` to export anyway.
