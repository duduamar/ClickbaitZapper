import type {
  ConnectionTestResult,
  GenerateRevealInput,
  GenerateRevealOutput,
  ProviderConfig,
  ProviderDefinition
} from "../types";
import { normalizeWhitespace, truncateText } from "../utils/text";

export interface LLMProvider {
  readonly definition: ProviderDefinition;
  generateReveal(
    input: GenerateRevealInput,
    config: ProviderConfig
  ): Promise<GenerateRevealOutput>;
  testConnection(config: ProviderConfig): Promise<ConnectionTestResult>;
}

export abstract class BaseLLMProvider implements LLMProvider {
  readonly definition: ProviderDefinition;

  protected constructor(definition: ProviderDefinition) {
    this.definition = definition;
  }

  abstract generateReveal(
    input: GenerateRevealInput,
    config: ProviderConfig
  ): Promise<GenerateRevealOutput>;

  abstract testConnection(config: ProviderConfig): Promise<ConnectionTestResult>;

  protected ensureConfig(config: ProviderConfig) {
    if (this.definition.requiresApiKey && !config.apiKey.trim()) {
      throw new Error(`${this.definition.label} requires an API key.`);
    }

    if (!config.model.trim()) {
      throw new Error("Model name is required.");
    }

    if (!config.baseUrl.trim()) {
      throw new Error("API endpoint URL is required.");
    }
  }

  protected compactSummary(summary: string): string {
    return truncateText(normalizeWhitespace(summary), 420);
  }
}
