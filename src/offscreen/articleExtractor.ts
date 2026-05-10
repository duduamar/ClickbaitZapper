import { Readability } from "@mozilla/readability";
import type { ArticleContent } from "../shared/types";
import { normalizeWhitespace } from "../shared/utils/text";

const PAYWALL_PATTERNS = [
  /subscribe to continue/i,
  /sign in to continue/i,
  /already a subscriber/i,
  /continue reading/i,
  /remaining this month/i,
  /start your subscription/i
];

export function extractArticleFromHtml(
  html: string,
  sourceUrl: string,
  finalUrl: string
): ArticleContent {
  const parser = new DOMParser();
  const document = parser.parseFromString(html, "text/html");
  return extractArticleFromDocument(document, sourceUrl, finalUrl);
}

export function extractArticleFromDocument(
  document: Document,
  sourceUrl: string,
  finalUrl: string
): ArticleContent {
  injectBaseHref(document, finalUrl);

  const readability = new Readability(document.cloneNode(true) as Document);
  const parsed = readability.parse();
  const excerpt = normalizeWhitespace(
    parsed?.excerpt ||
      getMetaContent(document, "description") ||
      getMetaContent(document, "og:description") ||
      ""
  );
  const fallbackText = normalizeWhitespace(extractFallbackText(document));
  const textContent = normalizeWhitespace(parsed?.textContent || fallbackText || excerpt);
  const warnings: string[] = [];
  const paywalled = detectPaywall(document, textContent);

  if (paywalled) {
    warnings.push("Possible paywall or subscriber gate detected.");
  }

  if (textContent.length < 180) {
    warnings.push("Readable article text is very short.");
  }

  if (!textContent && !excerpt) {
    throw new Error("Could not extract readable article text.");
  }

  return {
    byline: normalizeOptionalText(parsed?.byline),
    excerpt,
    finalUrl,
    length: textContent.length,
    paywalled,
    siteName:
      normalizeOptionalText(parsed?.siteName) ||
      normalizeOptionalText(getMetaContent(document, "og:site_name")) ||
      new URL(finalUrl).hostname,
    textContent,
    title:
      normalizeOptionalText(parsed?.title) ||
      normalizeOptionalText(getMetaContent(document, "og:title")) ||
      normalizeOptionalText(document.title) ||
      sourceUrl,
    url: sourceUrl,
    warnings
  };
}

function injectBaseHref(document: Document, finalUrl: string) {
  if (!document.head) {
    return;
  }

  const base = document.createElement("base");
  base.href = finalUrl;
  document.head.prepend(base);
}

function detectPaywall(document: Document, textContent: string): boolean {
  if (PAYWALL_PATTERNS.some((pattern) => pattern.test(textContent))) {
    return true;
  }

  const bodyText = normalizeWhitespace(document.body?.textContent || "");
  return PAYWALL_PATTERNS.some((pattern) => pattern.test(bodyText));
}

function extractFallbackText(document: Document): string {
  const fallbackRoot =
    document.querySelector("main") ||
    document.querySelector("article") ||
    document.body;

  return fallbackRoot?.textContent || "";
}

function getMetaContent(document: Document, key: string): string {
  return (
    document.querySelector(`meta[name="${key}"]`)?.getAttribute("content") ||
    document.querySelector(`meta[property="${key}"]`)?.getAttribute("content") ||
    ""
  );
}

function normalizeOptionalText(value?: string | null): string | undefined {
  const normalized = normalizeWhitespace(value || "");
  return normalized || undefined;
}
