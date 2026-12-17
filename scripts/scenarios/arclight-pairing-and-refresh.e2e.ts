/// <reference lib="dom" />
import { expect } from "e2e";
import {
  ORCHESTRATION_PROTOCOL_HEADER,
  ORCHESTRATION_PROTOCOL_VERSION_TEXT,
} from "@t3tools/contracts";

import { T3_HOME } from "../e2e.config.ts";
import { environmentId, makeState, runPromise, test, WEB } from "./t3.ts";

test(
  "WEB-02 and WEB-03 protect a thread until paired and preserve the session on reload",
  WEB,
  async ({ app, browser, screen, t3 }) => {
    const marker = "Arclight pairing fixture";
    const project = await t3.project("Pairing fixture");
    const thread = await t3.thread({ project, title: "Paired thread", messages: [marker] });
    const route =
      "/" + (await runPromise(environmentId(app.baseUrl ?? ""))) + "/" + thread.threadId;
    const authenticated = () =>
      browser.evaluate(
        // @effect-diagnostics-next-line globalFetch:off - This request runs inside the browser.
        async () => (await (await fetch("/api/auth/session")).json()).authenticated as boolean,
      );
    await app.open(route);
    const token = screen.getByRole("textbox", "Pairing token");
    await token.waitFor();
    await token.fill("fixture-credential-that-was-never-issued");
    await screen.getByRole("button", "Continue", { exact: true }).tap();
    await expect(screen.getByRole("alert")).toBeVisible();
    expect(await authenticated()).toBe(false);
    await expect(screen.getByText(marker, { exact: true })).toBeHidden();

    const issued = await runPromise(
      makeState(T3_HOME).cli(["auth", "pairing", "create", "--json"]),
    );
    const { credential } = JSON.parse(issued.stdout) as { credential: string };
    await browser.evaluate((value) => {
      const input = document.querySelector<HTMLInputElement>("#pairing-token");
      if (!input) throw new Error("Pairing input is unavailable");
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      return null;
    }, credential);
    await screen.getByRole("button", "Continue", { exact: true }).tap();
    await expect.poll(authenticated).toBe(true);
    await expect(token).toBeHidden();
    const threadPath = "/api/orchestration/threads/" + encodeURIComponent(thread.threadId);
    for (const load of ["initial", "reload"]) {
      await app.open(route);
      await expect(
        screen.getByRole("button", "Paired thread, Pairing fixture", { exact: true }),
      ).toBeVisible();
      const state = await browser.evaluate(
        async ({ path, marker, headers }) => {
          // @effect-diagnostics-next-line globalFetch:off - This request runs inside the browser.
          const response = await fetch(path, { headers });
          return {
            status: response.status,
            containsMessage: (await response.text()).includes(marker),
            route: window.location.pathname,
          };
        },
        {
          path: threadPath,
          marker,
          headers: { [ORCHESTRATION_PROTOCOL_HEADER]: ORCHESTRATION_PROTOCOL_VERSION_TEXT },
        },
      );
      expect(state, load).toEqual({ status: 200, containsMessage: true, route });
      expect(await authenticated()).toBe(true);
    }
  },
);
