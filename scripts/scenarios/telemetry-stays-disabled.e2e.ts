// @effect-diagnostics-next-line nodeBuiltinImport:off -- The test runs a loopback OTLP receiver.
import * as NodeHttp from "node:http";
import { expect } from "e2e";
import * as Effect from "effect/Effect";
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http";

import { T3_HOME } from "../e2e.config.ts";
import { environmentId, makeState, rpcClient, runPromise, test, WEB } from "./t3.ts";

test(
  "A saved collector stays unused and diagnostics remain visible",
  WEB,
  async ({ t3, app, browser, screen }) => {
    const received: string[] = [];
    const collector = NodeHttp.createServer((request, response) => {
      received.push(request.url ?? "");
      request.resume();
      response.writeHead(200).end();
    });
    await new Promise<void>((resolve) => collector.listen(0, "127.0.0.1", resolve));
    try {
      const address = collector.address();
      if (address === null || typeof address === "string") throw new Error("No collector port");
      const url = `http://127.0.0.1:${address.port}/v1/traces`;
      const baseUrl = app.baseUrl ?? "";
      await t3.project("demo");
      const { settings, config, probe } = await runPromise(
        Effect.gen(function* () {
          const client = yield* rpcClient(T3_HOME, baseUrl);
          const settings = yield* client["server.updateSettings"]({
            patch: { observability: { otlpTracesUrl: url }, agentFeedback: { mode: "auto" } },
          });
          const config = yield* client["server.getConfig"]({});
          const probe = yield* client["server.checkOtlpEndpoint"]({ signal: "traces", url });
          return { settings, config, probe };
        }).pipe(Effect.scoped),
      );
      expect(settings.agentFeedback.mode).toBe("off");
      expect(config.observability?.otlpTracesEnabled).toBe(false);
      expect(probe).toEqual({ _tag: "Unreachable", timedOut: false });

      const { stdout } = await runPromise(
        makeState(T3_HOME).cli(["auth", "session", "issue", "--token-only"]),
      );
      const oldClientStatus = await runPromise(
        HttpClientRequest.post(`${baseUrl}/api/observability/v1/traces`).pipe(
          HttpClientRequest.bearerToken(stdout.trim()),
          HttpClientRequest.bodyText('{"resourceSpans":[]}', "application/json"),
          HttpClient.execute,
          Effect.map(({ status }) => status),
          Effect.provide(FetchHttpClient.layer),
        ),
      );
      expect(oldClientStatus).toBe(204);

      const machine = await runPromise(environmentId(baseUrl));
      await t3.open(`/settings/diagnostics?machine=${encodeURIComponent(machine)}`);
      await screen.getByRole("heading", "Top Span Names").waitFor({ timeout: 60_000 });
      await expect(browser.locator("#telemetry-export")).toHaveCount(0);
      expect(received).toHaveLength(0);
      await app.screenshot("local-diagnostics");
    } finally {
      collector.close();
      collector.closeAllConnections();
    }
  },
);
