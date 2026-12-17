import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { fetchLatestInstallers, installerPlatform, RELEASES_URL } from "./releases";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchLatestInstallers", () => {
  it("returns no installers when the fork has no published release", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ message: "Not Found" }, { status: 404 }));

    await expect(fetchLatestInstallers()).resolves.toEqual([]);
  });

  it("requests the fork and lists only its uploaded installers", async () => {
    const installer = {
      name: "Arclight-Code-arm64.dmg",
      state: "uploaded",
      browser_download_url: `${RELEASES_URL}/download/v1.0.0/Arclight-Code-arm64.dmg`,
    };
    const apk = {
      name: "Arclight-Code-2.4.0-android.apk",
      state: "uploaded",
      browser_download_url: `${RELEASES_URL}/download/v2.4.0/Arclight-Code-2.4.0-android.apk`,
    };
    const fetchRelease = vi.fn(async () =>
      Response.json({
        assets: [
          installer,
          apk,
          { ...installer, state: "open" },
          {
            ...installer,
            name: "latest.yml",
            browser_download_url: `${RELEASES_URL}/download/v1.0.0/latest.yml`,
          },
          {
            ...installer,
            browser_download_url:
              "https://github.com/pingdotgg/t3code/releases/download/v1.0.0/T3.dmg",
          },
        ],
      }),
    );
    vi.stubGlobal("fetch", fetchRelease);

    await expect(fetchLatestInstallers()).resolves.toEqual([installer, apk]);
    expect(installerPlatform(apk.name)).toBe("Android (.apk)");
    expect(fetchRelease).toHaveBeenCalledWith(
      "https://api.github.com/repos/zgdd12345/arclight-code/releases/latest",
    );
  });

  it("rejects a GitHub API error response instead of returning it as a release", async () => {
    vi.stubGlobal("fetch", async () =>
      Response.json({ message: "API rate limit exceeded" }, { status: 403 }),
    );

    await expect(fetchLatestInstallers()).rejects.toThrow("403");
  });
});
