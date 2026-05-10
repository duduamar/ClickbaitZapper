import type { ClickbaitAssessment } from "../types";
import { normalizeWhitespace } from "../utils/text";

export const DEFAULT_CLICKBAIT_THRESHOLD = 5;

const PHRASE_RULES = [
  {
    pattern: /\byou won'?t believe\b/i,
    reason: "Classic curiosity-gap phrasing",
    weight: 4
  },
  {
    pattern: /\bwhat happened next\b/i,
    reason: "Withholds the outcome on purpose",
    weight: 4
  },
  {
    pattern: /\b(shocking|jaw-dropping|mind-blowing|unbelievable)\b/i,
    reason: "Uses sensational wording",
    weight: 3
  },
  {
    pattern: /\bthis (one|guy|woman|trick|reason)\b/i,
    reason: "Uses vague references instead of concrete details",
    weight: 2.5
  },
  {
    pattern: /\bthe reason why\b/i,
    reason: "Promises explanation without saying it",
    weight: 2.5
  },
  {
    pattern: /\bcan you guess\b/i,
    reason: "Invites guessing instead of stating facts",
    weight: 2.5
  },
  {
    pattern: /\bwait until you see\b/i,
    reason: "Teases a reveal without substance",
    weight: 3
  },
  {
    pattern: /\bnumber \d+ will\b/i,
    reason: "Uses listicle teaser phrasing",
    weight: 2
  },
  {
    pattern: /\bwhat (he|she|they|this) did next\b/i,
    reason: "Uses withheld action framing",
    weight: 4
  }
];

const VAGUE_REFERENCE_RULES = [
  /\bthis\b/i,
  /\bthey\b/i,
  /\bhe\b/i,
  /\bshe\b/i,
  /\bit\b/i,
  /\bthese\b/i,
  /\bthose\b/i
];

export function scoreHeadlineForClickbait(
  headline: string,
  threshold = DEFAULT_CLICKBAIT_THRESHOLD
): ClickbaitAssessment {
  const normalizedHeadline = normalizeWhitespace(headline);
  let score = 0;
  const reasons = new Set<string>();
  const matchedPhrases = new Set<string>();

  for (const rule of PHRASE_RULES) {
    const match = normalizedHeadline.match(rule.pattern);

    if (!match) {
      continue;
    }

    score += rule.weight;
    reasons.add(rule.reason);
    matchedPhrases.add(match[0]);
  }

  const vagueReferenceMatches = VAGUE_REFERENCE_RULES.filter((rule) =>
    rule.test(normalizedHeadline)
  ).length;

  if (vagueReferenceMatches >= 2) {
    score += 2;
    reasons.add("Stacks vague references instead of naming the subject");
  }

  if (/\?/.test(normalizedHeadline)) {
    score += 1.5;
    reasons.add("Uses a question to tease the missing detail");
  }

  if (/!{2,}/.test(normalizedHeadline)) {
    score += 1;
    reasons.add("Uses exaggerated punctuation");
  }

  if (/\b(secret|truth|finally|revealed)\b/i.test(normalizedHeadline)) {
    score += 2;
    reasons.add("Hints that the important fact is being withheld");
  }

  if (/\b\d+\s+(things|ways|reasons|facts)\b/i.test(normalizedHeadline)) {
    score += 1.5;
    reasons.add("Listicle framing often used with teaser headlines");
  }

  return {
    headline: normalizedHeadline,
    isLikelyClickbait: score >= threshold,
    matchedPhrases: [...matchedPhrases],
    reasons: [...reasons],
    score: Number(score.toFixed(1)),
    threshold
  };
}
