/// <reference lib="dom" />
import { expect } from "e2e";

import { environmentId, runPromise, test, WEB } from "./t3.ts";

test(
  "WEB-09 imports a same-origin draft and retains its next edit",
  WEB,
  async ({ app, browser, screen, t3 }) => {
    const project = await t3.project("Draft migration");
    const source = await t3.thread({ project, title: "Draft source", messages: ["Draft fixture"] });
    const other = await t3.thread({ project, title: "Other thread", messages: [] });
    const envId = await runPromise(environmentId(app.baseUrl ?? ""));
    const route = "/" + envId + "/" + source.threadId;
    const otherRoute = "/" + envId + "/" + other.threadId;
    const composer = screen.getByRole("textbox");
    await t3.open(source);
    await composer.fill("draft-old-fixture");
    // Build the legacy key from the editor's own persisted data, keeping its original thread key.
    await expect
      .poll(() =>
        browser.evaluate(
          () =>
            localStorage.getItem("arclight:composer-drafts:v1")?.includes("draft-old-fixture") ??
            false,
        ),
      )
      .toBe(true);
    await browser.evaluate(() => {
      const key = "arclight:composer-drafts:v1";
      const current = localStorage.getItem(key);
      if (!current) throw new Error("The editor did not persist its draft");
      localStorage.setItem("t3code:composer-drafts:v1", current);
      return null;
    });
    await app.open("/settings/appearance");
    await browser.evaluate(() => {
      localStorage.removeItem("arclight:composer-drafts:v1");
      return null;
    });
    await app.open("/settings/appearance");
    await screen.getByRole("button", "Import browser data", { exact: true }).tap();
    await expect(screen.getByRole("button", "Import browser data", { exact: true })).toBeHidden();

    await app.open(route);
    await expect(composer).toContainText("draft-old-fixture");
    await composer.fill("draft-new-fixture");
    await expect
      .poll(() =>
        browser.evaluate(
          () =>
            localStorage.getItem("arclight:composer-drafts:v1")?.includes("draft-new-fixture") ??
            false,
        ),
      )
      .toBe(true);
    await app.open(otherRoute);
    await expect(composer).toBeVisible();
    await expect(composer).not.toContainText("draft-new-fixture");
    await expect(composer).not.toContainText("draft-old-fixture");
    await app.open(route);
    await expect(composer).toContainText("draft-new-fixture");
    expect(
      await browser.evaluate(() =>
        Array.from(document.querySelectorAll("[data-message-id]")).some((row) =>
          row.textContent?.includes("draft-new-fixture"),
        ),
      ),
    ).toBe(false);
  },
);
