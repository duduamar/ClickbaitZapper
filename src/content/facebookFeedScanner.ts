import { DEFAULT_CLICKBAIT_THRESHOLD, scoreHeadlineForClickbait } from "../shared/clickbait/detector";
import type { ExtensionBroadcastMessage, RuntimeResult } from "../shared/messages";
import type { PublicSettings } from "../shared/types";
import { getErrorMessage } from "../shared/utils/errors";
import { inspectFeedCandidate } from "./postExtractor";
import { removeDebugPanel, upsertDebugPanel } from "./ui/debugPanel";
import { removeClickbaitCard, upsertClickbaitCard } from "./ui/postCard";

const FEED_POST_SELECTOR = '[role="article"]';

let detectionThreshold = DEFAULT_CLICKBAIT_THRESHOLD;
let debugModeEnabled = false;
let scanTimer: number | null = null;

export async function startFeedScanner(): Promise<void> {
  await loadPublicSettings();
  installSettingsListener();
  scanFeed();
  observeFeed();
}

async function loadPublicSettings(): Promise<void> {
  try {
    const response = (await chrome.runtime.sendMessage({
      type: "settings:getPublic"
    })) as RuntimeResult<PublicSettings>;

    if (response?.ok) {
      debugModeEnabled = response.data.debugModeEnabled;
      detectionThreshold = response.data.detectionThreshold;
    }
  } catch {
    debugModeEnabled = false;
    detectionThreshold = DEFAULT_CLICKBAIT_THRESHOLD;
  }
}

function installSettingsListener() {
  chrome.runtime.onMessage.addListener((message: unknown) => {
    const broadcast = message as ExtensionBroadcastMessage;

    if (broadcast?.type !== "settings:publicChanged") {
      return false;
    }

    debugModeEnabled = broadcast.payload.debugModeEnabled;
    detectionThreshold = broadcast.payload.detectionThreshold;
    scheduleScan();
    return false;
  });
}

function observeFeed() {
  const observer = new MutationObserver(() => {
    scheduleScan();
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
}

function scheduleScan() {
  if (scanTimer !== null) {
    window.clearTimeout(scanTimer);
  }

  scanTimer = window.setTimeout(() => {
    scanFeed();
  }, 250);
}

function scanFeed() {
  const posts = document.querySelectorAll<HTMLElement>(FEED_POST_SELECTOR);

  posts.forEach((post, index) => {
    try {
      processPost(post, index);
    } catch (error) {
      console.warn("Clickbait Zapper could not inspect a post:", getErrorMessage(error));
    }
  });
}

function processPost(post: HTMLElement, index: number) {
  const inspection = inspectFeedCandidate(post, index);
  const candidate = inspection.candidate;
  const assessment = candidate
    ? scoreHeadlineForClickbait(candidate.headline, detectionThreshold)
    : null;
  const signature = [
    candidate?.normalizedUrl ?? "none",
    detectionThreshold.toFixed(1),
    assessment?.score.toFixed(1) ?? "na",
    assessment?.isLikelyClickbait ? "1" : "0"
  ].join(":");

  if (post.dataset.cbzSignature !== signature) {
    if (!candidate || !assessment?.isLikelyClickbait) {
      removeClickbaitCard(post);
    } else {
      upsertClickbaitCard(post, candidate, assessment);
    }

    post.dataset.cbzSignature = signature;
  }

  if (debugModeEnabled) {
    upsertDebugPanel(post, inspection, assessment);
    return;
  }

  removeDebugPanel(post);
}
