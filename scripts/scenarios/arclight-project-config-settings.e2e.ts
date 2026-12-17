import { expect } from "e2e";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

import { runPromise, test, WEB } from "./t3.ts";

test(
  "WEB-06 and WEB-07 surface a configuration error and restore workspace inheritance",
  WEB,
  async ({ app, browser, screen, t3 }) => {
    const project = await t3.project("Config settings fixture", {
      "arclight.json": "{",
      "t3.json": JSON.stringify({
        defaultThreadEnvMode: "local",
        scripts: [{ name: "Legacy config action", command: "echo legacy" }],
      }),
    });
    await browser.setViewport({ width: 1680, height: 945 });
    await t3.open("/settings/projects");
    await screen.getByRole("button", /^Project scope:/).tap();
    await screen.getByRole("menuitemradio", "Config settings fixture", { exact: true }).tap();
    await expect(
      screen.getByText("arclight.json could not be loaded", { exact: true }),
    ).toBeVisible();
    await expect(screen.getByRole("button", "Import scripts")).toBeHidden();

    await runPromise(
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem;
        const path = yield* Path.Path;
        yield* fs.writeFileString(
          path.join(project, "arclight.json"),
          // @effect-diagnostics-next-line globalJsonInEffect:off - The scenario writes the file as a user would.
          JSON.stringify({
            defaultThreadEnvMode: "worktree",
            scripts: [{ name: "Fixed config action", command: "echo fixed" }],
          }),
        );
      }),
    );
    const settingsRoute = await browser.evaluate(
      () => window.location.pathname + window.location.search,
    );
    await app.open(settingsRoute);
    await expect(screen.getByRole("button", "Import scripts")).toBeVisible();
    await expect(
      screen.getByText("arclight.json could not be loaded", { exact: true }),
    ).toBeHidden();
    await screen.getByRole("button", "Import scripts").tap();
    await expect(screen.getByText("Import from arclight.json", { exact: true })).toBeVisible();
    await expect(screen.getByRole("menuitem", /Fixed config action/)).toBeVisible();
    await expect(screen.getByRole("menuitem", /Legacy config action/)).toBeHidden();
    await screen.getByRole("menuitem", /Fixed config action/).tap();

    const workspace = screen.getByRole("combobox", "Default workspace");
    await expect(workspace).toContainText("New worktree");
    await workspace.tap();
    await screen.getByRole("option", "Current checkout").tap();
    await expect(workspace).toContainText("Current checkout");
    await screen.getByRole("button", "Reset Workspace to default").tap();
    await expect(workspace).toContainText("New worktree");
  },
);
