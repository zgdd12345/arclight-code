# Install Arclight Code

Arclight Code runs coding agents on your computer or server. Set it up on the machine where your agents will run.

## Run from source

Install [Git](https://git-scm.com/downloads) and [Vite+](https://viteplus.dev/guide/). Vite+ provides the project's pinned Node.js version. On Windows, use `git -c core.longpaths=true clone` for the clone command.

```sh
git clone https://github.com/zgdd12345/arclight-code.git
cd arclight-code
vp i
vp run dev
```

Open the pairing URL printed in the terminal. For a remote development machine on your tailnet, start with `vp run dev --share` and open its printed pairing URL from your browser. See [development and local builds](../operations/00_development.md#running-dev-servers) for more options.

Check [Arclight Code releases](https://github.com/zgdd12345/arclight-code/releases) for published packages.

## Command line

To use the Arclight Code CLI from your checkout, build it and run the entry point directly.

```sh
vp run --filter @zgdd12345/arclight-code build
vp exec node apps/server/dist/bin.mjs --help
```

From the checkout, substitute `vp exec node apps/server/dist/bin.mjs` for `arclight` in CLI examples. The `t3` package on npm and the scripts at `t3.codes/install.sh` and `t3.codes/install.ps1` distribute upstream T3 Code.

| Task                          | Command                                                                 |
| ----------------------------- | ----------------------------------------------------------------------- |
| Start server and open web app | `arclight` (or `arclight ./my-project`)                                             |
| Start server without browser  | `arclight serve`                                                              |
| Set up remote access          | `arclight up` ([Remote access](./remote-access.md))                           |
| Run in the background         | `arclight service install` ([Background service](./background-service.md))    |
| Reclaim database space        | `arclight doctor` ([Details](./background-service.md#reclaim-database-space)) |
| Uninstall                     | `arclight uninstall`                                                          |

If `arclight` reports a server is already running, connect with `arclight pair` or pass a separate `--base-dir`. Run `arclight --help` for all commands.

## Import a previous installation

Choose a fresh Arclight data directory and give the import command the old
`userdata` directory containing `statev2.sqlite`.

```sh
arclight data import "$HOME/.t3/userdata" --base-dir "$HOME/arclight-import" --include-settings
arclight serve --base-dir "$HOME/arclight-import"
```

The import takes a read-only SQLite snapshot and copies the attachments. The
optional settings flag imports model and workspace preferences. Pair clients and
authorize providers again. Imported scheduled tasks start disabled and can be
enabled in Settings on the intended server. Keep your original installation and
data available until you verify the copied threads and attachments.

Arclight selects its directory from `--base-dir`, then `ARCLIGHT_HOME`, then
the compatibility variable `T3CODE_HOME`. On Linux the default is
`${XDG_STATE_HOME:-$HOME/.local/state}/arclight-code`. On macOS it is
`~/Library/Application Support/arclight-code`. On Windows it is
`%LOCALAPPDATA%\arclight-code`.

## Desktop app

From your checkout, run `vp run dev:desktop` to open the Electron app. To build an installable desktop package, follow the [desktop artifact instructions](../operations/00_development.md#desktop-artifacts).

The `t3-code` Homebrew cask, `T3Tools.T3Code` Winget package, and similar package-manager entries distribute [upstream T3 Code](https://github.com/pingdotgg/t3code/releases).

### The `arclight` command

The desktop app bundles `arclight` and sets it up on first launch (manage anytime under **Settings → About → arclight command**). Use **Add to PATH** if needed, then open a new terminal.

- **Open a folder in the running desktop app**: Run `arclight app` (or `arclight app ../my-project`) from a terminal, or drag folders from your file manager onto the desktop sidebar.

### Windows Subsystem for Linux

Select a WSL distro in **Settings → Sharing & access** to run agents and projects inside WSL (install provider CLIs inside that distro). Arclight Code manages its own server runtime inside WSL automatically.

## Mobile app

For Arclight Code, follow the [mobile source build guide](../../apps/mobile/README.md), or open your server's web panel in your phone's browser using [remote access](./remote-access.md).

T3 Tools publishes the upstream T3 Code app on the [App Store](https://apps.apple.com/us/app/t3-code-remote-claude-more/id6787819824) and [Google Play](https://play.google.com/store/apps/details?id=com.t3tools.t3code).

## Providers

You need at least one installed, authenticated coding agent (provider) before starting a thread. Use the [Welcome page](./welcome-page.md) or open **Settings → Providers** on web or desktop. Select the environment and enable the providers you use. Installation and sign-in happen on the **environment's machine**.

| Provider         | Install and authenticate                                                                                                 | Guide                                     |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| **Codex**        | Connect with ChatGPT in Settings, or install [Codex CLI](https://developers.openai.com/codex/cli) and run `codex login`. | [Codex](./providers-codex.md)             |
| **Claude**       | Install [Claude Code](https://claude.com/product/claude-code) and run `claude auth login`.                               | [Claude](./providers-claude.md)           |
| **Cursor**       | Sign in in Settings or install [Cursor CLI](https://cursor.com/cli) and run `agent login`.                               | [Cursor](./cursor.md)                     |
| **Grok Build**   | Install [Grok Build CLI](https://x.ai/cli) and run `grok login`.                                                         | [Grok](./providers-grok.md)               |
| **Antigravity**  | Install managed runtime and sign in with Google in Settings.                                                             | [Antigravity](./providers-antigravity.md) |
| **OpenCode**     | Install [OpenCode](https://opencode.ai) and run `opencode auth login`.                                                   | [OpenCode](./providers-opencode.md)       |
| **Kiro**         | Install [Kiro CLI](https://kiro.dev/docs/cli/) and run `kiro-cli login`.                                                 | [Kiro](./providers-kiro.md)               |
| **Pi**           | Install [Pi](./providers-pi.md) (Node.js 22.19+) and run `pi` → `/login`.                                                | [Pi](./providers-pi.md)                   |
| **Muse Code**    | Install [Muse Code](https://dev.meta.ai/docs/muse-code) and run `muse login`.                                            | [Muse Code](./providers-muse.md)          |
| **fx**           | Install [fx](https://fx.sh) and run `fx login`.                                                                          | [fx](./providers-fx.md)                   |
| **ACP Registry** | Add GitHub Copilot and other agents in **Settings → Providers → Add provider → Show more**.                              | [ACP](./providers-acp.md)                 |

- **Binary path**: If a CLI isn't on the server's `PATH` (common with version managers), set **Binary path** in the provider's settings.
- **Updates**: Click **Update now** on outdated provider cards (supports Homebrew, mise `latest`, npm/pnpm/Yarn/Bun/Volta/Vite+, or the CLI's own updater; update Nix, Chocolatey, or pinned mise installs manually).
- **Multiple instances**: Add extra provider instances for separate accounts, API keys, or custom endpoints (mark secret env vars as sensitive).

### Provider check timeouts

If a working CLI times out during Arclight Code's readiness check, increase its probe deadline (in milliseconds) in the server's environment (or systemd override / `service.env`) and restart:

```bash
T3CODE_CODEX_PROBE_TIMEOUT_MS=60000 T3CODE_CLAUDE_PROBE_TIMEOUT_MS=60000 arclight serve
```

| Provider     | Environment variable                   |
| ------------ | -------------------------------------- |
| Codex        | `T3CODE_CODEX_PROBE_TIMEOUT_MS`        |
| Claude       | `T3CODE_CLAUDE_PROBE_TIMEOUT_MS`       |
| Cursor       | `T3CODE_CURSOR_PROBE_TIMEOUT_MS`       |
| Antigravity  | `T3CODE_ANTIGRAVITY_PROBE_TIMEOUT_MS`  |
| Grok         | `T3CODE_GROK_PROBE_TIMEOUT_MS`         |
| Kiro         | `T3CODE_KIRO_PROBE_TIMEOUT_MS`         |
| fx           | `T3CODE_FX_PROBE_TIMEOUT_MS`           |
| Pi           | `T3CODE_PI_PROBE_TIMEOUT_MS`           |
| Muse Code    | `T3CODE_MUSE_PROBE_TIMEOUT_MS`         |
| OpenCode     | `T3CODE_OPENCODE_PROBE_TIMEOUT_MS`     |
| ACP Registry | `T3CODE_ACP_REGISTRY_PROBE_TIMEOUT_MS` |

## Next steps

- Learn how Arclight Code works in the [user guide](./README.md).
- Start tasks and organize parallel work with [threads](./thread-sidebar.md).
- Control when agents ask before acting with [permission modes](./permission-modes.md).
- Connect from another device using [remote access](./remote-access.md).
- Keep apps, servers, and providers current with the [update guide](./updating.md).
