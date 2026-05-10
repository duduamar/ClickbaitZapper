import { BaseLLMProvider } from "../LLMProvider";
import { buildRevealPrompt } from "../prompt";
import type {
  ConnectionTestResult,
  GenerateRevealInput,
  GenerateRevealOutput,
  ProviderConfig,
  ProviderDefinition
} from "../../types";
import { fetchJson } from "../../utils/fetch";

interface AnthropicMessageResponse {
  content?: Array<{
    text?: string;
    type?: string;
  }>;
  model?: string;
}

const ANTHROPIC_DEFINITION: ProviderDefinition = {
  defaultConfig: {
    apiKey: "",
    baseUrl: "https://api.anthropic.com",
    maxTokens: 220,
    model: "claude-3-5-haiku-latest",
    temperature: 0.2,
    timeoutMs: 30_000
  },
  description: "Anthropic Messages API provider.",
  id: "anthropic",
  label: "Anthropic",
  requiresApiKey: true,
  supportsCustomBaseUrl: true
};

export class AnthropicProvider extends BaseLLMProvider {
  constructor() {
    super(ANTHROPIC_DEFINITION);
  }

  async generateReveal(
    input: GenerateRevealInput,
    config: ProviderConfig
  ): Promise<GenerateRevealOutput> {
    this.ensureConfig(config);
    const { systemPrompt, userPrompt } = buildRevealPrompt(input);
    const response = await fetchJson<AnthropicMessageResponse>(
      `${config.baseUrl.replace(/\/$/, "")}/v1/messages`,
      {
        body: JSON.stringify({
          max_tokens: config.maxTokens,
          messages: [{ content: userPrompt, role: "user" }],
          model: config.model,
          system: systemPrompt,
          temperature: config.temperature
        }),
        headers: {
          "Content-Type": "application/json",
          "anthropic-version": "2023-06-01",
          "x-api-key": config.apiKey
        },
        method: "POST"
      },
      {
        retries: 2,
        timeoutMs: config.timeoutMs
      }
    );

    const summary = response.content?.find((item) => item.type === "text")?.text?.trim();

    if (!summary) {
      throw new Error("Anthropic returned an empty response.");
    }

    return {
      model: response.model ?? config.model,
      summary: this.compactSummary(summary)
    };
  }

  async testConnection(config: ProviderConfig): Promise<ConnectionTestResult> {
    this.ensureConfig(config);
    await fetchJson<AnthropicMessageResponse>(
      `${config.baseUrl.replace(/\/$/, "")}/v1/messages`,
      {
        body: JSON.stringify({
          max_tokens: 12,
          messages: [{ content: "Reply with OK.", role: "user" }],
          model: config.model,
          temperature: 0
        }),
        headers: {
          "Content-Type": "application/json",
          "anthropic-version": "2023-06-01",
          "x-api-key": config.apiKey
        },
        method: "POST"
      },
      {
        retries: 1,
        timeoutMs: config.timeoutMs
      }
    );

    return {
      message: "Connection succeeded.",
      providerId: this.definition.id,
      success: true
    };
  }
}

export const anthropicDefinition = ANTHROPIC_DEFINITION;
