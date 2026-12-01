# Mobile development lifecycle

## Hot reload and native module traps

- **HMR boundary.** The [connection runtime HMR wrapper](../../apps/mobile/src/lib/hot-swappable-atom-runtime.ts)
  swaps the Effect layer through a writable atom rather than resetting the shared atom registry;
  resetting the registry drops listeners on mounted consumers that Metro will not rerender.
- **Registry-scoped supervisors.** Environment supervisor scopes are children of the registry scope
  so interrupted startup or runtime replacement closes late arrivals instead of leaking sockets.
- **Native module `file:` copies.** Modules under `apps/mobile/modules/` are `file:` dependencies
  that pnpm copies into its virtual store. Gradle and CocoaPods compile the worktree directly, but
  Metro bundles the pnpm copy—run `vp i` after editing a local module's TypeScript or changes will
  not appear on device.

## Outbound traffic defaults

Expo's SDKs and CLI contact Expo unless told otherwise, and none of them read `DO_NOT_TRACK`.

- **Expo Observe** collects from launch and can dispatch before JavaScript starts. With no endpoint it
  falls back to Expo's collector, so builds without telemetry set a reserved `.invalid` URL. Leaving the
  field empty turns reporting on.
- **Expo Updates** sends a persistent client ID and the last fatal error text on each check, and a binary
  with a matching native fingerprint runs whatever JavaScript the project publishes. Updates stay off
  unless a build sets `T3CODE_MOBILE_UPDATES_ENABLED=1` and its own `ARCLIGHT_EXPO_PROJECT_ID`; config
  evaluation rejects the upstream project. Startup crash records read the Expo Updates log, so they need
  it too.
- **Expo CLI** needs `EXPO_NO_TELEMETRY=1` on every `expo` call. The `apps/mobile` scripts and
  `scripts/mobile-*` set it; a bare `npx expo` does not.

## React Compiler

Expo enables the compiler through `experiments.reactCompiler` in `app.config.ts` (not
`babel.config.js`), and release builds ship unmemoized bailouts silently (`panicThreshold: "NONE"`).
[`reactCompilerCoverage.test.ts`](../../apps/mobile/src/reactCompilerCoverage.test.ts) enforces
compilation across source files and fails on new bailouts or stale entries in `KNOWN_BAILOUTS`. When
fixing a listed file, remove its entry and manual `useMemo`/`useCallback`/`memo` in the same change
(see [Web UI](./10_web-ui.md#react-compiler) for common rewrites).
