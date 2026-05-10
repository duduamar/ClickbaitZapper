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

interface OpenAIChatResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
  model?: string;
}

const OPENAI_DEFINITION: ProviderDefinition = {
  defaultConfig: {
    apiKey: "",
    baseUrl: "https://api.openai.com/v1",
    maxTokens: 220,
    model: "gpt-4.1-mini",
    temperature: 0.2,
    timeoutMs: 30_000
  },
  description: "Native OpenAI chat completions provider.",
  id: "openai",
  label: "OpenAI",
  requiresApiKey: true,
  supportsCustomBaseUrl: true
};

export class OpenAIProvider extends BaseLLMProvider {
  constructor() {
    super(OPENAI_DEFINITION);
  }

  async generateReveal(
    input: GenerateRevealInput,
    config: ProviderConfig
  ): Promise<GenerateRevealOutput> {
    this.ensureConfig(config);
    const { systemPrompt, userPrompt } = buildRevealPrompt(input);
    const response = await fetchJson<OpenAIChatResponse>(
      `${config.baseUrl.replace(/\/$/, "")}/chat/completions`,
      {
        body: JSON.stringify({
          max_tokens: config.maxTokens,
          messages: [
            { content: systemPrompt, role: "system" },
            { content: userPrompt, role: "user" }
          ],
          model: config.model,
          temperature: config.temperature
        }),
        headers: {
          "Authorization": `Bearer ${config.apiKey}`,
          "Content-Type": "application/json"
        },
        method: "POST"
      },
      {
        retries: 2,
        timeoutMs: config.timeoutMs
      }
    );

    const summary = response.choices?.[0]?.message?.content?.trim();

    if (!summary) {
      throw new Error("OpenAI returned an empty response.");
    }

    return {
      model: response.model ?? config.model,
      summary: this.compactSummary(summary)
    };
  }

  async testConnection(config: ProviderConfig): Promise<ConnectionTestResult> {
    this.ensureConfig(config);
    await fetchJson<OpenAIChatResponse>(
      `${config.baseUrl.replace(/\/$/, "")}/chat/completions`,
      {
        body: JSON.stringify({
          max_tokens: 12,
          messages: [{ content: "Reply with OK.", role: "user" }],
          model: config.model,
          temperature: 0
        }),
        headers: {
          "Authorization": `Bearer ${config.apiKey}`,
          "Content-Type": "application/json"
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

export const openAIDefinition = OPENAI_DEFINITION;
