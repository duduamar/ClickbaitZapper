import { getProviderById } from "../shared/ai/providerRegistry";
import { saveCachedAnalysis, getCachedAnalysis } from "../shared/storage/cache";
import { getSettings } from "../shared/storage/settings";
import type { RevealResult } from "../shared/types";
import { getErrorMessage } from "../shared/utils/errors";
import { normalizeUrl } from "../shared/utils/url";
import { fetchArticleHtml } from "./fetchArticle";
import { parseArticleWithOffscreen } from "./offscreenManager";

const pendingAnalyses = new Map<string, Promise<RevealResult>>();

export async function analyzeArticle(
  rawUrl: string,
  headline: string
): Promise<RevealResult> {
  const normalizedUrl = normalizeUrl(rawUrl);
  const cached = await getCachedAnalysis(normalizedUrl);

  if (cached) {
    return {
      ...cached.response,
      cached: true
    };
  }

  const existingRequest = pendingAnalyses.get(normalizedUrl);

  if (existingRequest) {
    return existingRequest;
  }

  const request = runAnalysis(rawUrl, normalizedUrl, headline).finally(() => {
    pendingAnalyses.delete(normalizedUrl);
  });

  pendingAnalyses.set(normalizedUrl, request);
  return request;
}

async function runAnalysis(
  rawUrl: string,
  normalizedUrl: string,
  headline: string
): Promise<RevealResult> {
  try {
    const settings = await getSettings();
    const providerId = settings.activeProviderId;
    const provider = getProviderById(providerId);
    const providerConfig = settings.providers[providerId];
    const articleResponse = await fetchArticleHtml(rawUrl);
    const article = await parseArticleWithOffscreen({
      finalUrl: articleResponse.finalUrl,
      html: articleResponse.html,
      url: rawUrl
    });

    if (articleResponse.paywallHint && !article.paywalled) {
      article.paywalled = true;
      article.warnings.push("The fetched HTML looked like a paywalled page.");
    }

    if (article.length < 180) {
      throw new Error("Readable article content was too short to analyze reliably.");
    }

    const reveal = await provider.generateReveal(
      {
        article,
        headline
      },
      providerConfig
    );

    const result: RevealResult = {
      articleUrl: article.finalUrl,
      cached: false,
      confidence: inferConfidence(article),
      generatedAt: new Date().toISOString(),
      headline,
      model: reveal.model,
      providerId,
      summary: reveal.summary
    };

    await saveCachedAnalysis({
      createdAt: Date.now(),
      headline,
      normalizedUrl,
      response: result,
      url: rawUrl
    });

    return result;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

function inferConfidence(article: { length: number; paywalled: boolean; warnings: string[] }) {
  if (article.paywalled || article.warnings.length >= 2) {
    return "low" as const;
  }

  if (article.length < 1_000 || article.warnings.length > 0) {
    return "medium" as const;
  }

  return "high" as const;
}
