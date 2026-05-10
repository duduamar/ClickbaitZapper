import type { FeedCandidate } from "../shared/types";
import { normalizeWhitespace } from "../shared/utils/text";
import { isSupportedArticleUrl, normalizeUrl } from "../shared/utils/url";

const MIN_HEADLINE_LENGTH = 24;
const MAX_HEADLINE_LENGTH = 220;
const EXCLUDED_TEXT = new Set([
  "learn more",
  "see more",
  "watch more",
  "shop now",
  "read more",
  "open"
]);

interface LinkCandidate {
  headline: string;
  normalizedUrl: string;
  score: number;
  url: string;
}

export function extractFeedCandidate(
  post: Element,
  index: number
): FeedCandidate | null {
  const anchors = Array.from(post.querySelectorAll<HTMLAnchorElement>("a[href]"));
  const linkCandidates = anchors
    .map((anchor) => createLinkCandidate(anchor))
    .filter((candidate): candidate is LinkCandidate => Boolean(candidate))
    .sort((left, right) => right.score - left.score);

  const bestCandidate = linkCandidates[0];

  if (!bestCandidate) {
    return null;
  }

  return {
    headline: bestCandidate.headline,
    normalizedUrl: bestCandidate.normalizedUrl,
    postId:
      post.getAttribute("data-ft") ||
      post.getAttribute("aria-labelledby") ||
      `post-${index}-${bestCandidate.normalizedUrl}`,
    url: bestCandidate.url
  };
}

function createLinkCandidate(anchor: HTMLAnchorElement): LinkCandidate | null {
  const rawHref = anchor.href;

  if (!rawHref || !isSupportedArticleUrl(rawHref)) {
    return null;
  }

  const headline = selectHeadline(anchor);

  if (!headline) {
    return null;
  }

  if (
    headline.length < MIN_HEADLINE_LENGTH ||
    headline.length > MAX_HEADLINE_LENGTH ||
    headline.split(/\s+/).length < 4
  ) {
    return null;
  }

  return {
    headline,
    normalizedUrl: normalizeUrl(rawHref),
    score: scoreHeadlineCandidate(anchor, headline),
    url: rawHref
  };
}

function selectHeadline(anchor: HTMLAnchorElement): string | null {
  const candidates = [
    anchor.innerText,
    anchor.textContent,
    anchor.getAttribute("aria-label"),
    anchor.getAttribute("title"),
    anchor.closest("h1, h2, h3, h4")?.textContent,
    Array.from(anchor.querySelectorAll('span[dir="auto"]'))
      .map((element) => element.textContent || "")
      .join(" ")
  ]
    .map((value) => normalizeWhitespace(value || ""))
    .filter(Boolean)
    .filter((value) => !EXCLUDED_TEXT.has(value.toLowerCase()))
    .filter((value) => !looksLikeDomainLabel(value));

  if (candidates.length === 0) {
    return null;
  }

  candidates.sort((left, right) => right.length - left.length);
  return candidates[0];
}

function scoreHeadlineCandidate(anchor: HTMLAnchorElement, headline: string): number {
  let score = headline.length;

  if (anchor.closest("h1, h2, h3, h4")) {
    score += 30;
  }

  if (anchor.querySelector("img")) {
    score -= 10;
  }

  if (/[?!]/.test(headline)) {
    score += 8;
  }

  if (headline.split(/\s+/).length >= 6) {
    score += 10;
  }

  return score;
}

function looksLikeDomainLabel(text: string): boolean {
  return /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(text);
}
