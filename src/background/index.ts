import type {
  BackgroundRequest,
  BackgroundResponse,
  ExtensionBroadcastMessage,
  RuntimeResult
} from "../shared/messages";
import type { ExtensionSettings, PublicSettings } from "../shared/types";
import { clearCachedAnalyses } from "../shared/storage/cache";
import { getSettings, saveSettings } from "../shared/storage/settings";
import { getErrorMessage } from "../shared/utils/errors";
import { analyzeArticle } from "./articleAnalysisService";
import { getProviderById } from "../shared/ai/providerRegistry";

chrome.runtime.onInstalled.addListener(() => {
  void initializeDefaults();
});

chrome.runtime.onStartup.addListener(() => {
  void initializeDefaults();
});

chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
  if (!isBackgroundRequest(message)) {
    return false;
  }

  void handleRequest(message)
    .then((response) => {
      sendResponse(response);
    })
    .catch((error) => {
      const response: RuntimeResult<null> = {
        error: getErrorMessage(error),
        ok: false
      };
      sendResponse(response);
    });

  return true;
});

async function handleRequest(message: BackgroundRequest): Promise<BackgroundResponse> {
  switch (message.type) {
    case "analysis:reveal":
      return success(await analyzeArticle(message.payload.url, message.payload.headline));
    case "settings:get":
      return success(await getSettings());
    case "settings:getPublic":
      return success(await getPublicSettings());
    case "settings:update": {
      await saveSettings(message.payload);
      const settings = await getSettings();
      await broadcastPublicSettings(settings);
      return success(settings);
    }
    case "settings:testConnection": {
      const settings = await getSettings();
      const providerId = message.payload.providerId ?? settings.activeProviderId;
      const provider = getProviderById(providerId);
      return success(await provider.testConnection(settings.providers[providerId]));
    }
    case "cache:clear":
      await clearCachedAnalyses();
      return success(null);
    default:
      return failure("Unsupported request.");
  }
}

async function initializeDefaults(): Promise<void> {
  const settings = await getSettings();
  await saveSettings(settings);
}

async function getPublicSettings(): Promise<PublicSettings> {
  const settings = await getSettings();
  return {
    debugModeEnabled: settings.debugModeEnabled,
    detectionThreshold: settings.detectionThreshold
  };
}

async function broadcastPublicSettings(settings: ExtensionSettings): Promise<void> {
  const message: ExtensionBroadcastMessage = {
    payload: {
      debugModeEnabled: settings.debugModeEnabled,
      detectionThreshold: settings.detectionThreshold
    },
    type: "settings:publicChanged"
  };

  try {
    await chrome.runtime.sendMessage(message);
  } catch {
    // Ignore when no other extension context is listening.
  }
}

function success<T>(data: T): RuntimeResult<T> {
  return {
    data,
    ok: true
  };
}

function failure(error: string): RuntimeResult<null> {
  return {
    error,
    ok: false
  };
}

function isBackgroundRequest(value: unknown): value is BackgroundRequest {
  return Boolean(
    value &&
      typeof value === "object" &&
      "type" in value &&
      typeof (value as { type: unknown }).type === "string" &&
      (value as { type: string }).type !== "article:parse" &&
      (value as { type: string }).type !== "settings:publicChanged"
  );
}
