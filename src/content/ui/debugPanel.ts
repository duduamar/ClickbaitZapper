import type { ClickbaitAssessment, FeedCandidate, RevealResult } from "../../shared/types";
import { getErrorMessage } from "../../shared/utils/errors";
import type { FeedCandidateInspection } from "../postExtractor";
import { requestRevealResult } from "../revealRequest";

const DEBUG_SELECTOR = ".cbz-debug";
const STYLE_ID = "cbz-debug-style";

type DebugRequestState = "error" | "idle" | "loading" | "success";

export function upsertDebugPanel(
  post: Element,
  inspection: FeedCandidateInspection,
  assessment: ClickbaitAssessment | null
): void {
  ensureDebugStyles();

  const existing = post.querySelector<HTMLElement>(DEBUG_SELECTOR);
  const root = existing ?? createDebugPanel();
  const toggleButton = root.querySelector<HTMLButtonElement>(".cbz-debug__toggle")!;
  const panel = root.querySelector<HTMLElement>(".cbz-debug__panel")!;
  const status = root.querySelector<HTMLParagraphElement>(".cbz-debug__status")!;
  const summary = root.querySelector<HTMLParagraphElement>(".cbz-debug__summary")!;
  const headline = root.querySelector<HTMLParagraphElement>(".cbz-debug__headline")!;
  const url = root.querySelector<HTMLParagraphElement>(".cbz-debug__url")!;
  const details = root.querySelector<HTMLUListElement>(".cbz-debug__details")!;
  const actionButton = root.querySelector<HTMLButtonElement>(".cbz-debug__action")!;
  const result = root.querySelector<HTMLParagraphElement>(".cbz-debug__result")!;

  if (!existing) {
    post.append(root);
  }

  if (!root.dataset.open) {
    root.dataset.open = "false";
  }

  const fingerprint = createFingerprint(inspection, assessment);
  if (root.dataset.fingerprint !== fingerprint && root.dataset.requestState !== "loading") {
    root.dataset.requestState = "idle";
    result.dataset.state = "idle";
    result.textContent = "";
  }

  root.dataset.fingerprint = fingerprint;

  toggleButton.onclick = (event) => {
    event.preventDefault();
    event.stopPropagation();
    root.dataset.open = root.dataset.open === "true" ? "false" : "true";
    syncOpenState(root, toggleButton, panel);
  };

  status.textContent = buildStatusText(inspection, assessment);
  summary.textContent = inspection.summary;
  headline.textContent = inspection.candidate
    ? `Headline: ${inspection.candidate.headline}`
    : "Headline: no candidate headline was selected.";
  url.textContent = inspection.candidate
    ? `URL: ${inspection.candidate.normalizedUrl}`
    : "URL: unavailable because no supported article candidate was selected.";

  renderDetailLines(details, buildDetailLines(inspection, assessment));
  configureActionButton(root, actionButton, result, inspection.candidate, assessment);
  syncOpenState(root, toggleButton, panel);
}

export function removeDebugPanel(post: Element): void {
  post.querySelector(DEBUG_SELECTOR)?.remove();
}

