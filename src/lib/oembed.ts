import type { Platform } from "./canonicalize";

export interface OEmbedSuccess {
  ok: true;
  embedHtml: string;
  authorName: string;
  authorUrl: string;
  extractedText: string;
}

export interface OEmbedLookupFailed {
  ok: false;
}

export type FetchEmbedResult = OEmbedSuccess | OEmbedLookupFailed;

export interface OEmbedHttpResponse {
  ok: boolean;
  json: () => Promise<unknown>;
}

export interface OEmbedDeps {
  /**
   * Injectable in tests to avoid a live network call. Defaults to the real
   * global fetch, matching the oEmbed endpoint's own contract: keyless,
   * unauthenticated, a plain GET returning JSON on success.
   */
  fetch?: (requestUrl: string) => Promise<OEmbedHttpResponse>;
}

export interface OEmbedClient {
  fetchEmbed(canonicalUrl: string, deps?: OEmbedDeps): Promise<FetchEmbedResult>;
}

const X_OEMBED_ENDPOINT = "https://publish.x.com/oembed";
const TRUTHSOCIAL_OEMBED_ENDPOINT = "https://truthsocial.com/api/oembed";

// The tweet's own text is the first <p> inside the blockquote X's oEmbed
// html returns; a profile/timeline URL (which oEmbed serves without error)
// produces a differently-shaped html with no blockquote/p at all, so a
// failed match here doubles as the malformed-payload check for that case.
const X_TWEET_TEXT_PATTERN = /<blockquote[^>]*>\s*<p[^>]*>([\s\S]*?)<\/p>/i;

// Truth Social's html has no post text to structurally validate against (see
// fetchTruthSocialEmbed), so this checks instead that it's actually a rich
// embed at all, mirroring the role the blockquote/p match plays for X.
const TRUTHSOCIAL_EMBED_IFRAME_PATTERN = /<iframe[^>]*>/i;

const NAMED_HTML_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  hellip: "…",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  mdash: "—",
  ndash: "–",
  nbsp: " ",
};

function decodeHtmlEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (entity, code: string) => {
    if (code[0] === "#") {
      const codePoint =
        code[1] === "x" || code[1] === "X"
          ? parseInt(code.slice(2), 16)
          : parseInt(code.slice(1), 10);
      return Number.isNaN(codePoint) ? entity : String.fromCodePoint(codePoint);
    }
    return NAMED_HTML_ENTITIES[code.toLowerCase()] ?? entity;
  });
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, "");
}

interface CommonOEmbedFields {
  authorName: string;
  authorUrl: string;
  html: string;
}

function extractCommonFields(payload: unknown): CommonOEmbedFields | null {
  if (typeof payload !== "object" || payload === null) return null;

  const { author_name, author_url, html } = payload as Record<string, unknown>;
  if (typeof author_name !== "string" || author_name === "") return null;
  if (typeof author_url !== "string" || author_url === "") return null;
  if (typeof html !== "string" || html === "") return null;

  return { authorName: author_name, authorUrl: author_url, html };
}

async function requestOEmbedPayload(
  endpoint: string,
  canonicalUrl: string,
  deps: OEmbedDeps
): Promise<unknown | null> {
  const fetchImpl = deps.fetch ?? fetch;
  const requestUrl = `${endpoint}?url=${encodeURIComponent(canonicalUrl)}`;

  let response: OEmbedHttpResponse;
  try {
    response = await fetchImpl(requestUrl);
  } catch {
    return null;
  }

  // A deleted/nonexistent post returns non-2xx with a body that isn't
  // reliably JSON (X serves a branded HTML error page; Truth Social serves
  // an error JSON object) — the status check alone is enough to fail.
  if (!response.ok) return null;

  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function fetchXEmbed(
  canonicalUrl: string,
  deps: OEmbedDeps = {}
): Promise<FetchEmbedResult> {
  const payload = await requestOEmbedPayload(X_OEMBED_ENDPOINT, canonicalUrl, deps);
  if (payload === null) return { ok: false };

  const common = extractCommonFields(payload);
  if (common === null) return { ok: false };

  const match = X_TWEET_TEXT_PATTERN.exec(common.html);
  if (!match) return { ok: false };

  return {
    ok: true,
    embedHtml: common.html,
    authorName: common.authorName,
    authorUrl: common.authorUrl,
    extractedText: decodeHtmlEntities(stripTags(match[1])).trim(),
  };
}

async function fetchTruthSocialEmbed(
  canonicalUrl: string,
  deps: OEmbedDeps = {}
): Promise<FetchEmbedResult> {
  const payload = await requestOEmbedPayload(
    TRUTHSOCIAL_OEMBED_ENDPOINT,
    canonicalUrl,
    deps
  );
  if (payload === null) return { ok: false };

  const common = extractCommonFields(payload);
  if (common === null) return { ok: false };
  if (!TRUTHSOCIAL_EMBED_IFRAME_PATTERN.test(common.html)) return { ok: false };

  return {
    ok: true,
    embedHtml: common.html,
    authorName: common.authorName,
    authorUrl: common.authorUrl,
    // Truth Social's oEmbed html is a client-rendered SPA iframe shell with
    // no post text anywhere in the payload (confirmed by this repo's own
    // research, see issues #3/#8) — unlike X, there's nothing to extract.
    extractedText: "",
  };
}

export const xOEmbedClient: OEmbedClient = { fetchEmbed: fetchXEmbed };
export const truthSocialOEmbedClient: OEmbedClient = {
  fetchEmbed: fetchTruthSocialEmbed,
};

const OEMBED_CLIENTS_BY_PLATFORM: Record<Platform, OEmbedClient> = {
  x: xOEmbedClient,
  truthsocial: truthSocialOEmbedClient,
};

export function getOEmbedClient(platform: Platform): OEmbedClient {
  return OEMBED_CLIENTS_BY_PLATFORM[platform];
}
