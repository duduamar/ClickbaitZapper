import { fetchText } from "../shared/utils/fetch";
import { isSupportedArticleUrl, normalizeUrl } from "../shared/utils/url";

const HTML_ACCEPT_HEADER =
  "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8";

export interface FetchedArticleHtml {
  finalUrl: string;
  html: string;
  normalizedUrl: string;
  paywallHint: boolean;
}

export async function fetchArticleHtml(rawUrl: string): Promise<FetchedArticleHtml> {
  if (!isSupportedArticleUrl(rawUrl)) {
    throw new Error("Only regular external article URLs are supported.");
  }

  const normalizedUrl = normalizeUrl(rawUrl);
  const { response, text } = await fetchText(
    normalizedUrl,
    {
      headers: {
        Accept: HTML_ACCEPT_HEADER
      },
      redirect: "follow"
    },
    {
      retries: 1,
      timeoutMs: 20_000
    }
  );

  const contentType = response.headers.get("content-type") ?? "";

  if (
    !contentType.includes("text/html") &&
    !contentType.includes("application/xhtml+xml")
  ) {
    throw new Error("The linked page did not return HTML content.");
  }

  const finalUrl = normalizeUrl(response.url || normalizedUrl);

  return {
    finalUrl,
    html: text,
    normalizedUrl,
    paywallHint: detectPaywallHint(text)
  };
}

function detectPaywallHint(html: string): boolean {
  return [
    /subscribe to continue/i,
    /already a subscriber/i,
    /sign in to continue/i,
    /continue reading/i,
    /remaining this month/i
  ].some((pattern) => pattern.test(html));
}
