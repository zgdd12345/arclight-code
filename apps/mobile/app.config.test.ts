import { afterEach, expect, it, vi } from "vite-plus/test";

import appleAppSiteAssociation from "../web/public/.well-known/apple-app-site-association.json";
import assetLinks from "../web/public/.well-known/assetlinks.json";

// Keep config parsing independent of local env files and build credentials.
vi.mock("../../scripts/lib/public-config.ts", () => ({
  loadRepoEnv: () =>
    Object.fromEntries(
      [
        "APP_VARIANT",
        "T3CODE_MOBILE_UPDATES_ENABLED",
        "ARCLIGHT_EXPO_PROJECT_ID",
        "ARCLIGHT_APP_HOST",
        "T3CODE_TELEMETRY_ENABLED",
        "T3CODE_RELAY_URL",
        "EXPO_PUBLIC_OTLP_TRACES_URL",
        "EXPO_PUBLIC_OTLP_TRACES_DATASET",
        "EXPO_PUBLIC_OTLP_TRACES_TOKEN",
      ].flatMap((key) => (process.env[key] === undefined ? [] : [[key, process.env[key]]])),
    ),
}));

afterEach(() => {
  vi.unstubAllEnvs();
});

it("omits collector credentials and prevents Observe fallback with explicit telemetry opt-in", async () => {
  vi.stubEnv("T3CODE_TELEMETRY_ENABLED", "true");
  vi.stubEnv("T3CODE_RELAY_URL", "https://relay.example.test");
  vi.stubEnv("EXPO_PUBLIC_OTLP_TRACES_URL", "https://collector.example.test/v1/traces");
  vi.stubEnv("EXPO_PUBLIC_OTLP_TRACES_DATASET", "traces");
  vi.stubEnv("EXPO_PUBLIC_OTLP_TRACES_TOKEN", "build-test-token");
  const { extra } = await loadConfig("production");
  expect(extra?.observability).toEqual({ enabled: false });
  expect(extra?.eas?.observe).toEqual({ endpointUrl: "https://observe.invalid" });
  expect(extra?.relay).toEqual({ url: "https://relay.example.test" });
});

async function loadConfig(variant: string | undefined) {
  vi.resetModules();
  vi.stubEnv("APP_VARIANT", variant);
  return (await import("./app.config.ts")).default;
}

it.each(["prod", ""])("rejects APP_VARIANT=%j before selecting production IDs", async (value) => {
  await expect(loadConfig(value)).rejects.toThrow(
    "APP_VARIANT must be development, preview, or production.",
  );
});

it.each([
  [undefined, "com.github.zgdd12345.arclightcode"],
  ["development", "com.github.zgdd12345.arclightcode.dev"],
  ["preview", "com.github.zgdd12345.arclightcode.preview"],
  ["production", "com.github.zgdd12345.arclightcode"],
])("uses Arclight iOS and Android identifiers for APP_VARIANT=%j", async (value, identifier) => {
  const config = await loadConfig(value);
  expect(config.ios?.bundleIdentifier).toBe(identifier);
  expect(config.android?.package).toBe(identifier);
  expect(config.scheme).toMatch(/^arclight-code(?:-dev|-preview)?$/);
  expect(config.ios?.associatedDomains).toEqual([]);
  expect(config.android?.intentFilters).toEqual([]);
  expect(appleAppSiteAssociation.applinks.details).toEqual([]);
  expect(assetLinks).toEqual([]);
});

it("routes thread links to a configured Arclight host", async () => {
  const host = "panel.arclight.test";
  vi.stubEnv("ARCLIGHT_APP_HOST", host);
  const config = await loadConfig("production");
  expect(config.ios?.associatedDomains).toContain("applinks:" + host);
  expect(config.android?.intentFilters?.[0]?.data).toEqual([
    { scheme: "https", host, pathPrefix: "/threads/" },
  ]);
});

it("keeps OTA disabled until configured and rejects the upstream project", async () => {
  vi.stubEnv("T3CODE_MOBILE_UPDATES_ENABLED", "0");
  expect((await loadConfig("production")).updates).toMatchObject({ enabled: false });
  expect((await loadConfig("production")).updates?.url).toBeUndefined();
  vi.stubEnv("T3CODE_MOBILE_UPDATES_ENABLED", "1");
  await expect(loadConfig("production")).rejects.toThrow("ARCLIGHT_EXPO_PROJECT_ID is required");
  vi.stubEnv("ARCLIGHT_EXPO_PROJECT_ID", "d763fcb8-d37c-41ea-a773-b54a0ab4a454");
  await expect(loadConfig("production")).rejects.toThrow("Arclight-owned");
  const projectId = "8101d6f6-db08-451e-ab2c-94a698c4c0bd";
  vi.stubEnv("ARCLIGHT_EXPO_PROJECT_ID", projectId);
  expect((await loadConfig("production")).updates).toMatchObject({
    enabled: true,
    url: "https://u.expo.dev/" + projectId,
  });
});
