import type { ClickbaitAssessment, FeedCandidate, RevealResult } from "../../shared/types";
import { getErrorMessage } from "../../shared/utils/errors";

const CARD_SELECTOR = ".cbz-card";
const STYLE_ID = "cbz-inline-style";

type CardState = "idle" | "loading" | "success" | "error";

export function ensureInlineStyles(): void {
  if (document.getElementById(STYLE_ID)) {
    return;
  }

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    .cbz-card {
      margin-top: 12px;
      padding: 14px 16px;
      border-radius: 16px;
      border: 1px solid rgba(14, 138, 104, 0.18);
      background: linear-gradient(180deg, rgba(249, 255, 253, 0.98), rgba(240, 250, 246, 0.96));
      color: #13221b;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      box-shadow: 0 8px 24px rgba(16, 54, 42, 0.08);
    }
    .cbz-card__row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
    }
    .cbz-card__title {
      font-size: 0.96rem;
      font-weight: 700;
      margin: 0 0 4px;
    }
    .cbz-card__subtitle {
      margin: 0;
      color: #3e6255;
      font-size: 0.88rem;
      line-height: 1.45;
    }
    .cbz-card__score {
      white-space: nowrap;
      border-radius: 999px;
      background: rgba(14, 138, 104, 0.12);
      color: #0b6c52;
      font-size: 0.78rem;
      font-weight: 700;
      padding: 6px 9px;
    }
    .cbz-card__button {
      margin-top: 12px;
      border: 0;
      border-radius: 999px;
      background: #0e8a68;
      color: white;
      cursor: pointer;
      font: inherit;
      font-weight: 700;
      padding: 9px 14px;
    }
    .cbz-card__button:disabled {
      opacity: 0.75;
      cursor: wait;
    }
    .cbz-card__message {
      display: none;
      margin: 12px 0 0;
      color: #28483d;
      line-height: 1.5;
      white-space: pre-wrap;
    }
    .cbz-card[data-state="success"] .cbz-card__message,
    .cbz-card[data-state="error"] .cbz-card__message {
      display: block;
    }
    .cbz-card[data-state="loading"] .cbz-card__subtitle {
      color: #0b6c52;
    }
    .cbz-card[data-state="error"] {
      border-color: rgba(167, 62, 45, 0.18);
      background: linear-gradient(180deg, rgba(255, 250, 249, 0.98), rgba(255, 243, 240, 0.96));
    }
    .cbz-card[data-state="error"] .cbz-card__score {
      background: rgba(167, 62, 45, 0.1);
      color: #a73e2d;
    }
  `;

  document.head.append(style);
}

export function upsertClickbaitCard(
  post: Element,
  candidate: FeedCandidate,
  assessment: ClickbaitAssessment
): void {
  ensureInlineStyles();
  const existingCard = post.querySelector<HTMLElement>(CARD_SELECTOR);

  if (existingCard?.dataset.url === candidate.normalizedUrl) {
    if (existingCard.dataset.state === "success" || existingCard.dataset.state === "error") {
      return;
    }

    updateCardCopy(existingCard, assessment, "idle");
    return;
  }

  existingCard?.remove();

  const card = document.createElement("section");
  card.className = "cbz-card";
  card.dataset.state = "idle";
  card.dataset.url = candidate.normalizedUrl;

  const row = document.createElement("div");
  row.className = "cbz-card__row";

  const textWrap = document.createElement("div");

  const title = document.createElement("p");
  title.className = "cbz-card__title";
  title.textContent = "This may be clickbait";

  const subtitle = document.createElement("p");
  subtitle.className = "cbz-card__subtitle";
  subtitle.textContent = "Reveal the missing detail without opening the article.";

  const score = document.createElement("span");
  score.className = "cbz-card__score";
  score.textContent = `Score ${assessment.score.toFixed(1)}`;

  const button = document.createElement("button");
  button.className = "cbz-card__button";
  button.textContent = "Reveal hidden detail";
  button.type = "button";

  const message = document.createElement("p");
  message.className = "cbz-card__message";

  textWrap.append(title, subtitle);
  row.append(textWrap, score);
  card.append(row, button, message);
  post.append(card);

  button.addEventListener("click", () => {
    void handleReveal(card, button, message, candidate, assessment);
  });
}

export function removeClickbaitCard(post: Element): void {
  post.querySelector(CARD_SELECTOR)?.remove();
}

function updateCardCopy(
  card: HTMLElement,
  assessment: ClickbaitAssessment,
  state: CardState
) {
  card.dataset.state = state;
  const title = card.querySelector<HTMLElement>(".cbz-card__title");
  const subtitle = card.querySelector<HTMLElement>(".cbz-card__subtitle");
  const score = card.querySelector<HTMLElement>(".cbz-card__score");

  if (!title || !subtitle || !score) {
    return;
  }

  score.textContent = `Score ${assessment.score.toFixed(1)}`;

  if (state === "idle") {
    title.textContent = "This may be clickbait";
    subtitle.textContent = "Reveal the missing detail without opening the article.";
  } else if (state === "loading") {
    title.textContent = "Reading article...";
    subtitle.textContent = "Fetching the page, extracting readable text, and asking your AI provider.";
  }
}

async function handleReveal(
  card: HTMLElement,
  button: HTMLButtonElement,
  message: HTMLParagraphElement,
  candidate: FeedCandidate,
  assessment: ClickbaitAssessment
) {
  try {
    updateCardCopy(card, assessment, "loading");
    card.dataset.state = "loading";
    button.disabled = true;
    button.textContent = "Working...";
    message.textContent = "";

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

    renderSuccess(card, button, message, response.data as RevealResult);
  } catch (error) {
    renderFailure(card, button, message, getErrorMessage(error));
  }
}

function renderSuccess(
  card: HTMLElement,
  button: HTMLButtonElement,
  message: HTMLParagraphElement,
  result: RevealResult
) {
  card.dataset.state = "success";
  card.querySelector<HTMLElement>(".cbz-card__title")!.textContent = "Hidden detail";
  card.querySelector<HTMLElement>(".cbz-card__subtitle")!.textContent =
    result.cached ? "Loaded from local cache." : `Generated with ${result.providerId}.`;
  message.textContent = result.summary;
  button.textContent = "Reveal hidden detail";
  button.disabled = false;
}

function renderFailure(
  card: HTMLElement,
  button: HTMLButtonElement,
  message: HTMLParagraphElement,
  errorMessage: string
) {
  card.dataset.state = "error";
  card.querySelector<HTMLElement>(".cbz-card__title")!.textContent =
    "Could not analyze article";
  card.querySelector<HTMLElement>(".cbz-card__subtitle")!.textContent =
    "The extension could not extract a reliable answer this time.";
  message.textContent = `Could not analyze article - ${errorMessage}`;
  button.textContent = "Try again";
  button.disabled = false;
}
