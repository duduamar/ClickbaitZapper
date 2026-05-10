import type { LLMProvider } from "./LLMProvider";
import type { ProviderDefinition, ProviderId } from "../types";
import {
  AnthropicProvider,
  anthropicDefinition
} from "./providers/AnthropicProvider";
import {
  GenericOpenAICompatibleProvider,
  genericOpenAICompatibleDefinition
} from "./providers/GenericOpenAICompatibleProvider";
import { MockProvider, mockDefinition } from "./providers/MockProvider";
import { OpenAIProvider, openAIDefinition } from "./providers/OpenAIProvider";

const providerInstances: Record<ProviderId, LLMProvider> = {
  anthropic: new AnthropicProvider(),
  mock: new MockProvider(),
  openai: new OpenAIProvider(),
  "openai-compatible": new GenericOpenAICompatibleProvider()
};

export const PROVIDER_DEFINITIONS: ProviderDefinition[] = [
  openAIDefinition,
  anthropicDefinition,
  genericOpenAICompatibleDefinition,
  mockDefinition
];

export function getProviderById(providerId: ProviderId): LLMProvider {
  return providerInstances[providerId];
}

export function getProviderDefinitions(): ProviderDefinition[] {
  return PROVIDER_DEFINITIONS;
}
