# Truth Social content-fetching feasibility

Research for GitHub issue [#3](https://github.com/hfournier/pants-on-fire/issues/3), part of the wayfinder map [#1](https://github.com/hfournier/pants-on-fire/issues/1).

**Question:** How should Pants on Fire fetch a Truth Social Post's content/metadata (for its Tombstone) given a URL, per the domain vocabulary in [CONTEXT.md](../../CONTEXT.md)?

**Method note:** Truth Social has almost no first-party developer documentation. Where a documented primary source exists (Trump Media & Technology Group's own SEC filing, Truth Social's own Terms of Service and Help Center, Mastodon's own API docs for the software Truth Social forked), it's cited directly. Where no documentation exists at all, this report falls back to **hands-on technical investigation** — directly querying `truthsocial.com` endpoints and recording the raw responses — which is disclosed explicitly as such, timestamped, and kept separate from documented fact. All hands-on requests below were made 2026-08-24 with a standard browser `User-Agent` header and no authentication.

---

## 1. Official public API for reading a single post by URL/ID

**No general-purpose, self-serve developer API exists.** Trump Media & Technology Group (TMTG) said so itself, in its own words, in the press release announcing its first-ever API product:

> "Until now, no official, integrated API has existed, and firms that prioritize tracking influential Truth posts have relied on manual monitoring."

Source (primary): TMTG SEC Form 8-K, Exhibit 99.1, "Trump Media and Technology Group Launches Truth API, a New Licensed Data Service for Financial Services Partners...", filed 2026-07-16. <https://www.sec.gov/Archives/edgar/data/1849635/000143774926023709/ex_988917.htm>

That same filing announces **Truth API**, TMTG's first data-licensing product, but it does not fit this project's need:

- **Scope**: a real-time feed of posts from "the highest-ranking Truth Social accounts" / "most influential accounts" — not an on-demand, arbitrary "fetch this one post by URL/ID" lookup. It's a firehose for a curated set of top accounts, not a general retrieval API.
- **Audience**: explicitly B2B/institutional — "high-frequency and algorithmic trading firms" needing millisecond-latency feeds, not app developers doing occasional single-post lookups.
- **Access process**: no self-serve signup or API keys. Interested organizations are told to email `licensing@tmediatech.com` to negotiate a license.
- **Coverage**: 24/7, with a historical archive back to 2022.
- **Availability**: TMTG "anticipates" general availability to institutional customers from 2026-08-01; the filing says the company had already signed up customers ahead of launch.
- **Pricing**: **not stated in the primary source.** Secondary press coverage (e.g. trade-press writeups of the same announcement) reports figures up to $100,000/month, but that number does not appear in TMTG's own filing or press release, so it is not confirmed here as fact — only reported as attributed to secondary sources.

**Conclusion for Q1:** There is no official API this project could use, at any price, for the actual use case ("given one arbitrary post URL a visitor submits, fetch that post's content"). Truth API is the wrong shape (curated-account feed, not single-post lookup) and the wrong buyer profile (institutional data licensing, not a project like this one) even if cost were no obstacle.

---

## 2. oEmbed support for individual posts

**Confirmed working, hands-on, unauthenticated,** which is directly relevant since the results-page UI is planned to use the `astro-oembed` npm package.

Request:

```
GET https://truthsocial.com/api/oembed?url=https://truthsocial.com/@realDonaldTrump/117151799569745572
```

Response (200 OK, `Content-Type: application/json`):

```json
{
  "type": "rich",
  "version": "1.0",
  "author_name": "Donald J. Trump",
  "author_url": "https://truthsocial.com/@realDonaldTrump",
  "provider_name": "truthsocial.com",
  "provider_url": "https://truthsocial.com/",
  "cache_age": 86400,
  "html": "<iframe src=\"https://truthsocial.com/@realDonaldTrump/117151799569745572/embed\" class=\"truthsocial-embed\" style=\"max-width: 100%; border: 0\" width=\"600\" allowfullscreen=\"allowfullscreen\"></iframe><script src=\"https://truthsocial.com/embed.js\" async=\"async\"></script>",
  "width": 600,
  "height": null
}
```

This is a standard oEmbed 1.0 "rich" response — the same shape the [oEmbed spec](https://oembed.com/) defines and the same shape `astro-oembed` is built to consume generically. It returns `author_name`/`author_url` and an `<iframe>` + `embed.js` snippet for display, but **no post body text, media URLs, or timestamp** — oEmbed is a display/embed mechanism, not a data API. It cannot supply the Tombstone's captured text/media/timestamp fields on its own.

Feeding a URL for a nonexistent/malformed status ID to the same endpoint returns `404` with `{"error":"record not found"}` (see §5).

**No official documentation announces or governs this oEmbed endpoint** — it was found and verified only by direct request, not by reading any TMTG-published spec. Its behavior (fields, caching, rate limits) is not contractually guaranteed and could change without notice.

**Conclusion for Q2:** oEmbed works today for display purposes (matches the planned `astro-oembed` embed use in the results-page UI) but cannot be the source of the Tombstone's captured text/media/author/timestamp — a separate data fetch is still required for that.

---

## 3. Scraping as a fallback: legal terms and Mastodon-derived endpoints

### ToS: automated access is explicitly prohibited

Source (primary): Truth Social Terms of Service. <https://help.truthsocial.com/legal/terms-of-service/>

Relevant clauses, quoted verbatim:

- **Section 4, User Representations (item 6):** "you will not access the Service through automated or non-human means, whether through a bot, script, or otherwise"
- **Section 7, Prohibited Activities (item 9):** "engage in any automated use of the system, such as using scripts to send comments or messages, or using any data mining, robots, or similar data gathering and extraction tools"
- **Section 7, Prohibited Activities (item 22):** "use, launch, develop, or distribute any automated system, including without limitation, any spider, robot, cheat utility, scraper, or offline reader that accesses the Site"
- **Section 16, Monitoring and Restrictions (item 2):** TMTG may "take appropriate legal action against anyone who, in our sole discretion, violates the law or these Terms of Service"
- **Section 19, Term and Termination:** TMTG may "DENY ACCESS TO AND USE OF THE SERVICE... TO ANY PERSON FOR ANY REASON OR FOR NO REASON" and "TERMINATE YOUR USE OR PARTICIPATION... OR DELETE YOUR ACCOUNT AND ANY CONTENT... AT ANY TIME, WITHOUT WARNING"

The ToS contains **no mention of a developer API, data licensing, or "Truth API"** anywhere (confirmed by full-text review of the document) — that program exists only as a separate B2B offering announced via SEC filing/press release (§1), outside the consumer ToS.

`robots.txt` is present but empty — `GET https://truthsocial.com/robots.txt` returns `200 OK` with `Content-Length: 0` (checked 2026-08-24). It contains no `Disallow` rules, so it imposes no crawler-directive-level restriction. **This does not override the ToS's explicit contractual prohibition on automated access** — robots.txt and ToS are different mechanisms, and the ToS is unambiguous.

### Truth Social exposes live, undocumented, Mastodon-shaped JSON endpoints

Truth Social is built on a fork of Mastodon (confirmed by the platform's own `/api/v1/instance` response, which reports `"version":"3.4.1 (compatible; TruthSocial 1.0.0)"` — a Mastodon-convention version string). During hands-on investigation (2026-08-24, unauthenticated, standard browser User-Agent), the following Mastodon-standard endpoints responded live and unauthenticated at `truthsocial.com`:

| Endpoint | Result |
|---|---|
| `GET /api/v1/instance` | 200, standard Mastodon instance metadata (title, description, `configuration.statuses.max_characters: 3000`, etc.) |
| `GET /api/v1/accounts/lookup?acct={handle}` | 200, full Mastodon-shaped account object (see §4) |
| `GET /api/v1/accounts/{id}/statuses` | 200, array of Mastodon-shaped status objects (post text as HTML, `created_at`, `media_attachments`, `account`, etc.) |
| `GET /api/v1/statuses/{id}` | 200, single Mastodon-shaped status object — this is the endpoint that would fetch one post by ID |
| `GET /.well-known/webfinger?resource=acct:{handle}@truthsocial.com` | 200, standard WebFinger response resolving handle to ActivityPub actor URL |
| `GET /api/oembed?url={post_url}` | 200, oEmbed response (§2) |

Sample of a real status response (`GET /api/v1/statuses/117151799569745572`, trimmed):

```json
{
  "id": "117151799569745572",
  "created_at": "2026-08-24T18:03:17.927Z",
  "visibility": "public",
  "language": "en",
  "uri": "https://truthsocial.com/@realDonaldTrump/117151799569745572",
  "url": "https://truthsocial.com/@realDonaldTrump/117151799569745572",
  "content": "<p>Lots of “bluster” from Doug Ford...</p>",
  "account": { "id": "107780257626128497", "username": "realDonaldTrump", "...": "..." },
  "media_attachments": [],
  "replies_count": 1874,
  "reblogs_count": 2748,
  "favourites_count": 10... 
}
```

This confirms:
- The **canonical post URL shape** is `https://truthsocial.com/@{handle}/{numeric_status_id}` — no `/posts/` segment (contrary to what some third-party guides assume).
- Post text arrives as HTML (`content` field), same as Mastodon's own status schema (see [Mastodon's `statuses` API docs](https://docs.joinmastodon.org/methods/statuses/), the primary source for the schema Truth Social inherited).
- Unauthenticated requests are rate-limited: observed response headers included `x-ratelimit-limit: 300` with a rolling reset window of a few minutes, consistent with Mastodon's default unauthenticated rate-limit conventions.

**None of this is documented, announced, versioned, or supported by TMTG anywhere.** It is unmodified (or lightly modified) internal Mastodon plumbing that the truthsocial.com web/mobile clients themselves call. TMTG has made no commitment to keep these endpoints stable, unauthenticated, or even present — nothing prevents them from being paywalled, auth-gated, or renamed without notice, as has reportedly happened before with third-party Truth Social tooling (secondary reports, not verified first-hand here, describe periods where public read access was tightened to only a handful of high-profile accounts).

**Conclusion for Q3:** Scraping (in the broad sense of "automated, non-human access to fetch structured post data") is **technically trivial** right now — the endpoints are live, unauthenticated, fast, and return clean structured JSON, no reverse-engineering required beyond finding the URL. It is **also a direct, explicit violation of the Terms of Service** (Section 4.6, Section 7.9, Section 7.22 above), which exposes an account (if one were used) and arguably the operating entity to termination and "appropriate legal action... in our sole discretion." This is a legal-risk judgment call for the project owner, not a technical one — this report does not have the standing to declare it "safe," only to lay out exactly what the ToS says and what the endpoints actually do. oEmbed (§2) sits in a greyer, more defensible zone since Truth Social itself ships `embed.js` and an `/embed` iframe route seemingly *for* third-party embedding — but the raw `/api/v1/...` JSON endpoints used for a real Tombstone's data have no such stated third-party purpose.

---

## 4. Stable Author identifier

Confirmed hands-on: every account object returned by Truth Social's Mastodon-shaped endpoints carries a numeric `id` field distinct from the mutable `username`/`acct` (handle) fields.

Example (`GET /api/v1/accounts/lookup?acct=realDonaldTrump`):

```json
{
  "id": "107780257626128497",
  "username": "realDonaldTrump",
  "acct": "realDonaldTrump",
  "display_name": "Donald J. Trump",
  "locked": false,
  "url": "https://truthsocial.com/@realDonaldTrump",
  "...": "..."
}
```

This `id` is the Mastodon-standard immutable account identifier. Per Mastodon's own API documentation (the primary source for the software Truth Social forked): the `id` field is described as the account's permanent identifier, separate from `username`/`acct`, which are the mutable, user-changeable handle. Source: [Mastodon `accounts` API docs](https://docs.joinmastodon.org/methods/accounts/) and [Mastodon `Account` entity docs](https://docs.joinmastodon.org/entities/Account/) ("`id` — Attributes: String (cast from an integer, but not guaranteed to be a number). Description: The account id."; `username`/`acct` are documented separately as the handle, which Mastodon allows a local user to be referred to by and which is not the stable key).

This project's own CONTEXT.md already anticipates exactly this shape ("Author identity should prefer this stable ID over the handle") and Truth Social's numeric `id` satisfies it directly — it should be stored as the Author's stable key, with `username`/`acct` (and `display_name`) treated as denormalized, mutable, point-in-time display data (consistent with how the Tombstone concept already treats "author handle" as captured-at-fetch-time data, not identity).

**Not verified hands-on:** actually renaming a Truth Social account and confirming the `id` survives — this project has no test account to do that with. This is standard, well-documented Mastodon behavior, not something specific to Truth Social's fork, so it's treated here as inherited-by-construction rather than independently confirmed for this specific instance.

---

## 5. Deleted posts, private/protected accounts, and non-post URLs

### Deleted or never-existed post ID

Hands-on, confirmed: `GET /api/v1/statuses/1` (a status ID far outside any real Truth Social ID range) returns:

```
HTTP/1.1 404 Not Found
{"error":"record not found"}
```

**Important caveat:** this endpoint cannot distinguish "this post ID never existed" from "this post existed and was deleted" — both conditions produce the identical 404 response. If the project needs to tell those two cases apart in its UI copy, Truth Social's API gives it no way to do so; both must be handled as one generic "post not found" case.

### Nonexistent account

Hands-on, confirmed: `GET /api/v1/accounts/lookup?acct=thisusernamedefinitelydoesnotexist99999` returns:

```
HTTP/1.1 404 Not Found
{"errors":[{"error_code":"NOT_FOUND","error_message":"Record not found","error_field":null}],"error_message":"Record not found","error_code":"NOT_FOUND","error":"Record not found"}
```

Note this is a **differently-shaped** 404 body than the statuses endpoint's 404 above (`{"error":"..."}` vs. `{"errors":[...], "error_code":...}`) — the two endpoints are not consistent with each other. Any fetch client needs to treat "any non-2xx response" as the failure signal rather than pattern-matching a specific JSON error shape, since that shape is not documented or guaranteed stable.

### Private/protected ("locked") accounts

**Not verified hands-on** — no real protected-account test post was available during this research to confirm the exact response shape. What is confirmed from primary/first-party sources:

- Truth Social does have an account-level "Protect your Truths" privacy feature, restricting a locked account's posts to approved followers only. Source (primary, Truth Social's own Help Center): <https://help.truthsocial.com/faq/followers-following-faq/>
- The account JSON schema itself carries a `locked` boolean (`"locked":false` observed on the public test account above), matching Mastodon's own `Account` entity schema, where `locked` marks exactly this state.

What Truth Social's specific fork actually *returns* when a non-follower requests a locked account's post or status list (empty array vs. 401/403 vs. something else) was **not verified** — this needs hands-on investigation with a real protected account's post URL before the project ships deleted/private detection, since it cannot be assumed to match vanilla Mastodon's behavior exactly.

### URLs that aren't a post at all

This is not an API-level concern — Truth Social's endpoints only ever answer "does this specific status/account ID exist," not "is this arbitrary string a valid post URL." The confirmed canonical post URL shape from §3 is:

```
https://truthsocial.com/@{handle}/{numeric_status_id}
```

Any submitted URL that doesn't match this pattern (a bare profile URL, a group URL, a search URL, a non-truthsocial.com domain, etc.) should be rejected by URL-pattern validation in this project's own code *before* attempting any fetch, since there is no Truth Social endpoint that will usefully explain "this isn't a post" — it would just fail to resolve to any real ID.

**Conclusion for Q5:** Deleted-vs-never-existed posts and unknown accounts both produce clean, detectable (if inconsistent) 404s that this project can catch and turn into a "not found" error without storing a Tombstone. Non-post URLs must be caught by this project's own URL-pattern validation, not by relying on the API. Private/protected-account behavior is the one open item here that needs a real hands-on test before shipping.

---

## Recommended fetching strategy

1. **Do not build against an official API.** None exists for the single-post-lookup use case (§1). Truth API (the new TMTG licensing product) is the wrong shape and the wrong customer tier for this project regardless of budget.

2. **Validate the URL client-side first**, against the canonical shape confirmed in §3: `https://truthsocial.com/@{handle}/{numeric_status_id}`. Reject anything else immediately, before any network call, per §5.

3. **Use the undocumented Mastodon-shaped JSON endpoint (`GET /api/v1/statuses/{id}`) as the actual Tombstone data source** — it is the only source found (documented or not) that returns the post's text, media, author, and timestamp in one response. Extract the numeric status ID by parsing it out of the validated URL. This is the same category of endpoint the official Truth Social web/mobile clients themselves use.
   - **This is knowingly not sanctioned.** It directly falls inside the ToS's automated-access prohibitions quoted in §3. This report cannot make that risk acceptable on the project's behalf — flag it to whoever owns legal/product risk for this project before relying on it in production, especially for a public-facing tool that will make many requests per submitted URL.
   - Build the fetch as a thin, isolated adapter (one function/module) specifically so it can be swapped out fast if TMTG changes, rate-limits, or paywalls the endpoint — treat it as unstable-by-nature, not as a dependency to lean on structurally.
   - Respect the observed rate limit (`x-ratelimit-limit: 300`, short rolling window) and back off on 429/403 rather than retrying aggressively — both to avoid disruption to this project and to avoid behavior that looks more clearly like the "automated system"/"data mining" conduct the ToS singles out.
   - Treat every non-2xx response as "could not fetch" and map it to the site's existing "show an error, store nothing" path — don't pattern-match specific error-body shapes, since §5 already found them to be inconsistent between endpoints and not contractually stable.

4. **Use the oEmbed endpoint (`GET /api/oembed?url=...`) for the results-page display embed**, matching the planned `astro-oembed` integration (§2). This is a better fit for that specific job than the JSON status endpoint: it returns exactly the `<iframe>`+`embed.js` snippet `astro-oembed` expects, and — unlike the raw JSON endpoints — Truth Social visibly ships infrastructure (`embed.js`, an `/embed` iframe route) that only makes sense if third-party embedding is an intended, sanctioned use, which puts it on firmer ground than the JSON scrape even though neither is formally documented.

5. **Store the numeric account `id` as the Author's stable identifier** (§4), not the handle — this matches CONTEXT.md's existing Author-identity guidance and is a direct, confirmed field on every account/status response.

6. **Before shipping deleted/private detection, do one more hands-on round**: find or create a real Truth Social account with "Protect your Truths" enabled, get one of its post URLs, and confirm exactly what `/api/v1/statuses/{id}` returns for a non-follower request (§5's one open item). Everything else needed to detect deleted posts, unknown accounts, and non-post URLs is already confirmed above.

7. **Revisit this research periodically.** Every finding under §2, §3, §4, and §5 (with the single exception of the ToS text and the Truth API/SEC filing in §1) rests on undocumented, unversioned behavior observed on one date (2026-08-24) with no contractual guarantee of stability. Treat this document as a snapshot, not a spec.
