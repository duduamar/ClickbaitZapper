import { RequestError } from "../src/shared/utils/fetch";
import {
  formatOpenAICompatibleError,
  isLikelyLocalOllamaBaseUrl
} from "../src/shared/ai/providers/GenericOpenAICompatibleProvider";

describe("GenericOpenAICompatibleProvider helpers", () => {
  it("recognizes common local Ollama base URLs", () => {
    expect(isLikelyLocalOllamaBaseUrl("http://localhost:11434/v1")).toBe(true);
    expect(isLikelyLocalOllamaBaseUrl("http://127.0.0.1:11434")).toBe(true);
    expect(isLikelyLocalOllamaBaseUrl("https://example.com/v1")).toBe(false);
    expect(isLikelyLocalOllamaBaseUrl("not-a-url")).toBe(false);
  });

  it("turns local Ollama 403s into a setup hint", () => {
    const result = formatOpenAICompatibleError(
      new RequestError("Forbidden", { status: 403 }),
      "http://localhost:11434/v1"
    );

    expect(result.message).toContain("Ollama blocked the extension origin");
    expect(result.message).toContain("OLLAMA_ORIGINS");
  });

  it("leaves unrelated provider errors unchanged", () => {
    const original = new RequestError("Forbidden", { status: 403 });
    const result = formatOpenAICompatibleError(original, "https://openrouter.ai/api/v1");

    expect(result).toBe(original);
  });
});
