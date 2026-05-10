import type { RuntimeResult } from "../shared/messages";
import type { ArticleContent, ParsedArticlePayload } from "../shared/types";

const OFFSCREEN_DOCUMENT_PATH = "offscreen.html";

let creatingDocument: Promise<void> | null = null;

export async function parseArticleWithOffscreen(
  payload: ParsedArticlePayload
): Promise<ArticleContent> {
  await ensureOffscreenDocument();
  const response = (await chrome.runtime.sendMessage({
    payload,
    type: "article:parse"
  })) as RuntimeResult<ArticleContent>;

  if (!response?.ok) {
    throw new Error(response?.error || "Could not parse the article content.");
  }

  return response.data;
}

async function ensureOffscreenDocument(): Promise<void> {
  const runtimeWithContexts = chrome.runtime as typeof chrome.runtime & {
    getContexts?: (
      filter: unknown
    ) => Promise<chrome.runtime.ExtensionContext[]>;
  };
  const offscreenUrl = chrome.runtime.getURL(OFFSCREEN_DOCUMENT_PATH);
  const contexts = runtimeWithContexts.getContexts
    ? await runtimeWithContexts.getContexts({
        contextTypes: ["OFFSCREEN_DOCUMENT"],
        documentUrls: [offscreenUrl]
      })
    : [];

  if (contexts.length > 0) {
    return;
  }

  if (!creatingDocument) {
    creatingDocument = chrome.offscreen
      .createDocument({
        justification:
          "Parse article HTML with DOMParser and Mozilla Readability in a hidden document.",
        reasons: ["DOM_PARSER" as chrome.offscreen.Reason],
        url: OFFSCREEN_DOCUMENT_PATH
      })
      .finally(() => {
        creatingDocument = null;
      });
  }

  await creatingDocument;
}
