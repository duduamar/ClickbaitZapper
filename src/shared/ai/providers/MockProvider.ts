import { BaseLLMProvider } from "../LLMProvider";
import type {
  ConnectionTestResult,
  GenerateRevealInput,
  GenerateRevealOutput,
  ProviderDefinition
} from "../../types";
import { normalizeWhitespace } from "../../utils/text";

const MOCK_DEFINITION: ProviderDefinition = {
  defaultConfig: {
    apiKey: "",
    baseUrl: "mock://local",
    maxTokens: 160,
    model: "mock-clickbait-v1",
    temperature: 0,
    timeoutMs: 5_000
  },
  description: "Local mock provider used for development and tests.",
  id: "mock",
  label: "Mock provider",
  requiresApiKey: false,
  supportsCustomBaseUrl: false
};

export class MockProvider extends BaseLLMProvider {
  constructor() {
    super(MOCK_DEFINITION);
  }

  async generateReveal(input: GenerateRevealInput): Promise<GenerateRevealOutput> {
    const firstSentences = normalizeWhitespace(input.article.textContent)
      .split(/(?<=[.!?])\s+/)
      .slice(0, 2)
      .join(" ");

    const fallback = input.article.excerpt || input.article.title;
    const summary = firstSentences || fallback || "The article did not expose a clear missing detail.";

    return {
      model: this.definition.defaultConfig.model,
      summary: this.compactSummary(summary)
    };
  }

  async testConnection(): Promise<ConnectionTestResult> {
    return {
      message: "Mock provider is ready.",
      providerId: this.definition.id,
      success: true
    };
  }
}

export const mockDefinition = MOCK_DEFINITION;
