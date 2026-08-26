export type Platform = "x" | "truthsocial";

export type CanonicalizeResult =
  | { recognized: true; platform: Platform; canonicalUrl: string; id: string }
  | { recognized: false };

export interface CanonicalizeDeps {
  /**
   * Resolves a URL to its final destination after following any HTTP
   * redirect chain (a header hop only, never fetching response content).
   * Defaults to a real fetch-based resolver for shortlinks, which cannot
   * be canonicalized any other way; x.com handle verification stays
   * opt-in and never falls back to this default (see `canonicalize`).
   * Inject a fake here in tests to avoid touching the network.
   */
  resolveRedirect?: (url: string) => Promise<string>;
}

const X_STATUS_PATTERN = /^\/([^/]+)\/status\/(\d+)$/;
const TRUTHSOCIAL_POST_PATTERN = /^\/(@[^/]+)\/(?:posts\/)?(\d+)$/;
const X_EMBED_FIXER_HOSTNAMES = new Set([
  "fxtwitter.com",
  "vxtwitter.com",
  "fixupx.com",
]);
const SHORTLINK_HOSTNAMES = new Set(["t.co", "trib.al"]);

async function defaultResolveRedirect(url: string): Promise<string> {
  const response = await fetch(url, { method: "HEAD", redirect: "follow" });
  return response.url;
}

function parseDirect(url: URL): CanonicalizeResult {
  if (url.hostname === "x.com" || X_EMBED_FIXER_HOSTNAMES.has(url.hostname)) {
    const match = X_STATUS_PATTERN.exec(url.pathname);
    if (match) {
      const [, handle, id] = match;
      return {
        recognized: true,
        platform: "x",
        canonicalUrl: `https://x.com/${handle}/status/${id}`,
        id,
      };
    }
  }

  if (url.hostname === "truthsocial.com") {
    const match = TRUTHSOCIAL_POST_PATTERN.exec(url.pathname);
    if (match) {
      const [, handle, id] = match;
      return {
        recognized: true,
        platform: "truthsocial",
        canonicalUrl: `https://truthsocial.com/${handle}/${id}`,
        id,
      };
    }
  }

  return { recognized: false };
}

async function resolveAndParse(
  rawUrl: string,
  resolveRedirect: (url: string) => Promise<string>
): Promise<CanonicalizeResult> {
  const resolvedUrl = await resolveRedirect(rawUrl);
  return parseDirect(new URL(resolvedUrl));
}

export async function canonicalize(
  rawUrl: string,
  deps: CanonicalizeDeps = {}
): Promise<CanonicalizeResult> {
  const url = new URL(rawUrl);

  // Shortlinks cannot be canonicalized without resolving them first, so
  // this is the one case with a real, network-backed default: a caller can
  // still inject a fake for testing, but production gets working
  // resolution out of the box.
  if (SHORTLINK_HOSTNAMES.has(url.hostname)) {
    return resolveAndParse(
      rawUrl,
      deps.resolveRedirect ?? defaultResolveRedirect
    );
  }

  // Unlike shortlinks, an x.com direct URL parses fine without resolving
  // anything — handle verification is an opt-in correction a caller asks
  // for by supplying resolveRedirect, not a default behavior, so an
  // ordinary submission never touches the network. Embed-fixer aliases are
  // a pure rewrite, not subject to this verification at all.
  if (url.hostname === "x.com" && deps.resolveRedirect) {
    return resolveAndParse(rawUrl, deps.resolveRedirect);
  }

  return parseDirect(url);
}
