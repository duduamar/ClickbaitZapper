import { getProviderDefinitions } from "../shared/ai/providerRegistry";
import type { RuntimeResult } from "../shared/messages";
import type { ExtensionSettings } from "../shared/types";

const statusNode = document.querySelector<HTMLParagraphElement>("#popup-status")!;
const providerNode = document.querySelector<HTMLParagraphElement>("#popup-provider")!;
const modelNode = document.querySelector<HTMLParagraphElement>("#popup-model")!;
const openOptionsButton = document.querySelector<HTMLButtonElement>("#open-options")!;

const providerDefinitions = getProviderDefinitions();

void initialize();

async function initialize() {
  const settings = await requestSettings();
  const provider = providerDefinitions.find(
    (definition) => definition.id === settings.activeProviderId
  );
  const providerConfig = settings.providers[settings.activeProviderId];

  providerNode.textContent = provider?.label ?? settings.activeProviderId;
  modelNode.textContent = providerConfig.model;

  if (provider?.requiresApiKey && !providerConfig.apiKey.trim()) {
    statusNode.textContent =
      "The active provider still needs an API key. Open settings to finish configuration.";
  } else {
    statusNode.textContent =
      "Ready to flag likely clickbait in your Facebook feed and reveal the missing detail on demand.";
  }

  openOptionsButton.addEventListener("click", () => {
    void chrome.runtime.openOptionsPage();
  });
}

async function requestSettings(): Promise<ExtensionSettings> {
  const response = (await chrome.runtime.sendMessage({
    type: "settings:get"
  })) as RuntimeResult<ExtensionSettings>;

  if (!response.ok) {
    throw new Error(response.error);
  }

  return response.data;
}
