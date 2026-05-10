import type { FeedCandidate } from "../shared/types";
import { normalizeWhitespace, truncateText } from "../shared/utils/text";
import { isSupportedArticleUrl, normalizeUrl } from "../shared/utils/url";

const MIN_HEADLINE_LENGTH = 24;
const MAX_HEADLINE_LENGTH = 220;
const MIN_HEADLINE_WORDS = 4;
const EXCLUDED_TEXT = new Set([
  "learn more",
  "see more",
  "watch more",
  "shop now",
  "read more",
  "open"
]);

export type FeedLinkInspectionStatus =
  | "selected"
  | "unsupported-url"
  | "missing-headline"
  | "headline-too-short"
  | "headline-too-long"
  | "headline-too-few-words";

export interface FeedLinkInspection {
  headline: string | null;
  normalizedUrl: string | null;
  reason: string;
  score: number | null;
  status: FeedLinkInspectionStatus;
  url: string;
  wordCount: number;
}

export interface FeedCandidateInspection {
  candidate: FeedCandidate | null;
  details: string[];
  linkInspections: FeedLinkInspection[];
  summary: string;
}

interface LinkCandidate extends FeedLinkInspection {
  headline: string;
  normalizedUrl: string;
  score: number;
  status: "selected";
}

export function extractFeedCandidate(
  post: Element,
  index: number
): FeedCandidate | null {
  return inspectFeedCandidate(post, index).candidate;
}

export function inspectFeedCandidate(
  post: Element,
  index: number
): FeedCandidateInspection {
  const anchors = Array.from(post.querySelectorAll<HTMLAnchorElement>("a[href]"));
  const linkInspections = anchors.map((anchor) => inspectLinkCandidate(anchor));
  const linkCandidates = linkInspections
    .filter(isSelectedLinkCandidate)
    .sort((left, right) => right.score - left.score);

  const bestCandidate = linkCandidates[0];

  if (!bestCandidate) {
    return {
      candidate: null,
      details: buildNoCandidateDetails(anchors.length, linkInspections),
      linkInspections,
      summary: buildNoCandidateSummary(anchors.length, linkInspections)
    };
  }

  const candidate: FeedCandidate = {
    headline: bestCandidate.headline,
    normalizedUrl: bestCandidate.normalizedUrl,
    postId: createPostId(post, index, bestCandidate.normalizedUrl),
    url: bestCandidate.url
  };

  return {
    candidate,
    details: buildCandidateDetails(anchors.length, linkInspections, bestCandidate),
    linkInspections,
    summary: "Found a usable article link and extracted a candidate headline."
  };
}

