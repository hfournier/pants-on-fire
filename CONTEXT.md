# Pants on Fire

An AI-powered fact-checking site: given a URL to a social media post and its pasted-in text, it runs the post through a panel of AI providers to judge its truthfulness and other qualities, tracking results over time per post and per author.

## Language

**Post**:
A single piece of content on a source platform (a tweet, a Truth Social post) identified by its canonical URL. The unit this system fact-checks.
_Avoid_: Tweet, item, submission (unless specifically talking about the act of a user submitting a URL)

**Platform**:
The social network a Post originates from (X/Twitter, Truth Social). Determines how a Post's Embed is retrieved and how its URL is recognized/canonicalized.
_Avoid_: Source, network

**Tombstone**:
The record of a Post's content, paired with its Embed for visual cross-check. The Tombstone's text is supplied by whichever visitor first submits the Post's URL — pasted by hand, not fetched server-side — since neither Platform can be fetched or scraped without violating its API terms or ToS (see the closed X/Twitter and Truth Social fetching-research tickets). Immutable once the first submission creates it; a Refresh replaces it with a freshly pasted version rather than fetching an update.
_Avoid_: Snapshot, capture (as a noun), metadata (too generic — Tombstone is the specific record)

**Embed**:
The Platform's own rendering of a Post, retrieved via its oEmbed endpoint (keyless, unauthenticated, and — unlike fetching the Post's text — permitted by both Platforms' terms). Shown alongside the Tombstone's pasted text so a reader can visually check the two match; the site performs no automated match verification. Also the source of whatever Author identity fields (name, handle, profile URL) the Platform's oEmbed response exposes.
_Avoid_: Widget, iframe (implementation detail of how an Embed is rendered)

**Author**:
The account that published a Post on its Platform, identified by whatever the Platform's Embed exposes (a stable numeric ID where available, otherwise the handle). Tracked as an entity in its own right, separate from any single Post's cached page, so a TrustScore can accumulate across every Post attributed to them.
_Avoid_: User, poster (User is reserved for this site's own visitors, a different concept)

**Panel**:
The set of AI Providers consulted to fact-check a given Post. Exists so no single AI's judgment stands alone.
_Avoid_: Ensemble, committee

**Provider**:
A single AI service capable of producing an Opinion on a Post (e.g. Anthropic, OpenAI, xAI). New Providers can join the Panel without redesigning how a FactCheck works.
_Avoid_: Model, vendor, engine

**Opinion**:
One Provider's assessment of a Post: its Verdict plus the secondary metrics (tone, reading level, grammar, etc.) and reasoning, produced for a specific FactCheck by following the Rubric.
_Avoid_: Result, response, rating

**Verdict**:
The truthfulness/accuracy judgment itself — the primary question this system answers. A Verdict belongs to an Opinion (one Provider's judgment). A FactCheck never blends its Opinions' Verdicts into one combined number: all Providers' Verdicts are shown side by side, so no single AI's judgment stands in for the others.
_Avoid_: Score (Score is reserved for the secondary numeric metrics), rating

**Rubric**:
The shared set of instructions every Provider is given to form an Opinion, so Opinions stay comparable across Providers instead of each one grading on its own scale. Exactly one Rubric is in force at a time; how it's authored and versioned is still open.
_Avoid_: Prompt (Prompt is the implementation detail; Rubric is the durable domain concept the prompt encodes)

**FactCheck**:
One run of the Panel against a Post: the full set of Opinions gathered together at a point in time. A Post accumulates FactChecks over time as it's refreshed — a Refresh never discards prior FactChecks, so a Post's full FactCheck history stays available (e.g. to show how Verdicts shifted).
_Avoid_: Analysis, review, check (as a noun on its own)

**Refresh**:
A user-triggered request to paste the Post's text again and run a new FactCheck against it, rather than serving the Cache. Adds a new FactCheck to the Post's history and replaces the Tombstone's text with the fresh paste; the "current" FactCheck is simply the most recent one.

**Cache**:
The stored, rendered results page for a Post, served on any request for a URL that already has one instead of prompting for a paste again. Keyed by the Post's URL alone: whichever visitor's paste created the Tombstone is what every later visitor sees, until a Refresh replaces it. Distinct from the Author index — the Cache holds a Post's full results; the index holds only what TrustScore aggregation needs.
_Avoid_: Store, database (the Cache is not a queryable relational store — see the Author index)

**TrustScore**:
An Author's cumulative trust/untrust standing, derived directly from the individual Opinions across every FactCheck on all of their tracked Posts — never from a blended per-Post Verdict, since none is ever computed. Computing it requires a structured index across Posts by Author (the Cache alone, being keyed by URL, can't answer "every Post by this Author"). The exact aggregation (weighting, decay over time, minimum sample size) and the index's shape are still open.
_Avoid_: Reputation, credibility score

## Open questions

- **How is the Rubric authored/versioned?** Needs a decision ticket.
- **How does TrustScore aggregate individual Opinions into one standing, and what does the Author index that supports it look like?** Weighting, decay over time, minimum sample size before it's meaningful; the index's schema and how it stays consistent with the Cache. Needs a decision ticket, blocked on the Rubric ticket settling how a Verdict is represented (categorical vs. numeric, etc.).
- **What identity does an Author resolve to when a Platform's Embed doesn't expose a stable ID?** Confirmed available from X's oEmbed only as a handle-based profile URL, not a stable numeric ID; unconfirmed for Truth Social. Needs a research ticket.
