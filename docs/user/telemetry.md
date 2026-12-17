# Product usage data and diagnostics

Arclight Code disables product usage reporting, connection tracing, crash reporting, OpenTelemetry
export, and agent feedback submission across its server, web, desktop, and mobile builds. Saved
settings and environment variables cannot enable these paths.

The diagnostics screens still show data collected on your machine. If you imported a previous
installation's agent feedback, `arclight feedback list` can read its reports locally.

Connected providers and SDKs handle data under their own settings and privacy policies.
