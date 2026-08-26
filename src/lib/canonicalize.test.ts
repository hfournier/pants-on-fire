import { describe, expect, it, vi } from "vitest";
import { canonicalize } from "./canonicalize";

describe("canonicalize", () => {
  it("returns an unrecognized result for a URL that isn't a Post URL from either Platform", async () => {
    const result = await canonicalize("https://example.com/not-a-post");

    expect(result).toEqual({ recognized: false });
  });

  it("returns an unrecognized result for a non-status X/Twitter URL", async () => {
    const result = await canonicalize("https://x.com/jack");

    expect(result).toEqual({ recognized: false });
  });

  it("canonicalizes a direct X/Twitter status URL", async () => {
    const result = await canonicalize("https://x.com/jack/status/123456789");

    expect(result).toEqual({
      recognized: true,
      platform: "x",
      canonicalUrl: "https://x.com/jack/status/123456789",
      id: "123456789",
    });
  });

  it("canonicalizes a direct Truth Social post URL", async () => {
    const result = await canonicalize(
      "https://truthsocial.com/@realDonaldTrump/109598192176023792"
    );

    expect(result).toEqual({
      recognized: true,
      platform: "truthsocial",
      canonicalUrl:
        "https://truthsocial.com/@realDonaldTrump/109598192176023792",
      id: "109598192176023792",
    });
  });

  it("rewrites the Truth Social /posts/<id> variant, stripping the posts segment", async () => {
    const result = await canonicalize(
      "https://truthsocial.com/@realDonaldTrump/posts/109598192176023792"
    );

    expect(result).toEqual({
      recognized: true,
      platform: "truthsocial",
      canonicalUrl:
        "https://truthsocial.com/@realDonaldTrump/109598192176023792",
      id: "109598192176023792",
    });
  });

  it("strips query parameters and fragments during canonicalization", async () => {
    const result = await canonicalize(
      "https://x.com/jack/status/123456789?utm_source=share&s=20#reply"
    );

    expect(result).toEqual({
      recognized: true,
      platform: "x",
      canonicalUrl: "https://x.com/jack/status/123456789",
      id: "123456789",
    });
  });

  it.each(["fxtwitter.com", "vxtwitter.com", "fixupx.com"])(
    "canonicalizes an embed-fixer domain (%s) to its x.com equivalent",
    async (domain) => {
      const result = await canonicalize(
        `https://${domain}/jack/status/123456789`
      );

      expect(result).toEqual({
        recognized: true,
        platform: "x",
        canonicalUrl: "https://x.com/jack/status/123456789",
        id: "123456789",
      });
    }
  );

  it.each(["t.co", "trib.al"])(
    "resolves a shortlink (%s) via the injected redirect resolver",
    async (domain) => {
      const result = await canonicalize(`https://${domain}/abc123`, {
        resolveRedirect: async () => "https://x.com/jack/status/123456789",
      });

      expect(result).toEqual({
        recognized: true,
        platform: "x",
        canonicalUrl: "https://x.com/jack/status/123456789",
        id: "123456789",
      });
    }
  );

  it("resolves a wrong-but-live X/Twitter handle to the correct one via the injected redirect resolver", async () => {
    const result = await canonicalize(
      "https://x.com/wronghandle/status/123456789",
      {
        resolveRedirect: async () =>
          "https://x.com/correcthandle/status/123456789",
      }
    );

    expect(result).toEqual({
      recognized: true,
      platform: "x",
      canonicalUrl: "https://x.com/correcthandle/status/123456789",
      id: "123456789",
    });
  });

  it("does not call the redirect resolver for a well-formed direct URL when none is supplied", async () => {
    const result = await canonicalize("https://x.com/jack/status/123456789");

    expect(result).toEqual({
      recognized: true,
      platform: "x",
      canonicalUrl: "https://x.com/jack/status/123456789",
      id: "123456789",
    });
  });

  it("skips handle verification for an embed-fixer domain even when a resolver is supplied", async () => {
    const resolveRedirect = vi.fn();

    const result = await canonicalize(
      "https://fxtwitter.com/jack/status/123456789",
      { resolveRedirect }
    );

    expect(result).toEqual({
      recognized: true,
      platform: "x",
      canonicalUrl: "https://x.com/jack/status/123456789",
      id: "123456789",
    });
    expect(resolveRedirect).not.toHaveBeenCalled();
  });

  it("resolves a shortlink via a default HTTP-backed resolver when none is injected", async () => {
    const fetchMock = vi.fn(async () => ({
      url: "https://x.com/jack/status/123456789",
    }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await canonicalize("https://t.co/abc123");

    expect(result).toEqual({
      recognized: true,
      platform: "x",
      canonicalUrl: "https://x.com/jack/status/123456789",
      id: "123456789",
    });
    expect(fetchMock).toHaveBeenCalledWith("https://t.co/abc123", {
      method: "HEAD",
      redirect: "follow",
    });

    vi.unstubAllGlobals();
  });
});
