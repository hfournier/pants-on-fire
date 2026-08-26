import { describe, expect, it, vi } from "vitest";
import {
  getOEmbedClient,
  truthSocialOEmbedClient,
  xOEmbedClient,
  type OEmbedClient,
} from "./oembed";

function jsonResponse(body: unknown, ok = true) {
  return { ok, json: async () => body };
}

describe("xOEmbedClient", () => {
  const canonicalUrl = "https://x.com/jack/status/20";

  it("extracts embedHtml, authorName, authorUrl, and extractedText from a successful response", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        url: "https://x.com/jack/status/20",
        author_name: "jack",
        author_url: "https://x.com/jack",
        html:
          '<blockquote class="twitter-tweet"><p lang="en" dir="ltr">just setting up my twttr</p>&mdash; jack (@jack) <a href="https://twitter.com/jack/status/20">March 21, 2006</a></blockquote><script async src="https://platform.twitter.com/widgets.js" charset="utf-8"></script>',
        type: "rich",
      })
    );

    const result = await xOEmbedClient.fetchEmbed(canonicalUrl, {
      fetch: fetchMock,
    });

    expect(result).toEqual({
      ok: true,
      embedHtml:
        '<blockquote class="twitter-tweet"><p lang="en" dir="ltr">just setting up my twttr</p>&mdash; jack (@jack) <a href="https://twitter.com/jack/status/20">March 21, 2006</a></blockquote><script async src="https://platform.twitter.com/widgets.js" charset="utf-8"></script>',
      authorName: "jack",
      authorUrl: "https://x.com/jack",
      extractedText: "just setting up my twttr",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      `https://publish.x.com/oembed?url=${encodeURIComponent(canonicalUrl)}`
    );
  });

  it("strips nested tags and decodes entities from the extracted text", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        author_name: "jack",
        author_url: "https://x.com/jack",
        html:
          '<blockquote class="twitter-tweet"><p lang="en" dir="ltr">Q&amp;A with <a href="https://twitter.com/hashtag/ai">#ai</a> folks &mdash; great turnout&hellip; &ldquo;fun&rdquo;</p>&mdash; jack (@jack) <a href="https://twitter.com/jack/status/20">March 21, 2006</a></blockquote>',
      })
    );

    const result = await xOEmbedClient.fetchEmbed(canonicalUrl, {
      fetch: fetchMock,
    });

    expect(result).toEqual(
      expect.objectContaining({
        ok: true,
        extractedText: "Q&A with #ai folks — great turnout… “fun”",
      })
    );
  });

  it("returns an explicit failure when html has no extractable tweet text (e.g. a profile/timeline embed)", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        author_name: "X",
        author_url: "https://x.com/X",
        html:
          '<a class="twitter-timeline" href="https://x.com/X?ref_src=twsrc%5Etfw">Posts by X</a>',
      })
    );

    const result = await xOEmbedClient.fetchEmbed(canonicalUrl, {
      fetch: fetchMock,
    });

    expect(result).toEqual({ ok: false });
  });
});

describe("truthSocialOEmbedClient", () => {
  const canonicalUrl =
    "https://truthsocial.com/@realDonaldTrump/117151799569745572";

  it("extracts embedHtml, authorName, and authorUrl from a successful response, with an empty extractedText", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        type: "rich",
        version: "1.0",
        author_name: "Donald J. Trump",
        author_url: "https://truthsocial.com/@realDonaldTrump",
        provider_name: "truthsocial.com",
        provider_url: "https://truthsocial.com/",
        cache_age: 86400,
        html:
          '<iframe src="https://truthsocial.com/@realDonaldTrump/117151799569745572/embed" class="truthsocial-embed" style="max-width: 100%; border: 0" width="600" allowfullscreen="allowfullscreen"></iframe><script src="https://truthsocial.com/embed.js" async="async"></script>',
        width: 600,
        height: null,
      })
    );

    const result = await truthSocialOEmbedClient.fetchEmbed(canonicalUrl, {
      fetch: fetchMock,
    });

    expect(result).toEqual({
      ok: true,
      embedHtml:
        '<iframe src="https://truthsocial.com/@realDonaldTrump/117151799569745572/embed" class="truthsocial-embed" style="max-width: 100%; border: 0" width="600" allowfullscreen="allowfullscreen"></iframe><script src="https://truthsocial.com/embed.js" async="async"></script>',
      authorName: "Donald J. Trump",
      authorUrl: "https://truthsocial.com/@realDonaldTrump",
      extractedText: "",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      `https://truthsocial.com/api/oembed?url=${encodeURIComponent(canonicalUrl)}`
    );
  });

  it("returns an explicit failure when html isn't a rich embed (no iframe)", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        author_name: "Donald J. Trump",
        author_url: "https://truthsocial.com/@realDonaldTrump",
        html: "<p>not an embed</p>",
      })
    );

    const result = await truthSocialOEmbedClient.fetchEmbed(canonicalUrl, {
      fetch: fetchMock,
    });

    expect(result).toEqual({ ok: false });
  });
});

describe.each<{
  name: string;
  client: OEmbedClient;
  canonicalUrl: string;
}>([
  {
    name: "xOEmbedClient",
    client: xOEmbedClient,
    canonicalUrl: "https://x.com/jack/status/20",
  },
  {
    name: "truthSocialOEmbedClient",
    client: truthSocialOEmbedClient,
    canonicalUrl: "https://truthsocial.com/@realDonaldTrump/117151799569745572",
  },
])("$name shared failure modes", ({ client, canonicalUrl }) => {
  it("returns an explicit failure for a non-2xx response (deleted/private post)", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({}, false));

    const result = await client.fetchEmbed(canonicalUrl, { fetch: fetchMock });

    expect(result).toEqual({ ok: false });
  });

  it("returns an explicit failure for a malformed payload missing required fields", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ author_name: "x" }));

    const result = await client.fetchEmbed(canonicalUrl, { fetch: fetchMock });

    expect(result).toEqual({ ok: false });
  });

  it("returns an explicit failure when the payload isn't valid JSON", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => {
        throw new SyntaxError("Unexpected token < in JSON");
      },
    }));

    const result = await client.fetchEmbed(canonicalUrl, { fetch: fetchMock });

    expect(result).toEqual({ ok: false });
  });

  it("returns an explicit failure rather than throwing when the fetch itself rejects", async () => {
    const fetchMock = vi.fn(async () => {
      throw new Error("network error");
    });

    const result = await client.fetchEmbed(canonicalUrl, { fetch: fetchMock });

    expect(result).toEqual({ ok: false });
  });
});

describe("getOEmbedClient", () => {
  it("dispatches to the X/Twitter client for the x Platform", () => {
    expect(getOEmbedClient("x")).toBe(xOEmbedClient);
  });

  it("dispatches to the Truth Social client for the truthsocial Platform", () => {
    expect(getOEmbedClient("truthsocial")).toBe(truthSocialOEmbedClient);
  });
});
