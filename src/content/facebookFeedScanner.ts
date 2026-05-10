import { DEFAULT_CLICKBAIT_THRESHOLD, scoreHeadlineForClickbait } from "../shared/clickbait/detector";
import type { ExtensionBroadcastMessage, RuntimeResult } from "../shared/messages";
import type { PublicSettings } from "../shared/types";
import { getErrorMessage } from "../shared/utils/errors";
import { extractFeedCandidate } from "./postExtractor";
import { removeClickbaitCard, upsertClickbaitCard } from "./ui/postCard";

const FEED_POST_SELECTOR = '[role="article"]';

let detectionThreshold = DEFAULT_CLICKBAIT_THRESHOLD;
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
      detectionThreshold = response.data.detectionThreshold;
    }
  } catch {
    detectionThreshold = DEFAULT_CLICKBAIT_THRESHOLD;
  }
}

function installSettingsListener() {
  chrome.runtime.onMessage.addListener((message: unknown) => {
    const broadcast = message as ExtensionBroadcastMessage;

    if (broadcast?.type !== "settings:publicChanged") {
      return false;
    }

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
  const candidate = extractFeedCandidate(post, index);

  if (!candidate) {
    removeClickbaitCard(post);
    return;
  }

  const signature = `${candidate.normalizedUrl}:${detectionThreshold}`;

  if (post.dataset.cbzSignature === signature) {
    return;
  }

  const assessment = scoreHeadlineForClickbait(
    candidate.headline,
    detectionThreshold
  );

  if (!assessment.isLikelyClickbait) {
    post.dataset.cbzSignature = signature;
    removeClickbaitCard(post);
    return;
  }

  post.dataset.cbzSignature = signature;
  upsertClickbaitCard(post, candidate, assessment);
}
