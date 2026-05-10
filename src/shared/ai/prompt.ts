import type { GenerateRevealInput } from "../types";
import { truncateText } from "../utils/text";

const ARTICLE_TEXT_LIMIT = 12_000;

export function buildRevealPrompt(input: GenerateRevealInput): {
  systemPrompt: string;
  userPrompt: string;
} {
  const truncatedArticle = truncateText(input.article.textContent, ARTICLE_TEXT_LIMIT);
  const warnings =
    input.article.warnings.length > 0
      ? `Warnings: ${input.article.warnings.join("; ")}`
      : "Warnings: none";

  return {
    systemPrompt: [
      "You reveal the concrete fact hidden by a clickbait headline.",
      "Use only the provided article text and metadata.",
      "Respond in 1-3 concise sentences with a calm, non-sensational tone.",
      "If the article is ambiguous or incomplete, say so plainly instead of guessing."
    ].join(" "),
    userPrompt: [
      `Headline seen on Facebook: ${input.headline}`,
      `Article title: ${input.article.title}`,
      `Article excerpt: ${input.article.excerpt || "Not available."}`,
      `Source: ${input.article.siteName || "Unknown source"}`,
      warnings,
      "Article text:",
      truncatedArticle
    ].join("\n\n")
  };
}
