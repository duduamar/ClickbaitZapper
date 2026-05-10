const FACEBOOK_REDIRECT_HOSTS = new Set([
  "l.facebook.com",
  "lm.facebook.com",
  "l.messenger.com"
]);

const BLOCKED_HOST_SUFFIXES = [
  "facebook.com",
  "fb.com",
  "messenger.com",
  "instagram.com",
  "threads.net"
];

const TRACKING_QUERY_KEYS = new Set([
  "fbclid",
  "gclid",
  "igshid",
  "mc_cid",
  "mc_eid",
  "ref",
  "ref_src",
  "spm"
]);

const NON_ARTICLE_EXTENSIONS = /\.(?:jpg|jpeg|png|gif|webp|svg|mp4|mov|avi|m3u8|mp3|zip)$/i;

export function unwrapFacebookRedirect(rawUrl: string): string {
  try {
    const parsedUrl = new URL(rawUrl);

    if (
      FACEBOOK_REDIRECT_HOSTS.has(parsedUrl.hostname) &&
      parsedUrl.pathname.endsWith("/l.php")
    ) {
      const target = parsedUrl.searchParams.get("u");

      if (target) {
        return decodeURIComponent(target);
      }
    }

    return rawUrl;
  } catch {
    return rawUrl;
  }
}

export function normalizeUrl(rawUrl: string): string {
  const candidate = unwrapFacebookRedirect(rawUrl);
  const parsedUrl = new URL(candidate);

  parsedUrl.hash = "";
  parsedUrl.username = "";
  parsedUrl.password = "";
  parsedUrl.pathname = parsedUrl.pathname.replace(/\/+$/, "") || "/";

  const orderedParams = [...parsedUrl.searchParams.entries()]
    .filter(([key]) => {
      const loweredKey = key.toLowerCase();
      return !TRACKING_QUERY_KEYS.has(loweredKey) && !loweredKey.startsWith("utm_");
    })
    .sort(([left], [right]) => left.localeCompare(right));

  parsedUrl.search = "";

  for (const [key, value] of orderedParams) {
    parsedUrl.searchParams.append(key, value);
  }

  if (
    (parsedUrl.protocol === "https:" && parsedUrl.port === "443") ||
    (parsedUrl.protocol === "http:" && parsedUrl.port === "80")
  ) {
    parsedUrl.port = "";
  }

  return parsedUrl.toString();
}

export function isSupportedArticleUrl(rawUrl: string): boolean {
  try {
    const parsedUrl = new URL(normalizeUrl(rawUrl));

    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      return false;
    }

    if (NON_ARTICLE_EXTENSIONS.test(parsedUrl.pathname)) {
      return false;
    }

    return !BLOCKED_HOST_SUFFIXES.some(
      (suffix) =>
        parsedUrl.hostname === suffix || parsedUrl.hostname.endsWith(`.${suffix}`)
    );
  } catch {
    return false;
  }
}

export function getHostname(rawUrl: string): string {
  try {
    return new URL(normalizeUrl(rawUrl)).hostname;
  } catch {
    return "";
  }
}
