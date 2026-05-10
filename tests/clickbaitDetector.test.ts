import {
  DEFAULT_CLICKBAIT_THRESHOLD,
  scoreHeadlineForClickbait
} from "../src/shared/clickbait/detector";

describe("scoreHeadlineForClickbait", () => {
  it("flags classic curiosity-gap language", () => {
    const result = scoreHeadlineForClickbait(
      "You won't believe what happened next after they opened this box"
    );

    expect(result.isLikelyClickbait).toBe(true);
    expect(result.score).toBeGreaterThanOrEqual(DEFAULT_CLICKBAIT_THRESHOLD);
    expect(result.reasons.length).toBeGreaterThan(0);
  });

  it("leaves straightforward headlines alone", () => {
    const result = scoreHeadlineForClickbait(
      "City council approves downtown housing plan after final vote"
    );

    expect(result.isLikelyClickbait).toBe(false);
    expect(result.score).toBeLessThan(DEFAULT_CLICKBAIT_THRESHOLD);
  });
});
