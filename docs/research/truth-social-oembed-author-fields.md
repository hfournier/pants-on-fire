# Truth Social oEmbed author-identity fields

Research for [issue #8](https://github.com/hfournier/pants-on-fire/issues/8), part of the wayfinder map in issue #1. Confirms what Author-identity fields Truth Social's oEmbed endpoint exposes, completing the open question in `CONTEXT.md` ("What identity does an Author resolve to when a Platform's Embed doesn't expose a stable ID? ... unconfirmed for Truth Social.") — issue #2's research already confirmed X/Twitter's oEmbed exposes only a handle-based `author_url`, no stable numeric ID; this ticket establishes the Truth Social equivalent by direct comparison.

All findings below come from live requests made directly against `https://truthsocial.com/api/oembed` (2026-08-25), plus a direct fetch of the `html` field's iframe target and the `embed.js` script it references. No secondary write-ups were used as sources — every claim is the actual response body.

---

## 1. Does the response include any author-identity field, and what exactly?

Yes. Three live, currently-posted `@realDonaldTrump` URLs were tested:

```
GET https://truthsocial.com/api/oembed?url=https://truthsocial.com/@realDonaldTrump/116788337995785578
GET https://truthsocial.com/api/oembed?url=https://truthsocial.com/@realDonaldTrump/114806881411557795
GET https://truthsocial.com/api/oembed?url=https://truthsocial.com/@realDonaldTrump/117156926105160416
```

All three returned `HTTP 200` with an identically-shaped body (only the embedded post ID inside `html` changes). Example, verbatim:

```json
{
  "type": "rich",
  "version": "1.0",
  "author_name": "Donald J. Trump",
  "author_url": "https://truthsocial.com/@realDonaldTrump",
  "provider_name": "truthsocial.com",
  "provider_url": "https://truthsocial.com/",
  "cache_age": 86400,
  "html": "<iframe src=\"https://truthsocial.com/@realDonaldTrump/116788337995785578/embed\" class=\"truthsocial-embed\" style=\"max-width: 100%; border: 0\" width=\"600\" allowfullscreen=\"allowfullscreen\"></iframe><script src=\"https://truthsocial.com/embed.js\" async=\"async\"></script>",
  "width": 600,
  "height": null
}
```

**Every top-level field present, with no others:** `type`, `version`, `author_name`, `author_url`, `provider_name`, `provider_url`, `cache_age`, `html`, `width`, `height`.

The only author-identity fields are `author_name` ("Donald J. Trump", the display name) and `author_url` (`https://truthsocial.com/@realDonaldTrump`, a handle-based profile URL). There is **no numeric or internal author ID field anywhere in the top-level JSON** — no `author_id`, `id`, `account_id`, or similar.

(Note on URL shape: the oEmbed `url` parameter must be the bare `https://truthsocial.com/@<handle>/<id>` form. A `/posts/<id>` variant — which does appear in some Truth Social-surfaced links, e.g. search results — returns `HTTP 404 {"error_code":"NOT_FOUND","error_message":"Record not found"}` from this endpoint. This is a URL-parsing detail worth flagging for whoever builds the URL-recognition logic mentioned in `CONTEXT.md`'s Platform definition, not a finding about author identity.)

## 2. Is `author_url` stable, or does it embed the mutable handle?

It embeds the mutable handle, the same way X's `author_url` does. `author_url` is literally `https://truthsocial.com/@<handle>`, constructed from the account's current `@`-handle — there is no alternate, ID-based profile URL form returned instead or alongside it (e.g. no `https://truthsocial.com/users/<numeric-id>` or similar). If the account's handle changes, this URL would presumably change to match (Truth Social's own `@handle`-based URL scheme, visible in every profile link on the platform, has no separate numeric-ID URL path documented or observed). Nothing in the response distinguishes a durable identifier from a display-time value — both `author_name` and `author_url` are handle/display-name-derived and equally subject to change.

## 3. Does the `html` iframe or `embed.js` expose an author ID the top-level JSON doesn't?

No. Both were fetched directly and inspected raw:

- **The iframe target** (`https://truthsocial.com/@realDonaldTrump/116788337995785578/embed`, fetched live, `HTTP 200`) is a client-rendered single-page app shell — a bare `<div id="root">` with a loading spinner, a `<script type="module" src="/assets/index-*.js">`, and OpenGraph/Twitter-card `<meta>` tags (`og:title`, `og:description`, `og:image`, `og:url`) that describe the *site* ("Truth Social" / its generic tagline), not the specific post or author. The actual post/author data is fetched client-side by the JS bundle after load, not present in the static markup. There are no `data-*` attributes, no inline JSON, and no author ID of any kind in the raw HTML.
- **`embed.js`** (`https://truthsocial.com/embed.js`, fetched live, `HTTP 200`, 1804 bytes) is purely a resize helper: it finds `iframe.truthsocial-embed` elements, assigns each a random client-side numeric `id` (used only as a `postMessage` correlation key between the iframe and parent for auto-resizing), and listens for a `{type: 'setHeight', id, height}` message to adjust iframe height. It contains no author- or post-identity logic whatsoever — the "id" it generates is a random per-embed UI handle, unrelated to any Truth Social account or post ID.

So the answer is a firm no: neither the iframe's static markup nor `embed.js` exposes anything beyond what the top-level oEmbed JSON already gives (`author_name` + handle-based `author_url`). Whatever numeric/internal author ID Truth Social's own SPA uses internally (it must have one, since the JS bundle hydrates post/author data from Truth Social's own API after load) is not exposed anywhere in the oEmbed-reachable surface — JSON, iframe HTML, or embed.js.

## 4. Comparison to X/Twitter's oEmbed (issue #2)

Same shape, same gap. Issue #2 found X's oEmbed (`publish.x.com/oembed`) exposes exactly `author_name` (display name) and `author_url` (handle-based profile URL, e.g. `https://x.com/jack`), with no `author_id`/Snowflake ID anywhere in the response. Truth Social's oEmbed exposes the identical pair — `author_name` + a handle-based `author_url` — and nothing more.

**Truth Social's oEmbed is neither better nor worse than X's for resolving a stable Author identity: it is the same.** Both platforms' oEmbed responses:

- give a display name and a handle-embedded profile URL, never a stable numeric/internal ID;
- give no separate machine-readable identifier field to fall back on;
- confine any deeper identity data to markup/scripts that (in Truth Social's case, confirmed above) don't carry it either.

## Answer to the open question in `CONTEXT.md`

> "What identity does an Author resolve to when a Platform's Embed doesn't expose a stable ID?"

For **both** Platforms currently in scope (X/Twitter per issue #2, Truth Social per this ticket), the Embed never exposes a stable ID — only the mutable handle, via `author_url`. Per the Author definition in `CONTEXT.md` ("identified by whatever the Platform's Embed exposes — a stable numeric ID where available, otherwise the handle"), Truth Social Authors must be keyed on the handle extracted from `author_url` (or equivalently from the submitted Post URL itself), exactly as X Authors must be. This means a handle change on either Platform will fracture TrustScore history for that Author unless a separate reconciliation mechanism is designed — worth flagging back to whoever owns the TrustScore/Author-index open question in `CONTEXT.md`, since "stable numeric ID where available" is now confirmed unavailable for every Platform this project currently targets.

---

### Primary sources cited

- `GET https://truthsocial.com/api/oembed?url=https://truthsocial.com/@realDonaldTrump/116788337995785578` — live request, 2026-08-25.
- `GET https://truthsocial.com/api/oembed?url=https://truthsocial.com/@realDonaldTrump/114806881411557795` — live request, 2026-08-25.
- `GET https://truthsocial.com/api/oembed?url=https://truthsocial.com/@realDonaldTrump/117156926105160416` — live request, 2026-08-25.
- `GET https://truthsocial.com/@realDonaldTrump/116788337995785578/embed` (the iframe `src` from the above `html` field) — live request, 2026-08-25.
- `GET https://truthsocial.com/embed.js` (the script `src` from the above `html` field) — live request, 2026-08-25.
- Issue #2 (closed) — X/Twitter oEmbed finding used for the comparison in §4, as summarized in this repo's issue tracker.
