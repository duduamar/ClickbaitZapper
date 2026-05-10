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

interface OpenAICompatibleResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
  model?: string;
}

const GENERIC_OPENAI_COMPATIBLE_DEFINITION: ProviderDefinition = {
  defaultConfig: {
    apiKey: "",
    baseUrl: "https://api.openai.com/v1",
    maxTokens: 220,
    model: "gpt-4.1-mini",
    temperature: 0.2,
    timeoutMs: 30_000
  },
  description: "Works with OpenAI-compatible APIs such as OpenRouter, Groq, LM Studio, Ollama, or vLLM.",
  id: "openai-compatible",
  label: "OpenAI-compatible",
  requiresApiKey: false,
  supportsCustomBaseUrl: true
};

export class GenericOpenAICompatibleProvider extends BaseLLMProvider {
  constructor() {
    super(GENERIC_OPENAI_COMPATIBLE_DEFINITION);
  }

  async generateReveal(
    input: GenerateRevealInput,
    config: ProviderConfig
  ): Promise<GenerateRevealOutput> {
    this.ensureConfig({
      ...config,
      apiKey: this.definition.requiresApiKey ? config.apiKey : "optional"
    });
    const { systemPrompt, userPrompt } = buildRevealPrompt(input);
    const response = await fetchJson<OpenAICompatibleResponse>(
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
        headers: buildHeaders(config),
        method: "POST"
      },
      {
        retries: 2,
        timeoutMs: config.timeoutMs
      }
    );

    const summary = response.choices?.[0]?.message?.content?.trim();

    if (!summary) {
      throw new Error("Provider returned an empty response.");
    }

    return {
      model: response.model ?? config.model,
      summary: this.compactSummary(summary)
    };
  }

  async testConnection(config: ProviderConfig): Promise<ConnectionTestResult> {
    this.ensureConfig({
      ...config,
      apiKey: this.definition.requiresApiKey ? config.apiKey : "optional"
    });
    await fetchJson<OpenAICompatibleResponse>(
      `${config.baseUrl.replace(/\/$/, "")}/chat/completions`,
      {
        body: JSON.stringify({
          max_tokens: 12,
          messages: [{ content: "Reply with OK.", role: "user" }],
          model: config.model,
          temperature: 0
        }),
        headers: buildHeaders(config),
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

function buildHeaders(config: ProviderConfig): HeadersInit {
  const headers: Record<string, string> = {
    "Content-Type": "application/json"
  };

  if (config.apiKey.trim()) {
    headers.Authorization = `Bearer ${config.apiKey}`;
  }

  return headers;
}

export const genericOpenAICompatibleDefinition =
  GENERIC_OPENAI_COMPATIBLE_DEFINITION;
