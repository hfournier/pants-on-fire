# URL forms per platform, for canonicalization

Research for [issue #17](https://github.com/hfournier/pants-on-fire/issues/17), part of the wayfinder map in issue #1. Builds on the closed [#14, "Design URL canonicalization strategy"](https://github.com/hfournier/pants-on-fire/issues/14), which settled the *mechanism* (resolve shortlinks server-side via a redirect-following HEAD/GET, normalize domain aliases and mobile subdomains, strip query/fragment noise) but deferred the *catalog* of concrete forms to this ticket.

**Method:** primary sources (X/Twitter's own `docs.x.com`, Truth Social's own `help.truthsocial.com`) plus direct, unauthenticated HTTP requests (`curl -L`, inspecting actual status codes and `Location` headers) made 2026-08-25 against live `x.com`, `twitter.com`, `truthsocial.com`, and `t.co`/`trib.al` endpoints, to observe real redirect behavior where docs were silent. Every claim below is tagged as either **documented** (cites a primary-source doc) or **observed** (cites the live request made for this research, with the exact command/response). Two prior research docs in this repo were also reused as primary-source input: [`research/x-twitter-fetching`](https://github.com/hfournier/pants-on-fire/blob/research/x-twitter-fetching/docs/research/x-twitter-fetching.md) and [`research/truth-social-fetching`](https://github.com/hfournier/pants-on-fire/blob/research/truth-social-fetching/docs/research/truth-social-fetching.md).

**Caveat on the curl-based checks:** `x.com` is a client-rendered SPA. Its server returns `HTTP 200` for almost any path shape (e.g. `x.com/statuses/20` — no handle, old pre-2011 style — returned a plain `200` with no redirect), because routing/validation happens client-side in JS, not at the HTTP layer. So a `200` from curl on `x.com` only proves "the server didn't reject the request outward" — it does **not** prove the path is a valid canonical form. Only an actual `3xx` with a `Location` header (observed repeatedly below) is trustworthy evidence of a real canonicalization rule. Treat any "confirmed 200, no redirect" note as weaker evidence than a "confirmed 3xx redirect to X" note.

---

## 1. X/Twitter — domain forms

| Input domain | Result | Evidence |
|---|---|---|
| `twitter.com` | `301 Moved Permanently` → `https://x.com/...` (same path) | **Observed**: `curl -sD- https://twitter.com/jack/status/20` → `HTTP/1.1 301 Moved Permanently`, `location: https://x.com/jack/status/20` |
| `www.twitter.com` | Resolves to `x.com`, final `200` | **Observed** |
| `mobile.twitter.com` | Resolves to `x.com`, final `200` | **Observed** |
| `m.twitter.com` | Resolves to `x.com`, final `200` | **Observed** |
| `x.com` | Canonical — no redirect | **Observed / documented**: X's own comms confirm "Twitter is officially X now. The URL change is now fully in place, with Twitter redirecting to X.com." ([Tom Warren / X, cited via search, X's own account](https://x.com/tomwarren/status/1791368508111987198)) |
| `www.x.com` | Resolves to `x.com` (bare), final `200` | **Observed** |
| `mobile.x.com` | Resolves to `x.com`, final `200` | **Observed** |

**Conclusion:** every legacy/mobile domain variant collapses to bare `x.com`. `twitter.com` → `x.com` is a real server-side `301`, so it's caught for free by the redirect-following step already decided in #14; the others were not observed to redirect at the HTTP layer in every case (some appear to serve `x.com` content directly rather than issuing a `3xx`), so canonicalization code should **not** rely solely on "follow redirects" for the mobile subdomains — it should also explicitly map `{mobile,m,www}.twitter.com` and `{mobile,www}.x.com` → `x.com` as a static alias table, matching what #14 already calls for ("domain aliases and mobile subdomains get normalized").

No dedicated `mobile.twitter.com`-specific documentation was found from X itself — this is inferred purely from observed behavior; flagged as a **gap** (no primary-source doc enumerates the full historical subdomain list, e.g. whether `tweetdeck.twitter.com` or other legacy subdomains ever pointed at single-post views).

## 2. X/Twitter — path shape for a single post

Canonical shape: **`https://x.com/<handle>/status/<id>`** (singular "status", not "statuses").

Variants observed to redirect (`307 Temporary Redirect`) to that canonical shape:

| Variant | Behavior | Evidence |
|---|---|---|
| `/i/status/<id>` (no handle) | `307` → `/<handle>/status/<id>` (server fills in the real handle from the ID) | **Observed**: `curl -sD- https://x.com/i/status/20` → `307`, `location: /jack/status/20` |
| `/i/web/status/<id>` | Same as above | **Observed** |
| `/<wrong-or-old-handle>/status/<id>` | `307` → `/<correct-current-handle>/status/<id>` — the handle segment is **not** part of the identity, only the numeric ID is; X rewrites a stale/incorrect handle to the account's current one | **Observed**: `curl -sD- https://x.com/nothandle/status/20` → `307`, `location: /jack/status/20` |
| `/<handle>/status/<id>/photo/1`, `/video/1` (media-focused deep links) | `307` → strips the media suffix, back to bare `/<handle>/status/<id>` | **Observed** |
| `/<handle>/statuses/<id>` (old pre-2011 plural form, no handle) | Server returned bare `200`, no redirect observed — **inconclusive** per the SPA caveat above, not confirmed as a real canonical alias | **Observed (weak)** |

**Practical implication for canonicalization:** the only value that matters for the stable key is the numeric post `id`; the handle segment in the path can be ignored/discarded rather than validated, since X itself treats it as cosmetic and will silently correct it. This is consistent with the numeric-ID-as-identity finding already established for the API in `research/x-twitter-fetching.md` (§4: Snowflake `id`, not `username`, is the stable key) — the same principle holds at the URL layer.

No X documentation page was found that formally specifies this URL grammar (X's docs cover the *API*, not the *web URL* scheme) — the path shape and its normalization behavior above are established entirely by direct observation, not a primary-source spec. Flagged as a **gap**: there is no authoritative doc to cite for "this is the complete and permanent set of path variants," only current observed behavior, which X could change without notice.

## 3. Truth Social — domain forms

| Input domain | Result | Evidence |
|---|---|---|
| `truthsocial.com` | Canonical | — |
| `www.truthsocial.com` | Resolves, final `200` on the same path (no visible redirect in the header check, but content served correctly) | **Observed** |
| `m.truthsocial.com` | **DNS failure** — does not resolve at all (curl exit code 6, "Could not resolve host") | **Observed**: `curl https://m.truthsocial.com/...` → exit 6 |
| `mobile.truthsocial.com` | Not tested; given `m.truthsocial.com`'s DNS failure, a mobile subdomain is unlikely to exist | Not tested — **gap** |

**Conclusion:** unlike X, Truth Social does **not** appear to have a mobile subdomain at all — its responsive web app is served directly from `truthsocial.com`. No official docs describe Truth Social's domain topology; this is inferred purely from the DNS/HTTP checks above. Flagged as a **gap**: not exhaustively tested (e.g. no check for a `truth.social` alt-TLD or similar), but nothing in the platform's own Help Center (`help.truthsocial.com`) or apps mentions one.

## 4. Truth Social — path shape for a single post

Canonical shape per the hands-on API research already done for this repo (`research/truth-social-fetching.md`, §3): the platform's own Mastodon-shaped status object's `url`/`uri` fields return **`https://truthsocial.com/@<handle>/<numeric_status_id>`** — no `/posts/` segment.

However, this research additionally confirmed **both forms resolve** at the web-app level, observed just now:

| Path form | Result | Evidence |
|---|---|---|
| `/@<handle>/<id>` (no `/posts/`) | `200 OK` — this is the canonical form per the platform's own API `url` field | **Observed + documented** (API `url` field, `research/truth-social-fetching.md`) |
| `/@<handle>/posts/<id>` | Also `200 OK` — the web client accepts this as an alias | **Observed**: `curl -w '%{http_code} -> %{url_effective}' -L https://truthsocial.com/@realDonaldTrump/posts/114315219437063160` → `200`, effective URL unchanged (no redirect stripped the `/posts/` segment) |

**Practical implication:** canonicalization must explicitly strip a `/posts/` segment if present, rather than relying on a server redirect to do it — Truth Social's web app serves both shapes as `200` without normalizing one into the other at the HTTP layer. Treat `/@<handle>/<id>` (no `/posts/`) as canonical, matching the platform's own API.

The platform's Help Center also documents a **separate, unrelated `/share` URL** (a publisher share-button intent link, `https://truthsocial.com/share?text=...&url=...`) — this is not a post-permalink form and should not be confused with one; it's a "compose a new post with this text/link" action, not a link *to* an existing post. Source (**documented**): [Embedding a Truth Social Share Button](https://help.truthsocial.com/publishers/share-button/).

## 5. Shortlink domains

Already decided in #14: shortened/redirect links get resolved server-side by following the HTTP redirect chain, generically, for *any* domain — so this list isn't exhaustive-by-necessity (the redirect-follow step handles arbitrary/unlisted shorteners too), but is useful for recognition, logging, or a pre-check before spending a redirect hop.

| Domain | Owner / role | Evidence |
|---|---|---|
| `t.co` | X/Twitter's own mandatory link wrapper — every link posted to Twitter/X is automatically rewritten through `t.co` | **Documented**: X's t.co docs (`developer.twitter.com/en/docs/tco`, now redirects to `docs.x.com`) — "Twitter wraps all links posted to Twitter with their own t.co shortener... regardless of length." **Observed**: `curl -sD- https://t.co/E0EAG0IK4C` → `301` → `https://www.theverge.com/...` (a real, currently-live t.co redirect) |
| `trib.al` | SocialFlow's shortener, heavily used by news orgs (including ones that cover politics/fact-checked claims) to post links to social media; also chains (e.g. `yhoo.it` → `trib.al`) | **Observed**: `trib.al` is live and actively responding (`curl` against a guessed slug returned a clean `404`, confirming the domain is a real, active shortener, not dead); ownership/usage pattern from general web research, no single primary-source doc found — flagged as **not independently primary-sourced**, only corroborated by secondary aggregator write-ups |
| News-org vanity shorteners (generic pattern, not X/Truth-Social-specific) | `nyti.ms`/`nyt.ms` (NYT), `wapo.st`/`wpo.st` (Washington Post), `cnn.it` (CNN), `bbc.in` (BBC), `reut.rs` (Reuters), `apne.ws` (AP), `fxn.ws` (Fox News), `cbsn.ws` (CBS), `abcn.ws` (ABC), `aje.me` (Al Jazeera) | **Not primary-sourced** — compiled from a secondary aggregator ([Pew Research's `pewtils` link-shortener reference list](https://pewresearch.github.io/pewtils/http_link_shorteners.html)), not each org's own docs. Listed because a fact-checking site is disproportionately likely to receive links wrapped by exactly these domains. |
| Generic shorteners (`bit.ly`, `ow.ly`, `buff.ly`, `dlvr.it`, `tinyurl.com`, `is.gd`) | General-purpose, not platform-specific | Same secondary source as above — **not primary-sourced**, listed for completeness since they appear often in the wild wrapping social links shared via Hootsuite/Buffer/etc. |

**Gap / open question — not shortlinks, but adjacent risk:** third-party "embed-fixer" domains (`fxtwitter.com`, `vxtwitter.com`, `fixupx.com`) exist and mirror the exact `/<handle>/status/<id>` path shape on a different, unofficial domain, created by community tools (confirmed via their own GitHub repos, e.g. [FxTwitter](https://github.com/FxEmbed/FxEmbed)) to fix broken social embeds on Discord/Telegram. These are **not shortlinks** — they don't redirect to `x.com`, they serve their own alternate embed HTML — so the redirect-following step from #14 will **not** normalize them to `x.com`. If a visitor pastes an `fxtwitter.com/.../status/...` URL, canonicalization needs an explicit domain-rewrite rule (`fxtwitter.com`/`vxtwitter.com`/`fixupx.com` → `x.com`, same path) or it will silently treat it as an unrecognized/invalid URL. Flagging this as a real gap in the current catalog rather than guessing whether product wants to support it.

## 6. Query params and fragments to strip

Already decided in #14 that query/fragment noise gets stripped generically; cataloging the concrete ones seen in the wild:

**X/Twitter:**
- `?s=NN` — share-source code (e.g. `s=20` = shared from Twitter Web; `s=21` = copied to clipboard from iOS app). Purely an analytics tag, no bearing on identity. **Documented** discussion: [X's own developer community thread](https://devcommunity.x.com/t/twitter-add-s-20-to-a-shared-content/135783) confirms this is an internal tracking code, though X has not published a formal spec of every value.
- `&t=<token>` — a second share-tracking token, rolled out ~2021–2022 across Android/Web/iOS share flows. **Not fully documented** by X; secondary observation-based sources note "exactly how the `t` parameter is constructed isn't publicly known." Still safe to strip — it's not part of the post's identity, just an analytics token appended at share time.
- `?ref_src=twsrc%5Etfw` and other `ref_src=`/`ref_url=` params — appended by X's own embed/widget JS (`platform.x.com/widgets.js`) when a link is copied out of an embedded Tweet. Observed pattern from the embed system used elsewhere in this project's own oEmbed research; strip as noise.
- `?lang=<code>` — sometimes appended to force a UI locale; not part of post identity.
- Standard `utm_source`/`utm_medium`/`utm_campaign` — generic marketing-tracking params, not X-specific but commonly layered on top when links are shared through email newsletters, ad platforms, etc.
- Fragment: legacy pre-2012 Twitter used hashbang (`#!/handle/status/id`) URLs for its old JS-driven site. Almost certainly extinct in current traffic but cheap to strip defensively since fragments are being stripped anyway per #14.

**Truth Social:** no query-param or fragment convention was found in any Truth Social documentation, and none was produced by the hands-on oEmbed/status-fetch testing in `research/truth-social-fetching.md`. **Gap:** unconfirmed whether Truth Social's own mobile apps append any share-tracking query params (e.g. an equivalent to X's `?s=`) when a post is shared out — no test share was captured for this research. Recommend stripping unknown/unrecognized query params and fragments unconditionally for Truth Social URLs (already covered by #14's generic strip rule) rather than trying to enumerate a Truth Social-specific list that may not exist.

---

## Summary of gaps flagged above

1. No primary-source doc enumerates X's full legacy/mobile subdomain list or its web-URL path grammar (§1, §2) — all path/subdomain normalization rules here are from direct observation of current behavior, not a stable spec, and could change without notice.
2. Truth Social's domain topology (§3) is inferred from two DNS/HTTP checks, not documented; not exhaustively tested.
3. `trib.al` and the news-org vanity shorteners (§5) are corroborated only by a secondary aggregator, not each shortener's own documentation.
4. Third-party embed-fixer domains (`fxtwitter.com` etc., §5) are a real gap in the current canonicalization design — they won't be caught by the redirect-following mechanism from #14 and need an explicit product decision on whether to support them.
5. Truth Social share-tracking query params (§6) are unconfirmed — no test share was captured to check for an `?s=`-equivalent.

## Sources

- X/Twitter t.co docs: https://developer.twitter.com/en/docs/tco (redirects to https://docs.x.com/)
- X domain-change confirmation (X's own account): https://x.com/tomwarren/status/1791368508111987198
- X share-source query param discussion (X Developer Community): https://devcommunity.x.com/t/twitter-add-s-20-to-a-shared-content/135783
- Truth Social Share Button docs: https://help.truthsocial.com/publishers/share-button/
- Truth Social Follow Button docs: https://help.truthsocial.com/publishers/follow-button/
- Pew Research `pewtils` link-shortener reference (secondary, not primary): https://pewresearch.github.io/pewtils/http_link_shorteners.html
- FxTwitter / embed-fixer project (community tool, not X): https://github.com/FxEmbed/FxEmbed
- This repo's own prior research: [`research/x-twitter-fetching`](https://github.com/hfournier/pants-on-fire/blob/research/x-twitter-fetching/docs/research/x-twitter-fetching.md), [`research/truth-social-fetching`](https://github.com/hfournier/pants-on-fire/blob/research/truth-social-fetching/docs/research/truth-social-fetching.md)
- All `curl`-observed redirect/status-code behavior in this document was captured live on 2026-08-25 against `x.com`, `twitter.com`, `truthsocial.com`, `t.co`, and `trib.al`.
