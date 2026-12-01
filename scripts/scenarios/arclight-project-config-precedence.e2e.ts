import { expect } from "e2e";

import { test, WEB } from "./t3.ts";

test(
  "WEB-05 project actions follow the configured filename precedence",
  WEB,
  async ({ browser, screen, t3 }) => {
    const config = (action: string) =>
      JSON.stringify({
        scripts: [{ name: action, command: "echo fixture" }],
      });
    await browser.setViewport({ width: 1680, height: 945 });
    for (const [fixture, files, name, effective] of [
      ["Legacy", { "t3.json": config("Legacy build") }, "t3.json", "Legacy build"],
      ["New", { "arclight.json": config("Arclight build") }, "arclight.json", "Arclight build"],
      [
        "Both",
        {
          "arclight.json": config("Arclight build"),
          "t3.json": config("Legacy build"),
        },
        "arclight.json",
        "Arclight build",
      ],
    ] as const) {
      const project = await t3.project(fixture, files);
      const thread = await t3.thread({ project, title: fixture + " actions", messages: [] });
      await t3.open(thread);
      await screen.getByRole("button", "Choose project action").tap();
      await expect(screen.getByRole("menuitem", new RegExp(effective))).toBeVisible();
      await expect(screen.getByText("From " + name, { exact: true })).toBeVisible();
      if (fixture === "Both") {
        await expect(screen.getByRole("menuitem", /Legacy build/)).toBeHidden();
      }
    }
  },
);
