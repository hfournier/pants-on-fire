# X/Twitter content-fetching feasibility

Research for [issue #2](https://github.com/hfournier/pants-on-fire/issues/2), part of the wayfinder map in issue #1. Investigates how Pants on Fire can turn a submitted X/Twitter post URL into a Tombstone (text, media, Author, posted-at timestamp) — see `CONTEXT.md` for vocabulary.

All claims below are sourced from X's own properties: `docs.x.com` / `developer.x.com` (API and oEmbed reference), `help.x.com` (automation rules), and `x.com/en/tos` (Terms of Service). Two live requests were made directly against `publish.x.com/oembed` to observe actual behavior where the docs were silent. Every claim is footnoted with the exact URL it came from.

---

## 1. API v2 access tiers, cost, and ToS permission for a non-affiliated fact-checker

### Current pricing model

As of this research (August 2026), the X API has moved to **pay-per-usage pricing with no subscription tiers**:

> "The X API uses pay-per-usage pricing. No subscriptions—pay only for what you use." <br> "Purchase credits upfront in the Developer Console. Credits are deducted as you make API requests."

Source: [X API pay-per-usage pricing and credits](https://docs.x.com/x-api/getting-started/pricing.md)

Relevant per-resource rates from that same page:

| Resource | Unit cost |
|---|---|
| Post: Read | $0.005 per resource |
| User: Read | $0.010 per resource |

Fetching one post's text plus its author's profile (the two reads a Tombstone needs) therefore costs **$0.005 + $0.010 = $0.015 per uncached post**, assuming the Post-lookup request uses an `expansions=author_id` to pull the User object in the same call (each object returned is billed as its own resource-read). There is no monthly minimum or subscription fee — you purchase credits and they're metered per call. Pay-per-usage is capped at "3 million Post reads per monthly billing cycle" before you must move to an Enterprise plan.

Repeat fetches are cheap: "All resources are deduplicated within a 24-hour UTC day window. If you request and are charged for a resource (such as a Post), requesting the same resource again within that window will not incur an additional charge." (same source). A Refresh of the same Post later the same UTC day is free; a Refresh the next day re-charges $0.015.

Getting a key at all requires "An approved developer account" — Source: [Post Lookup](https://docs.x.com/x-api/posts/lookup/introduction.md), prerequisites section. This is a manual X approval gate, not instant self-serve.

**Note on legacy tiers:** X's Developer Policy (fetched from `developer.x.com/en/developer-terms/agreement-and-policy`, retrieved 2026-08-24) still refers to named "Free, Basic, and Pro plans (as described at developer.x.com)" in its "Set yourself up for success" section, distinct from Enterprise. The live pricing page above no longer lists those names or a $0 free tier — it presents pay-per-usage credits as the only self-serve path. The two pages are inconsistent as of this writing; treat "no free tier, $0.015/uncached-post pay-per-usage" as the operative number and expect the named tiers language in the Policy to be stale.

### Is a non-affiliated public fact-checking tool permitted?

Yes, subject to disclosure/approval and ongoing conditions — nothing in the Developer Policy singles out "not affiliated with X" or "fact-checking" as prohibited. Relevant clauses (source: [X Developer Policy](https://developer.x.com/en/developer-terms/agreement-and-policy), full text retrieved 2026-08-24):

- Use-case disclosure is mandatory and binding: "You'll need to provide us with a written description of your intended uses of the X API and X Content. Your use case description is binding on you, and any substantive deviation from it may constitute a violation of our rules."
- Service identity must not imply affiliation: "Don't use names, logos, or URLs that mask your service's identity... or that falsely imply an affiliation with X." A fact-checking tool that's clearly presented as independent is fine; it just can't claim to *be* X or partnered with X.
- **Content compliance is the operationally important constraint for this project.** "If you store X Content offline, you must keep it up to date with the current state of that content on X. Specifically, you must delete or modify any content you have if it is deleted or modified on X. This must be done as soon as reasonably possible, or within 24 hours after receiving a request to do so by X or the applicable X account owner..." This is in direct tension with the Tombstone concept in `CONTEXT.md`, which is explicitly designed to be an **immutable, point-in-time capture** that persists "independent of whether the live Post later changes or disappears." Storing the full post text/media indefinitely as an immutable record is arguably not compliant with this clause if X requires takedown within 24 hours of the live post being deleted. This is a real product-vs-ToS conflict the team needs to resolve (see Recommendation).
- Protected accounts: "A protected account's content is only available to people who have been approved by the owner to follow that account. So, if you run a service that accesses protected accounts, you may only do so to serve such content to the specific people with permission to view that content." A public fact-checking site cannot legally display a protected account's post to the general public even if it obtained the text via an authenticated API call.
- Redistribution limits: content given to third parties (i.e., displaying it to Users of this site) is capped — "you may not distribute more than 1,500,000 Post IDs to any entity... within any 30 day period," and "developers may provide up to 500 public Posts Objects and/or User Objects to each person who uses your service on a daily basis if this is done via non-automated means." Fine at this project's expected scale, worth knowing if traffic grows.
- Automation/spam rules (write actions, bots) don't apply here since this project only reads posts, but see §3 for the automation rules' scraping clause, which does apply.

**Bottom line: permitted, but the API path requires (a) X's approval of a disclosed use case, (b) ongoing metered cost, and (c) a takedown workflow for deleted posts that may conflict with "Tombstone is immutable" as currently defined.**

---

## 2. oEmbed support for individual posts

X supports oEmbed. Source: [oEmbed API](https://docs.x.com/x-for-websites/oembed-api.md)

- Endpoint: `https://publish.x.com/oembed`
- Required parameter: `url` (the post's canonical URL)
- **No authentication required, no rate limit** — the docs state "Requires authentication? No" and "Rate limited: No."
- Documented JSON response fields: `url`, `html`, `type`, `cache_age`, `provider_name`, `provider_url`, `version`, and for posts specifically `author_name`, `author_url`, `width`, `height`.

I confirmed this live against the real endpoint (2026-08-24):

```
GET https://publish.x.com/oembed?url=https://twitter.com/X/status/20
→ HTTP 200
{
  "url": "https://x.com/jack/status/20",
  "author_name": "jack",
  "author_url": "https://x.com/jack",
  "html": "<blockquote class=\"twitter-tweet\">...just setting up my twttr...<a href=\"...\">March 21, 2006</a></blockquote><script async src=\"https://platform.x.com/widgets.js\"...></script>",
  "width": 550,
  "height": null,
  "type": "rich",
  "cache_age": "3153600000",
  "provider_name": "X",
  "provider_url": "https://x.com",
  "version": "1.0"
}
```

**Important gaps versus what a Tombstone needs (per `CONTEXT.md`: text, media references, author handle, posted-at timestamp):**

- **No structured post text field.** The post's text only exists embedded inside the `html` blockquote markup (mixed with attribution and a formatted date string). It is not returned as a clean `text` string the way the X API v2 Post object provides one.
- **No machine-readable timestamp field.** The posted-at date appears only as human-readable link text inside `html` (e.g. "March 21, 2006"), not as an ISO 8601 field.
- **No stable numeric author ID.** Only `author_name` (display name, not the @handle) and `author_url` (which contains the @handle, itself mutable — see §4) are returned. There is no `author_id`/Snowflake ID anywhere in the oEmbed response.
- **`cache_age` of `3153600000` seconds (~100 years)** signals X's own recommendation to cache the embed indefinitely for display purposes, which is notably at odds with the API's 24-hour content-compliance takedown expectation discussed in §1 — oEmbed appears designed for "always render the live embed via widgets.js," not for durable storage of the returned payload.

oEmbed is well-suited to the **display** half of the site's results page (which the issue notes will use the `astro-oembed` package), but it cannot alone supply the structured, storable fields (`text`, `author_id`, `created_at`) that a Tombstone record requires. Fetching a Tombstone's structured data still needs the X API v2 Post-lookup endpoint (§1); oEmbed is the right tool only for rendering the embedded widget in the UI.

---

## 3. Scraping as a fallback

Not viable, legally or in X's own stated terms. Two independent primary sources prohibit it explicitly:

**Terms of Service** (fetched directly from `https://x.com/en/tos`, 2026-08-24):

> "You may not access the Services in any way other than through the currently available, published interfaces that we provide. For example, this means that you cannot scrape the Services without X's express written permission, try to work around any technical limitations we impose, or otherwise attempt to disrupt the operation of the Services."

and, in the acceptable-use terms:

> "...access the Services by any means (automated or otherwise) other than through our currently available, published interfaces that are provided by us... unless you have been specifically allowed to do so in a separate agreement with us (**NOTE: crawling or scraping the Services in any form, for any purpose without our prior written consent is expressly prohibited**)..."

**Automation rules** (fetched from `https://help.x.com/en/rules-and-policies/x-automation`, page marked "Updated April 2026"):

> "Don't! ... Abuse the X API or attempt to circumvent rate limits. **Use non-API-based forms of automation, such as scripting the X website.** The use of these techniques may result in the permanent suspension of your account."

So scraping is (a) a breach of the contract every visitor to x.com implicitly agrees to, independent of whether the scraper has a developer account, and (b) explicit grounds for account/IP-level enforcement if X detects it. There's no ambiguity or narrow reading here — both documents name scraping specifically rather than leaving it to a general "don't abuse the service" clause. This project should not build a scraping fallback; the only compliant paths are the X API (§1) and oEmbed (§2).

---

## 4. Stable Author identifier

X posts and users are identified by 64-bit "Snowflake" IDs, distinct from the mutable @handle:

> "Every object in the X API—posts, users, lists, DMs, spaces—has a unique ID... X IDs are 64-bit unsigned integers generated using a system called 'Snowflake.'"

Source: [X IDs](https://docs.x.com/resources/fundamentals/x-ids.md)

The User Lookup reference confirms `id` and `username` are separate fields, and that the API explicitly supports two different lookup paths — "by ID" and "by username" — treating them as different kinds of identifiers:

```json
{
  "data": {
    "id": "2244994945",
    "name": "X Developers",
    "username": "XDevelopers",
    ...
  }
}
```

Source: [User Lookup](https://docs.x.com/x-api/users/lookup/introduction.md)

The Post object itself carries the author's Snowflake ID directly as `author_id` (e.g. `"author_id": "783214"` in the worked example), which is what a Post-lookup call with `expansions=author_id` resolves against the User object. Source: [Data Dictionary Reference](https://docs.x.com/x-api/fundamentals/data-dictionary/reference.md).

**Recommendation for this project:** the Author entity (per `CONTEXT.md`, "tracked as an entity in its own right so a TrustScore can accumulate") should key on this numeric `id` (`author_id` from the Post object / `id` from the User object), not on `username`. The docs don't use the word "immutable" outright, but the architecture — a permanent Snowflake ID assigned once at account creation, versus a separately-editable `username` field looked up through a distinct endpoint — is the primary-source basis for treating `id` as the durable key and `username` as a point-in-time display value that belongs in the Tombstone, not the Author's identity.

---

## 5. Behavior on deleted posts, protected accounts, and non-post URLs

### X API v2

Source: [Response Codes & Errors](https://docs.x.com/x-api/fundamentals/response-codes-and-errors.md)

| Case | Behavior |
|---|---|
| Deleted / nonexistent post | `404`, error `type` ending `/resource-not-found`. Explicitly confirmed in the troubleshooting section: "Deleted posts return 404." |
| Protected account's post, unauthorized | `403`, error `type` ending `/not-authorized-for-resource` ("No access to private/protected content"). Troubleshooting section: "Protected accounts' posts are only visible with authorization." |
| Multi-ID lookup where some IDs fail | `200` with both a `data` array (successes) and an `errors` array carrying `resource_id`, `resource_type`, `title`, `detail`, and `type` for each failure — a "partial error" response. |

A profile URL isn't a case the Post-lookup endpoint itself handles — it takes a numeric Post ID, so a URL that doesn't match a status/post URL shape is this project's own parsing responsibility to reject before ever calling the API (see Recommendation).

### oEmbed (`publish.x.com/oembed`)

The docs don't cover error behavior, so I tested it live against the real endpoint (2026-08-24) rather than relying on a secondary source:

- **Deleted / nonexistent post** (`GET /oembed?url=.../status/9999999999999999999`): `HTTP 404`, but the body is **X's branded HTML 404 error page** ("Nothing to see here... Here's a picture of a poodle sitting in a chair for your trouble"), not JSON. A client parsing this endpoint must check the HTTP status code first and not assume a JSON body on non-200 responses.
- **Profile URL, not a post** (`GET /oembed?url=https://twitter.com/X`): **`HTTP 200`** — oEmbed does not treat this as an error at all. It silently returns a valid oEmbed payload for a *timeline* widget instead of a post (`"html": "<a class=\"twitter-timeline\" href=\"https://x.com/X?ref_src=...\">Posts by X</a>..."`). This is the most actionable finding of this section: **oEmbed will not tell you the URL wasn't a post.** The site must validate that a submitted URL matches a post/status URL pattern (e.g. `/status/\d+` or `/statuses/\d+`) *before* calling oEmbed or the API, since oEmbed will happily "succeed" on a non-post URL and hand back the wrong kind of embed.
- **Protected account's post:** I could not test this directly (no protected-account post URL available to test against). X's own developer community forum (`devcommunity.x.com`, X-hosted but user-generated, not official reference docs) reports `HTTP 403` from this same endpoint for protected-account posts, consistent with the API's `403 not-authorized-for-resource` behavior in the previous table. Treat this as directionally reliable but not verified first-hand the way the other two cases were.

---

## Recommended fetching strategy for Pants on Fire

1. **Use the X API v2 for the Tombstone's structured data, not oEmbed.** oEmbed cannot supply a clean `text` string, an ISO timestamp, or the stable `author_id` — all three are required by the Tombstone/Author model in `CONTEXT.md`. Call `GET /2/tweets/:id` with `tweet.fields=created_at,text` and `expansions=author_id` plus `user.fields=id,username,name` to get both objects in one billed request pair (~$0.015/uncached post per §1).

2. **Validate the URL shape before calling anything.** Parse the submitted URL locally and confirm it matches a status/post pattern (`x.com|twitter.com/<handle>/status/<id>`) before hitting either oEmbed or the API. Neither service reliably rejects a non-post URL on your behalf — oEmbed actively serves a different (timeline) embed for a profile URL instead of erroring (§5).

3. **Use oEmbed only for the results-page display widget**, exactly as the issue's mention of `astro-oembed` implies — it's free, keyless, and unrate-limited (§2), and its long `cache_age` is X's own signal that this is the right layer for a live, re-renderable embed (via `widgets.js`), not for archival storage.

4. **Key the Author entity on the numeric `id`/`author_id`, never on `username`** (§4). Store the `username` observed at fetch time as part of the Tombstone (it's a point-in-time fact about that Post), and resolve the Author entity by ID so a later handle change doesn't fracture TrustScore history.

5. **Before storing anything, reject three cases with a clear user-facing error and no persistence:** a 404/`resource-not-found` from the Post-lookup call (deleted or never existed), a 403/`not-authorized-for-resource` (protected account), and a URL that fails the shape check in step 2 (not a post at all). This matches the issue's requirement to "detect these and show an error without storing anything."

6. **Flag the Content-compliance clause (§1) as an open product decision, not just an engineering detail.** X's Developer Policy requires deleting/modifying stored content within 24 hours of it being deleted/modified on X, which is in tension with the Tombstone's definition as an immutable historical record. Options worth a decision ticket: (a) store only the minimal fields needed to re-render via oEmbed/widgets.js live rather than a durable text copy, (b) accept the compliance risk at small scale and build a takedown-on-request path, or (c) treat this as a reason to prioritize Platforms with less restrictive terms first. This should not block starting X/Twitter support, but it should be resolved before the site is publicly promoted at scale.

7. **Budget for the API key approval step as a lead-time item**, not a same-day unblock — access requires X to approve a disclosed use case (§1), and Pants on Fire's use case ("public, non-affiliated automated fact-checking of individual posts") should be described accurately in that application to avoid a later use-case-deviation violation.
