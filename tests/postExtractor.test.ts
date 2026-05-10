import { JSDOM } from "jsdom";
import { inspectFeedCandidate } from "../src/content/postExtractor";

describe("inspectFeedCandidate", () => {
  it("returns a candidate when a supported article link has a usable headline", () => {
    const dom = new JSDOM(
      `
        <!doctype html>
        <article role="article">
          <a href="https://example.com/story">
            Scientists reveal why this strange ocean glow keeps returning every summer
          </a>
        </article>
      `,
      {
        url: "https://www.facebook.com/"
      }
    );

    const post = dom.window.document.querySelector('[role="article"]')!;
    const result = inspectFeedCandidate(post, 0);

    expect(result.candidate?.normalizedUrl).toBe("https://example.com/story");
    expect(result.summary).toContain("usable article link");
    expect(result.details[0]).toContain("Scanned 1 anchor");
    expect(result.linkInspections[0]?.status).toBe("selected");
  });

  it("explains when a supported article link is rejected for a short headline", () => {
    const dom = new JSDOM(
      `
        <!doctype html>
        <article role="article">
          <a href="https://example.com/story">Big twist ahead</a>
        </article>
      `,
      {
        url: "https://www.facebook.com/"
      }
    );

    const post = dom.window.document.querySelector('[role="article"]')!;
    const result = inspectFeedCandidate(post, 0);

    expect(result.candidate).toBeNull();
    expect(result.summary).toContain("usable headline");
    expect(result.details.some((detail) => detail.includes("minimum is 24"))).toBe(true);
    expect(result.linkInspections[0]?.status).toBe("headline-too-short");
  });
});
