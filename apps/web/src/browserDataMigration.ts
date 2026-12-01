export const BROWSER_CLIENT_SETTINGS_KEY = "arclight:client-settings:v1";
export const BROWSER_COMPOSER_DRAFTS_KEY = "arclight:composer-drafts:v1";

const LEGACY_KEYS = [
  ["t3code:client-settings:v1", BROWSER_CLIENT_SETTINGS_KEY],
  ["t3code:composer-drafts:v1", BROWSER_COMPOSER_DRAFTS_KEY],
] as const;
const MIGRATED_KEY = "arclight:legacy-browser-data-imported:v1";

export function hasLegacyBrowserData(storage: Storage): boolean {
  return (
    storage.getItem(MIGRATED_KEY) === null &&
    LEGACY_KEYS.some(
      ([oldKey, key]) => storage.getItem(key) === null && storage.getItem(oldKey) !== null,
    )
  );
}

export function importLegacyBrowserData(storage: Storage): void {
  if (!hasLegacyBrowserData(storage)) return;
  for (const [oldKey, key] of LEGACY_KEYS) {
    const legacy = storage.getItem(oldKey);
    if (legacy !== null && storage.getItem(key) === null) storage.setItem(key, legacy);
  }
  storage.setItem(MIGRATED_KEY, "1");
}
