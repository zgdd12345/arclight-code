# Triage an issue

Let your coding agent investigate an Arclight Code problem, read local diagnostics, and help draft a GitHub issue. The agent asks before applying fixes or posting anything.

## In the app

Open the command palette (`Cmd/Ctrl+K`) and run **Triage an issue**. A no-project thread opens on the active machine with the triage playbook attached—pick any provider, describe the problem, and send.

## In a terminal

If the app won't start or in-app triage fails, run:

```sh
t3 triage
# Or choose a specific CLI agent and model:
t3 triage --agent codex --model <model-id>
t3 triage --agent antigravity
```

For a source checkout, use `vp exec node apps/server/dist/bin.mjs` in place of `t3`. See [CLI setup](./install.md#command-line).

Triage supports Claude Code, Codex, and standalone Antigravity. To use Antigravity, sign in to its standalone CLI and add `agy` to your `PATH`.
