import { getProviderById, getProviderDefinitions } from "../src/shared/ai/providerRegistry";

describe("provider registry", () => {
  it("includes the required provider families", () => {
    const ids = getProviderDefinitions().map((definition) => definition.id);

    expect(ids).toEqual(
      expect.arrayContaining(["openai", "anthropic", "openai-compatible"])
    );
  });

  it("offers a mock provider for offline testing", async () => {
    const provider = getProviderById("mock");
    const result = await provider.generateReveal(
      {
        article: {
          excerpt: "Scientists found a buried shipwreck during a harbor survey.",
          finalUrl: "https://example.com/story",
          length: 320,
          paywalled: false,
          siteName: "Example News",
          textContent:
            "Scientists found a buried shipwreck during a harbor survey. Divers confirmed it dates back to the 1800s.",
          title: "Shipwreck discovered in city harbor",
          url: "https://example.com/story",
          warnings: []
        },
        headline: "They found this under the harbor and what happened next was shocking"
      },
      {
        apiKey: "",
        baseUrl: "mock://local",
        maxTokens: 160,
        model: "mock-clickbait-v1",
        temperature: 0,
        timeoutMs: 5_000
      }
    );

    expect(result.summary).toContain("Scientists found a buried shipwreck");
  });
});
