import { getProviderDefinitions } from "../shared/ai/providerRegistry";
import type { BackgroundResponse, RuntimeResult } from "../shared/messages";
import type { ConnectionTestResult, ExtensionSettings, ProviderId } from "../shared/types";

const providerSelect = document.querySelector<HTMLSelectElement>("#provider-select")!;
const baseUrlInput = document.querySelector<HTMLInputElement>("#base-url")!;
const apiKeyInput = document.querySelector<HTMLInputElement>("#api-key")!;
const modelInput = document.querySelector<HTMLInputElement>("#model")!;
const temperatureInput = document.querySelector<HTMLInputElement>("#temperature")!;
const maxTokensInput = document.querySelector<HTMLInputElement>("#max-tokens")!;
const thresholdInput = document.querySelector<HTMLInputElement>("#threshold")!;
const debugModeInput = document.querySelector<HTMLInputElement>("#debug-mode")!;
const saveButton = document.querySelector<HTMLButtonElement>("#save-button")!;
const testButton = document.querySelector<HTMLButtonElement>("#test-button")!;
const clearCacheButton = document.querySelector<HTMLButtonElement>("#clear-cache-button")!;
const status = document.querySelector<HTMLParagraphElement>("#status")!;

const definitions = getProviderDefinitions();

let settingsState: ExtensionSettings;
let selectedProviderId: ProviderId;

void initialize();

async function initialize() {
  populateProviderOptions();
  settingsState = await requestSettings();
  selectedProviderId = settingsState.activeProviderId;
  providerSelect.value = selectedProviderId;
  renderProviderConfig(selectedProviderId);
  bindEvents();
}

function populateProviderOptions() {
  definitions.forEach((definition) => {
    const option = document.createElement("option");
    option.value = definition.id;
    option.textContent = definition.label;
    providerSelect.append(option);
  });
}

function bindEvents() {
  providerSelect.addEventListener("change", () => {
    persistCurrentProviderConfig();
    selectedProviderId = providerSelect.value as ProviderId;
    renderProviderConfig(selectedProviderId);
    setStatus(
      definitions.find((definition) => definition.id === selectedProviderId)?.description ||
        "",
      "success"
    );
  });

  saveButton.addEventListener("click", () => {
    void saveSettingsToBackground();
  });

  testButton.addEventListener("click", () => {
    void testCurrentProvider();
  });

  clearCacheButton.addEventListener("click", () => {
    void clearCache();
  });
}

function renderProviderConfig(providerId: ProviderId) {
  const providerConfig = settingsState.providers[providerId];
  baseUrlInput.value = providerConfig.baseUrl;
  apiKeyInput.value = providerConfig.apiKey;
  modelInput.value = providerConfig.model;
  temperatureInput.value = providerConfig.temperature.toString();
  maxTokensInput.value = providerConfig.maxTokens.toString();
  thresholdInput.value = settingsState.detectionThreshold.toString();
  debugModeInput.checked = settingsState.debugModeEnabled;
}

function persistCurrentProviderConfig() {
  if (!settingsState) {
    return;
  }

  settingsState.providers[selectedProviderId] = {
    ...settingsState.providers[selectedProviderId],
    apiKey: apiKeyInput.value.trim(),
    baseUrl: baseUrlInput.value.trim(),
    maxTokens: Number(maxTokensInput.value),
    model: modelInput.value.trim(),
    temperature: Number(temperatureInput.value)
  };
  settingsState.detectionThreshold = Number(thresholdInput.value);
  settingsState.debugModeEnabled = debugModeInput.checked;
}

async function saveSettingsToBackground(): Promise<boolean> {
  persistCurrentProviderConfig();
  settingsState.activeProviderId = selectedProviderId;

  setBusy(true);
  setStatus("Saving settings...", "success");

  const response = (await chrome.runtime.sendMessage({
    payload: settingsState,
    type: "settings:update"
  })) as RuntimeResult<ExtensionSettings>;

  setBusy(false);

  if (!response.ok) {
    setStatus(response.error, "error");
    return false;
  }

  settingsState = response.data;
  renderProviderConfig(selectedProviderId);
  setStatus("Settings saved.", "success");
  return true;
}

async function testCurrentProvider() {
  const saveSucceeded = await saveSettingsToBackground();

  if (!saveSucceeded) {
    return;
  }

  setBusy(true);
  setStatus("Testing provider connection...", "success");

  const response = (await chrome.runtime.sendMessage({
    payload: {
      providerId: selectedProviderId
    },
    type: "settings:testConnection"
  })) as RuntimeResult<ConnectionTestResult>;

  setBusy(false);

  if (!response.ok) {
    setStatus(response.error, "error");
    return;
  }

  setStatus(response.data.message, "success");
}

async function clearCache() {
  setBusy(true);
  setStatus("Clearing cached article analyses...", "success");

  const response = (await chrome.runtime.sendMessage({
    type: "cache:clear"
  })) as BackgroundResponse;

  setBusy(false);

  if (!response.ok) {
    setStatus(response.error, "error");
    return;
  }

  setStatus("Local cache cleared.", "success");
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

function setStatus(message: string, variant: "error" | "success") {
  status.textContent = message;
  status.dataset.variant = variant;
}

function setBusy(isBusy: boolean) {
  saveButton.disabled = isBusy;
  testButton.disabled = isBusy;
  clearCacheButton.disabled = isBusy;
}
