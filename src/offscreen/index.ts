import type { RuntimeResult } from "../shared/messages";
import type { ArticleContent, ParsedArticlePayload } from "../shared/types";
import { getErrorMessage } from "../shared/utils/errors";
import { extractArticleFromHtml } from "./articleExtractor";

chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
  if (!isParseRequest(message)) {
    return false;
  }

  try {
    const article = extractArticleFromHtml(
      message.payload.html,
      message.payload.url,
      message.payload.finalUrl
    );
    const response: RuntimeResult<ArticleContent> = {
      data: article,
      ok: true
    };
    sendResponse(response);
  } catch (error) {
    const response: RuntimeResult<ArticleContent> = {
      error: getErrorMessage(error),
      ok: false
    };
    sendResponse(response);
  }

  return true;
});

function isParseRequest(
  value: unknown
): value is { type: "article:parse"; payload: ParsedArticlePayload } {
  return Boolean(
    value &&
      typeof value === "object" &&
      "type" in value &&
      (value as { type?: string }).type === "article:parse"
  );
}