function inspectLinkCandidate(anchor: HTMLAnchorElement): FeedLinkInspection {
  const rawHref = anchor.href;

  if (!rawHref || !isSupportedArticleUrl(rawHref)) {
    return {
      headline: null,
      normalizedUrl: null,
      reason: "Skipped this link because it points to Facebook or another unsupported URL.",
      score: null,
      status: "unsupported-url",
      url: rawHref,
      wordCount: 0
    };
  }

  const headline = selectHeadline(anchor);

  if (!headline) {
    return {
      headline: null,
      normalizedUrl: normalizeUrl(rawHref),
      reason: "The link looked valid, but the scanner could not extract readable headline text.",
      score: null,
      status: "missing-headline",
      url: rawHref,
      wordCount: 0
    };
  }

  const wordCount = headline.split(/\s+/).length;

  if (headline.length < MIN_HEADLINE_LENGTH) {
    return {
      headline,
      normalizedUrl: normalizeUrl(rawHref),
      reason: `Rejected the headline because it was only ${headline.length} characters; minimum is ${MIN_HEADLINE_LENGTH}.`,
      score: null,
      status: "headline-too-short",
      url: rawHref,
      wordCount
    };
  }

  if (headline.length > MAX_HEADLINE_LENGTH) {
    return {
      headline,
      normalizedUrl: normalizeUrl(rawHref),
      reason: `Rejected the headline because it was ${headline.length} characters; maximum is ${MAX_HEADLINE_LENGTH}.`,
      score: null,
      status: "headline-too-long",
      url: rawHref,
      wordCount
    };
  }

  if (wordCount < MIN_HEADLINE_WORDS) {
    return {
      headline,
      normalizedUrl: normalizeUrl(rawHref),
      reason: `Rejected the headline because it had only ${wordCount} words; minimum is ${MIN_HEADLINE_WORDS}.`,
      score: null,
      status: "headline-too-few-words",
      url: rawHref,
      wordCount
    };
  }

  return {
    headline,
    normalizedUrl: normalizeUrl(rawHref),
    reason: "Usable candidate selected.",
    score: scoreHeadlineCandidate(anchor, headline),
    status: "selected",
    url: rawHref,
    wordCount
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

function createPostId(post: Element, index: number, fallbackKey: string): string {
  return (
    post.getAttribute("data-ft") ||
    post.getAttribute("aria-labelledby") ||
    `post-${index}-${fallbackKey}`
  );
}

function buildNoCandidateSummary(
  anchorCount: number,
  linkInspections: FeedLinkInspection[]
): string {
  if (anchorCount === 0) {
    return "No links found in this post.";
  }

  const supportedLinks = linkInspections.filter(
    (inspection) => inspection.status !== "unsupported-url"
  );

  if (supportedLinks.length === 0) {
    return "No supported external article links found.";
  }

  if (
    supportedLinks.some((inspection) => inspection.status === "missing-headline")
  ) {
    return "Supported links were found, but no readable headline text was available.";
  }

  return "Supported links were found, but none exposed a usable headline.";
}

function buildNoCandidateDetails(
  anchorCount: number,
  linkInspections: FeedLinkInspection[]
): string[] {
  if (anchorCount === 0) {
    return [
      "The Facebook post container did not expose any anchor tags for the scanner to inspect."
    ];
  }

  const supportedLinks = linkInspections.filter(
    (inspection) => inspection.status !== "unsupported-url"
  );
  const details = [
    `Scanned ${anchorCount} anchor${anchorCount === 1 ? "" : "s"} inside this post.`,
    `Supported external article links: ${supportedLinks.length}.`
  ];

  return details.concat(summarizeRejectedLinks(linkInspections));
}

function buildCandidateDetails(
  anchorCount: number,
  linkInspections: FeedLinkInspection[],
  bestCandidate: LinkCandidate
): string[] {
  const supportedLinks = linkInspections.filter(
    (inspection) => inspection.status !== "unsupported-url"
  ).length;
  const usableCandidates = linkInspections.filter(isSelectedLinkCandidate).length;
  const details = [
    `Scanned ${anchorCount} anchor${anchorCount === 1 ? "" : "s"} and found ${supportedLinks} supported external link${supportedLinks === 1 ? "" : "s"}.`,
    `Picked the strongest headline from ${usableCandidates} usable candidate${usableCandidates === 1 ? "" : "s"}.`,
    `Selected headline length: ${bestCandidate.headline.length} characters across ${bestCandidate.wordCount} words.`
  ];

  return details.concat(summarizeRejectedLinks(linkInspections));
}

function summarizeRejectedLinks(linkInspections: FeedLinkInspection[]): string[] {
  return linkInspections
    .filter((inspection) => inspection.status !== "selected")
    .filter((inspection) => inspection.status !== "unsupported-url")
    .slice(0, 3)
    .map((inspection) => {
      const label = inspection.headline
        ? `"${truncateText(inspection.headline, 72)}"`
        : truncateText(inspection.url, 72);
      return `${label}: ${inspection.reason}`;
    });
}

function isSelectedLinkCandidate(
  inspection: FeedLinkInspection
): inspection is LinkCandidate {
  return (
    inspection.status === "selected" &&
    typeof inspection.score === "number" &&
    Boolean(inspection.headline) &&
    Boolean(inspection.normalizedUrl)
  );
}

function looksLikeDomainLabel(text: string): boolean {
  return /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(text);
}
