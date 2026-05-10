import type { CachedAnalysis } from "../types";

const CACHE_STORAGE_KEY = "clickbait-zapper:analysis-cache";
const MAX_CACHE_ITEMS = 100;

export async function getCachedAnalysis(
  normalizedUrl: string
): Promise<CachedAnalysis | undefined> {
  const cache = await loadCache();
  return cache[normalizedUrl];
}

export async function saveCachedAnalysis(entry: CachedAnalysis): Promise<void> {
  const cache = await loadCache();
  cache[entry.normalizedUrl] = entry;

  const trimmedEntries = Object.values(cache)
    .sort((left, right) => right.createdAt - left.createdAt)
    .slice(0, MAX_CACHE_ITEMS);

  const trimmedCache = Object.fromEntries(
    trimmedEntries.map((item) => [item.normalizedUrl, item])
  );

  await chrome.storage.local.set({
    [CACHE_STORAGE_KEY]: trimmedCache
  });
}

export async function clearCachedAnalyses(): Promise<void> {
  await chrome.storage.local.remove(CACHE_STORAGE_KEY);
}

async function loadCache(): Promise<Record<string, CachedAnalysis>> {
  const stored = await chrome.storage.local.get(CACHE_STORAGE_KEY);
  const rawValue = stored[CACHE_STORAGE_KEY];

  if (!rawValue || typeof rawValue !== "object") {
    return {};
  }

  return rawValue as Record<string, CachedAnalysis>;
}
