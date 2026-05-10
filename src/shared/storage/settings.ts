import { getProviderDefinitions } from "../ai/providerRegistry";
import { DEFAULT_CLICKBAIT_THRESHOLD } from "../clickbait/detector";
import type { ExtensionSettings, ProviderConfig, ProviderId } from "../types";
import { toFiniteNumber } from "../utils/text";

const SETTINGS_STORAGE_KEY = "clickbait-zapper:settings";

export async function getSettings(): Promise<ExtensionSettings> {
  const stored = await chrome.storage.local.get(SETTINGS_STORAGE_KEY);
  return normalizeSettings(stored[SETTINGS_STORAGE_KEY]);
}

export async function saveSettings(settings: ExtensionSettings): Promise<void> {
  const normalized = normalizeSettings(settings);
  await chrome.storage.local.set({
    [SETTINGS_STORAGE_KEY]: normalized
  });
}

export function buildDefaultSettings(): ExtensionSettings {
  const definitions = getProviderDefinitions();
  const providers = definitions.reduce<Record<ProviderId, ProviderConfig>>(
    (result, definition) => {
      result[definition.id] = { ...definition.defaultConfig };
      return result;
    },
    {} as Record<ProviderId, ProviderConfig>
  );

  return {
    activeProviderId: "openai-compatible",
    detectionThreshold: DEFAULT_CLICKBAIT_THRESHOLD,
    debugModeEnabled: false,
    providers
  };
}

function normalizeSettings(value: unknown): ExtensionSettings {
  const defaults = buildDefaultSettings();

  if (!value || typeof value !== "object") {
    return defaults;
  }

  const incoming = value as Partial<ExtensionSettings>;
  const definitions = getProviderDefinitions();
  const activeProviderId = definitions.some(
    (definition) => definition.id === incoming.activeProviderId
  )
    ? (incoming.activeProviderId as ProviderId)
    : defaults.activeProviderId;

  const providers = definitions.reduce<Record<ProviderId, ProviderConfig>>(
    (result, definition) => {
      const candidate = incoming.providers?.[definition.id];
      result[definition.id] = normalizeProviderConfig(
        candidate,
        definition.defaultConfig
      );
      return result;
    },
    {} as Record<ProviderId, ProviderConfig>
  );

  return {
    activeProviderId,
    detectionThreshold: toFiniteNumber(
      incoming.detectionThreshold,
      defaults.detectionThreshold,
      1,
      12
    ),
    debugModeEnabled: incoming.debugModeEnabled === true,
    providers
  };
}

function normalizeProviderConfig(
  value: Partial<ProviderConfig> | undefined,
  fallback: ProviderConfig
): ProviderConfig {
  return {
    apiKey: value?.apiKey?.trim() ?? fallback.apiKey,
    baseUrl: value?.baseUrl?.trim() ?? fallback.baseUrl,
    maxTokens: toFiniteNumber(value?.maxTokens, fallback.maxTokens, 64, 4096),
    model: value?.model?.trim() ?? fallback.model,
    temperature: toFiniteNumber(value?.temperature, fallback.temperature, 0, 2),
    timeoutMs: toFiniteNumber(value?.timeoutMs, fallback.timeoutMs, 3_000, 90_000)
  };
}