function ensureDebugStyles(): void {
  if (document.getElementById(STYLE_ID)) {
    return;
  }

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    .cbz-debug {
      margin-top: 8px;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    .cbz-debug__toggle,
    .cbz-debug__action {
      border: 0;
      border-radius: 999px;
      cursor: pointer;
      font: inherit;
      font-size: 0.78rem;
      font-weight: 700;
      line-height: 1.2;
    }
    .cbz-debug__toggle {
      padding: 6px 10px;
      background: rgba(17, 24, 39, 0.09);
      color: #1f2937;
    }
    .cbz-debug__panel {
      width: min(100%, 720px);
      border-radius: 14px;
      border: 1px solid rgba(148, 97, 16, 0.22);
      background: linear-gradient(180deg, rgba(255, 252, 240, 0.98), rgba(255, 246, 220, 0.96));
      color: #3f2a11;
      box-shadow: 0 8px 24px rgba(91, 63, 18, 0.08);
      padding: 12px 14px;
    }
    .cbz-debug__status {
      font-weight: 700;
      margin: 0 0 6px;
    }
    .cbz-debug__summary,
    .cbz-debug__headline,
    .cbz-debug__url,
    .cbz-debug__result {
      margin: 0 0 8px;
      line-height: 1.45;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .cbz-debug__headline,
    .cbz-debug__url {
      font-size: 0.82rem;
      color: #6f4b18;
    }
    .cbz-debug__details {
      margin: 0 0 10px;
      padding-left: 18px;
      line-height: 1.45;
    }
    .cbz-debug__action {
      padding: 8px 12px;
      background: #946110;
      color: white;
    }
    .cbz-debug__action:disabled {
      opacity: 0.7;
      cursor: wait;
    }
    .cbz-debug__result[data-state="success"] {
      color: #0b6c52;
    }
    .cbz-debug__result[data-state="error"] {
      color: #a73e2d;
    }
  `;

  document.head.append(style);
}

function createDebugPanel(): HTMLElement {
  const root = document.createElement("div");
  root.className = "cbz-debug";
  root.dataset.open = "false";
  root.dataset.requestState = "idle";

  const toggleButton = document.createElement("button");
  toggleButton.className = "cbz-debug__toggle";
  toggleButton.type = "button";

  const panel = document.createElement("section");
  panel.className = "cbz-debug__panel";

  const status = document.createElement("p");
  status.className = "cbz-debug__status";

  const summary = document.createElement("p");
  summary.className = "cbz-debug__summary";

  const headline = document.createElement("p");
  headline.className = "cbz-debug__headline";

  const url = document.createElement("p");
  url.className = "cbz-debug__url";

  const details = document.createElement("ul");
  details.className = "cbz-debug__details";

  const actionButton = document.createElement("button");
  actionButton.className = "cbz-debug__action";
  actionButton.type = "button";

  const result = document.createElement("p");
  result.className = "cbz-debug__result";
  result.dataset.state = "idle";

  panel.append(status, summary, headline, url, details, actionButton, result);
  root.append(toggleButton, panel);
  return root;
}

function syncOpenState(
  root: HTMLElement,
  toggleButton: HTMLButtonElement,
  panel: HTMLElement
): void {
  const isOpen = root.dataset.open === "true";
  toggleButton.textContent = isOpen ? "Hide CBZ debug" : "CBZ debug";
  panel.hidden = !isOpen;
}

function buildStatusText(
  inspection: FeedCandidateInspection,
  assessment: ClickbaitAssessment | null
): string {
  if (!inspection.candidate) {
    return "Status: skipped before clickbait scoring.";
  }

  if (!assessment) {
    return "Status: candidate extracted, but no clickbait assessment was available.";
  }

  if (assessment.isLikelyClickbait) {
    return `Status: clickbait score ${assessment.score.toFixed(1)} meets threshold ${assessment.threshold.toFixed(1)}.`;
  }

  return `Status: clickbait score ${assessment.score.toFixed(1)} is below threshold ${assessment.threshold.toFixed(1)}.`;
}

function buildDetailLines(
  inspection: FeedCandidateInspection,
  assessment: ClickbaitAssessment | null
): string[] {
  const lines = [...inspection.details];

  if (!inspection.candidate) {
    lines.push("Force reveal is unavailable until the scanner finds a supported article URL and headline.");
    return lines;
  }

  if (!assessment) {
    return lines;
  }

  lines.push(`Clickbait score: ${assessment.score.toFixed(1)} / ${assessment.threshold.toFixed(1)}.`);

  if (assessment.reasons.length > 0) {
    lines.push(`Detector reasons: ${assessment.reasons.join("; ")}.`);
  } else {
    lines.push("Detector reasons: no clickbait phrase rules fired for this headline.");
  }

  if (assessment.matchedPhrases.length > 0) {
    lines.push(`Matched phrases: ${assessment.matchedPhrases.join(", ")}.`);
  }

  return lines;
}

function renderDetailLines(list: HTMLUListElement, lines: string[]): void {
  list.replaceChildren(
    ...lines.map((line) => {
      const item = document.createElement("li");
      item.textContent = line;
      return item;
    })
  );
}

function configureActionButton(
  root: HTMLElement,
  button: HTMLButtonElement,
  result: HTMLParagraphElement,
  candidate: FeedCandidate | null,
  assessment: ClickbaitAssessment | null
): void {
  const requestState = (root.dataset.requestState as DebugRequestState | undefined) ?? "idle";

  if (!candidate) {
    button.hidden = true;
    button.disabled = false;
    button.onclick = null;
    button.textContent = "Force reveal";
    return;
  }

  button.hidden = false;
  button.textContent = assessment?.isLikelyClickbait
    ? "Run reveal request"
    : "Force reveal anyway";
  button.disabled = requestState === "loading";

  if (requestState === "loading") {
    button.textContent = "Working...";
  }

  button.onclick = (event) => {
    event.preventDefault();
    event.stopPropagation();
    void runDebugReveal(root, button, result, candidate, assessment);
  };
}

async function runDebugReveal(
  root: HTMLElement,
  button: HTMLButtonElement,
  result: HTMLParagraphElement,
  candidate: FeedCandidate,
  assessment: ClickbaitAssessment | null
): Promise<void> {
  try {
    root.dataset.requestState = "loading";
    button.disabled = true;
    button.textContent = "Working...";
    result.dataset.state = "idle";
    result.textContent = "";

    const reveal = await requestRevealResult(candidate);
    renderRevealSuccess(root, button, result, reveal, assessment);
  } catch (error) {
    renderRevealFailure(root, button, result, getErrorMessage(error), assessment);
  }
}

function renderRevealSuccess(
  root: HTMLElement,
  button: HTMLButtonElement,
  result: HTMLParagraphElement,
  reveal: RevealResult,
  assessment: ClickbaitAssessment | null
): void {
  root.dataset.requestState = "success";
  button.disabled = false;
  button.textContent = assessment?.isLikelyClickbait
    ? "Run reveal request"
    : "Force reveal anyway";
  result.dataset.state = "success";
  result.textContent = `${
    reveal.cached ? "Loaded from local cache." : `Generated with ${reveal.providerId}.`
  }\n${reveal.summary}`;
}

function renderRevealFailure(
  root: HTMLElement,
  button: HTMLButtonElement,
  result: HTMLParagraphElement,
  errorMessage: string,
  assessment: ClickbaitAssessment | null
): void {
  root.dataset.requestState = "error";
  button.disabled = false;
  button.textContent = assessment?.isLikelyClickbait
    ? "Run reveal request"
    : "Force reveal anyway";
  result.dataset.state = "error";
  result.textContent = `Reveal failed: ${errorMessage}`;
}

function createFingerprint(
  inspection: FeedCandidateInspection,
  assessment: ClickbaitAssessment | null
): string {
  return [
    inspection.candidate?.normalizedUrl ?? "none",
    inspection.summary,
    inspection.details.join("|"),
    assessment?.score.toFixed(1) ?? "na",
    assessment?.threshold.toFixed(1) ?? "na",
    assessment?.isLikelyClickbait ? "1" : "0",
    assessment?.reasons.join("|") ?? ""
  ].join("::");
}
