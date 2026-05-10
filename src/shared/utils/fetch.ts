import { sleep } from "./retry";

const DEFAULT_RETRY_STATUSES = new Set([408, 425, 429, 500, 502, 503, 504]);

export class RequestError extends Error {
  readonly code?: string;
  readonly retryAfterMs?: number;
  readonly status?: number;

  constructor(
    message: string,
    options: {
      code?: string;
      retryAfterMs?: number;
      status?: number;
    } = {}
  ) {
    super(message);
    this.name = "RequestError";
    this.code = options.code;
    this.retryAfterMs = options.retryAfterMs;
    this.status = options.status;
  }
}

export interface FetchOptions {
  retries?: number;
  retryStatuses?: Set<number>;
  timeoutMs?: number;
}

export async function fetchText(
  input: RequestInfo | URL,
  init: RequestInit = {},
  options: FetchOptions = {}
): Promise<{ response: Response; text: string }> {
  const response = await fetchWithHandling(input, init, options);
  const text = await response.text();
  return { response, text };
}

export async function fetchJson<T>(
  input: RequestInfo | URL,
  init: RequestInit = {},
  options: FetchOptions = {}
): Promise<T> {
  const { response, text } = await fetchText(input, init, options);

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new RequestError("Provider returned invalid JSON.", {
      status: response.status
    });
  }
}

async function fetchWithHandling(
  input: RequestInfo | URL,
  init: RequestInit,
  options: FetchOptions
): Promise<Response> {
  const retries = options.retries ?? 1;
  const timeoutMs = options.timeoutMs ?? 25_000;
  const retryStatuses = options.retryStatuses ?? DEFAULT_RETRY_STATUSES;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch(input, {
          ...init,
          signal: controller.signal
        });

        if (!response.ok) {
          const body = await response.text();
          const retryAfterMs = parseRetryAfter(response.headers.get("retry-after"));
          const error = new RequestError(
            extractErrorMessage(body, response.statusText),
            {
              retryAfterMs,
              status: response.status
            }
          );

          if (attempt < retries && retryStatuses.has(response.status)) {
            await sleep(retryAfterMs ?? getBackoffDelay(attempt));
            continue;
          }

          throw error;
        }

        return response;
      } finally {
        clearTimeout(timeoutId);
      }
    } catch (error) {
      if (error instanceof RequestError) {
        throw error;
      }

      const isAbortError =
        error instanceof DOMException && error.name === "AbortError";
      const requestError = new RequestError(
        isAbortError ? "Request timed out." : "Network request failed.",
        {
          code: isAbortError ? "timeout" : "network"
        }
      );

      if (attempt < retries) {
        await sleep(getBackoffDelay(attempt));
        continue;
      }

      throw requestError;
    }
  }

  throw new RequestError("Request failed.");
}

function parseRetryAfter(headerValue: string | null): number | undefined {
  if (!headerValue) {
    return undefined;
  }

  const seconds = Number(headerValue);

  if (Number.isFinite(seconds)) {
    return seconds * 1_000;
  }

  const dateValue = Date.parse(headerValue);

  if (Number.isNaN(dateValue)) {
    return undefined;
  }

  return Math.max(0, dateValue - Date.now());
}

function getBackoffDelay(attempt: number): number {
  return Math.min(4_000, 500 * 2 ** attempt);
}

function extractErrorMessage(body: string, statusText: string): string {
  try {
    const parsed = JSON.parse(body) as {
      error?: { message?: string };
      message?: string;
    };

    return parsed.error?.message ?? parsed.message ?? statusText;
  } catch {
    return body.trim() || statusText || "Request failed.";
  }
}
