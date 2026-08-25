# Pants on Fire

An AI-powered fact-checking site: given a URL to a social media post, it runs the post's text through a panel of AI providers to judge its truthfulness and other qualities, tracking results over time per post and per author.

## Language

**Post**:
A single piece of content on a source platform (a tweet, a Truth Social post) identified by its canonical URL. The unit this system fact-checks.
_Avoid_: Tweet, item, submission (unless specifically talking about the act of a user submitting a URL)

**Platform**:
The social network a Post originates from (X/Twitter, Truth Social). Determines how a Post's Embed is retrieved and how its URL is recognized/canonicalized.
_Avoid_: Source, network

**Tombstone**:
The record of a Post's content, paired with its Embed for visual cross-check. The Tombstone's text is auto-populated for whichever visitor first submits the Post's URL, extracted from the same oEmbed payload used to build the Embed, then reviewed and optionally edited by that visitor before it's saved — not a separate server-side fetch or scrape of the Post, which remains prohibited by both Platforms' terms (see the closed X/Twitter and Truth Social fetching-research tickets). Because the text starts out identical to the Embed's source data, the Embed's role as a visual cross-check is to catch the visitor's edit diverging from the original, not to catch a mistyped manual paste. Immutable once the first submission creates it; a Refresh re-extracts and re-fills a fresh version rather than fetching an update. See the closed "Prototype the paste-with-embed submission UI" ticket (#9).
_Avoid_: Snapshot, capture (as a noun), metadata (too generic — Tombstone is the specific record)

**Embed**:
The Platform's own rendering of a Post, retrieved via its oEmbed endpoint (keyless, unauthenticated, and — unlike fetching the Post's full content via API or scraping — permitted by both Platforms' terms). The same oEmbed payload is also the source of the Tombstone's auto-filled text (see Tombstone) and of whatever Author identity fields (name, handle, profile URL) the Platform's oEmbed response exposes. Shown alongside the Tombstone's text so a reader can visually check a visitor's edits didn't diverge from the source; the site performs no automated match verification.
_Avoid_: Widget, iframe (implementation detail of how an Embed is rendered)

**Author**:
The account that published a Post on its Platform, identified by their Platform handle — neither X/Twitter's nor Truth Social's Embed exposes a stable numeric ID, only a display name and a handle-embedded profile URL, confirmed identical on both. A handle change therefore splits an Author's history; a Platform added later may expose a stable ID and would be handled per-Platform if so. Tracked as an entity in its own right, separate from any single Post's cached page, so a TrustScore can accumulate across every Post attributed to them.
_Avoid_: User, poster (User is reserved for this site's own visitors, a different concept)

**Panel**:
The set of AI Providers consulted to fact-check a given Post. Exists so no single AI's judgment stands alone.
_Avoid_: Ensemble, committee

**Provider**:
A single AI service capable of producing an Opinion on a Post. The v1 Panel runs entirely on providers with an ongoing free API tier (Groq, Google Gemini, Mistral AI) — Anthropic, OpenAI, and xAI are deliberately excluded from v1 (no free tier, and no viable way to let a visitor cover their own cost — see the closed "Decide how visitors access premium Providers" ticket). New Providers can join the Panel without redesigning how a FactCheck works.
_Avoid_: Model, vendor, engine

**Opinion**:
One Provider's assessment of a Post: its Verdict, its Tone, and its reasoning (a short explanation plus one or more Supporting Quotes), produced for a specific FactCheck by following the Rubric. Reading level and grammar are computed by the site itself, not judged by any Provider, so they are not part of an Opinion.
_Avoid_: Result, response, rating

**Verdict**:
The truthfulness/accuracy judgment itself — the primary question this system answers. Represented as one of six labels (`True / Mostly True / Mixed / Mostly False / False / Unverifiable`) paired with a continuous 0–100 truthfulness-intensity number — the intensity behind the label, not the Provider's self-reported confidence in its own judgment — null when the label is `Unverifiable`. A Verdict belongs to an Opinion (one Provider's judgment). A FactCheck never blends its Opinions' Verdicts into one combined number: all Providers' Verdicts are shown side by side, so no single AI's judgment stands in for the others. See the closed "Design the shared Rubric all Providers use to form an Opinion" ticket (#6).
_Avoid_: Confidence (a different, not-yet-modeled concept — a Provider's certainty in its own Verdict, distinct from the truthfulness-intensity number), Score, rating

**Tone**:
A Provider's categorical judgment of a Post's rhetorical delivery — one of `neutral / persuasive / emotional / inflammatory / satirical-or-sarcastic` — part of an Opinion, produced by following the Rubric. Distinct from bias/political-framing labeling, which was considered and ruled out of scope for this effort (see Out of scope).
_Avoid_: Sentiment, mood, bias (a related but separate, out-of-scope concept)

**Supporting Quote**:
A verbatim span from a Post's Tombstone text, required as part of an Opinion's reasoning: every Verdict other than `Unverifiable` must be backed by at least one Supporting Quote that is an exact substring of the Tombstone text. Self-citation to the source text — no Provider has access to external sources, since none is given live web search or grounding (see Rubric).
_Avoid_: Citation (implies an external source; none exist here), evidence

**Rubric**:
The shared set of instructions every Provider is given to form an Opinion, so Opinions stay comparable across Providers instead of each one grading on its own scale. Fixes the Verdict/Tone/reasoning schema each Provider must return via its own structured-output mechanism, and forbids any Provider from using live web search or grounding — every Opinion is formed from the Provider's training knowledge plus the Tombstone text alone. Authored as a version-controlled file in this repo, changed via normal PR/code review — no admin UI or DB-editable version for v1. Exactly one Rubric is in force at a time; every Opinion records which version produced it, so historical FactChecks stay interpretable if the Rubric changes later. See the closed "Design the shared Rubric all Providers use to form an Opinion" ticket (#6).
_Avoid_: Prompt (Prompt is the implementation detail; Rubric is the durable domain concept the prompt encodes)

**FactCheck**:
One run of the Panel against a Post: the full set of Opinions gathered together at a point in time. A Post accumulates FactChecks over time as it's refreshed — a Refresh never discards prior FactChecks, so a Post's full FactCheck history stays available (e.g. to show how Verdicts shifted).
_Avoid_: Analysis, review, check (as a noun on its own)

**Refresh**:
A user-triggered request to re-extract the Post's text and run a new FactCheck against it, rather than serving the Cache. Adds a new FactCheck to the Post's history and replaces the Tombstone's text with the fresh extraction; the "current" FactCheck is simply the most recent one.

**Cache**:
The stored, rendered results page for a Post, served on any request for a URL that already has one instead of extracting the text again. Keyed by the Post's URL alone: whichever visitor's submission created the Tombstone is what every later visitor sees, until a Refresh replaces it. Distinct from the Author Index — the Cache holds a Post's full results; the index holds only what TrustScore aggregation needs.
_Avoid_: Store, database (the Cache is not a queryable relational store — see the Author Index)

**TrustScore**:
An Author's cumulative trust/untrust standing, on the same 0–100 scale as a Verdict's truthfulness intensity. Computed on read (not precomputed) as an equally-weighted, exponentially decayed average of one sample per FactCheck across every Post the Author has — each sample being that FactCheck's 3 Opinions' truthfulness-intensity numbers averaged internally (never displayed, so this doesn't conflict with "no blended Verdict, ever"); a FactCheck where every Provider returned `Unverifiable` contributes no sample at all. Not shown until an Author has at least 3 samples. Decay is keyed on when a FactCheck completed, not when the underlying Post was originally published — neither Platform's oEmbed response (nor the oEmbed spec itself) exposes a post's publish date, so this is a known limitation: TrustScore reflects recency of assessment, not recency of authorship, and a Refresh of an old Post counts as a fresh sample. See the closed "Design the TrustScore aggregation algorithm & Author index" ticket (#7).
_Avoid_: Reputation, credibility score

**Author Index**:
The structure that answers "every Post by this Author" and holds what TrustScore needs, distinct from the URL-keyed Cache. An Author record (keyed on Platform + handle) holds a nullable `previousHandle` pointer, reserved but unused in v1, so a future direct-DB fix can link two Author records after a handle change without a schema migration — no merge tooling is built. Each Author also has one sample row per FactCheck (not per Post, since a Refreshed Post adds further rows over time) holding a Post reference, the FactCheck's completion timestamp, and its averaged truthfulness-intensity number; written synchronously in the same operation that completes a FactCheck, so the index never drifts from the Cache. See the closed "Design the TrustScore aggregation algorithm & Author index" ticket (#7).
_Avoid_: Author table (implies a single flat table; this is a record plus a separate per-FactCheck row set)
