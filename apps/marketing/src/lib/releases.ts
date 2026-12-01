import { GITHUB_REPOSITORY_URL } from "./site";

export const RELEASES_URL = `${GITHUB_REPOSITORY_URL}/releases`;
const latestReleaseUrl =
  RELEASES_URL.replace("https://github.com/", "https://api.github.com/repos/") + "/latest";

interface ReleaseAsset {
  name: string;
  state: string;
  browser_download_url: string;
}

export async function fetchLatestInstallers(): Promise<ReleaseAsset[]> {
  const response = await fetch(latestReleaseUrl);
  if (response.status === 404) return [];
  if (!response.ok) throw new Error(`GitHub API responded ${response.status}`);

  const release: { assets: ReleaseAsset[] } = await response.json();
  return release.assets.filter(
    (asset) =>
      asset.state === "uploaded" &&
      /\.(dmg|exe|deb|appimage)$/i.test(asset.name) &&
      asset.browser_download_url.startsWith(`${RELEASES_URL}/download/`),
  );
}
