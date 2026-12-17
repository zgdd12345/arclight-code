import { GITHUB_REPOSITORY_URL } from "./site";

export const RELEASES_URL = `${GITHUB_REPOSITORY_URL}/releases`;
const latestReleaseUrl =
  RELEASES_URL.replace("https://github.com/", "https://api.github.com/repos/") + "/latest";

const installerExtension = /\.(apk|appimage|deb|dmg|exe)$/i;
const installerPlatforms = new Map([
  ["apk", "Android"],
  ["appimage", "Linux"],
  ["deb", "Linux"],
  ["dmg", "macOS"],
  ["exe", "Windows"],
]);

export function isInstaller(name: string): boolean {
  return installerExtension.test(name);
}

export function installerPlatform(name: string): string {
  const format = installerExtension.exec(name)?.[1];
  if (!format) return name;
  const platform = installerPlatforms.get(format.toLowerCase());
  const arch = /[-_](x64|x86_64|amd64|arm64|universal)(?=\.[^.]+$)/i.exec(name)?.[1]?.toLowerCase();
  const displayArch = arch === "amd64" || arch === "x86_64" ? "x64" : arch;
  return [platform, displayArch, `(.${format})`].filter(Boolean).join(" ");
}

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
      isInstaller(asset.name) &&
      asset.browser_download_url.startsWith(`${RELEASES_URL}/download/`),
  );
}
