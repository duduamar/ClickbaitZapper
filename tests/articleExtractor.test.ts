import { JSDOM } from "jsdom";
import { extractArticleFromDocument } from "../src/offscreen/articleExtractor";

describe("extractArticleFromDocument", () => {
  it("extracts readable article content", () => {
    const dom = new JSDOM(`
      <!doctype html>
      <html>
        <head>
          <title>Mayor reveals transit plan</title>
          <meta name="description" content="The city is funding three new bus lanes." />
        </head>
        <body>
          <article>
            <h1>Mayor reveals transit plan</h1>
            <p>The city will fund three new bus lanes and expand weekend service.</p>
            <p>Officials say construction begins in September.</p>
          </article>
        </body>
      </html>
    `);

    const article = extractArticleFromDocument(
      dom.window.document,
      "https://example.com/transit",
      "https://example.com/transit"
    );

    expect(article.title).toContain("Mayor reveals transit plan");
    expect(article.textContent).toContain("three new bus lanes");
    expect(article.paywalled).toBe(false);
  });

  it("marks obvious paywall pages", () => {
    const dom = new JSDOM(`
      <!doctype html>
      <html>
        <body>
          <main>
            <p>Subscribe to continue reading this article.</p>
          </main>
        </body>
      </html>
    `);

    const article = extractArticleFromDocument(
      dom.window.document,
      "https://example.com/paywall",
      "https://example.com/paywall"
    );

    expect(article.paywalled).toBe(true);
  });
});
