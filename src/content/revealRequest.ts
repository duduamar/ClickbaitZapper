import type { FeedCandidate, RevealResult } from "../shared/types";

export async function requestRevealResult(
  candidate: FeedCandidate
): Promise<RevealResult> {
  const response = await chrome.runtime.sendMessage({
    payload: {
      headline: candidate.headline,
      url: candidate.url
    },
    type: "analysis:reveal"
  });

  if (!response?.ok) {
    throw new Error(response?.error || "Unknown analysis failure.");
  }

  return response.data as RevealResult;
}
