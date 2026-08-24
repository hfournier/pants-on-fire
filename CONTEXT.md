# Pants on Fire

An AI-powered fact-checking site: given a URL to a social media post, it captures the post and runs it through a panel of AI providers to judge its truthfulness and other qualities, tracking results over time per post and per author.

## Language

**Post**:
A single piece of content on a source platform (a tweet, a Truth Social post) identified by its canonical URL. The unit this system fact-checks.
_Avoid_: Tweet, item, submission (unless specifically talking about the act of a user submitting a URL)

**Platform**:
The social network a Post originates from (X/Twitter, Truth Social). Determines how a Post is fetched and how its URL is recognized/canonicalized.
_Avoid_: Source, network

**Tombstone**:
The point-in-time capture of a Post's content and metadata, taken when it was fetched — text, media references, author handle, posted-at timestamp, and similar. A Tombstone is immutable once captured: it records what the Post looked like at that moment, independent of whether the live Post later changes or disappears.
_Avoid_: Snapshot, capture (as a noun), metadata (too generic — Tombstone is the specific record)

**Author**:
The account that published a Post on its Platform. Tracked as an entity in its own right so a TrustScore can accumulate across every Post attributed to them.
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
A user-triggered request to run a new FactCheck against a Post that already has one, rather than serving the stored result. Adds a new FactCheck to the Post's history; the "current" FactCheck is simply the most recent one.

**TrustScore**:
An Author's cumulative trust/untrust standing, derived directly from the individual Opinions across every FactCheck on all of their tracked Posts — never from a blended per-Post Verdict, since none is ever computed. The exact aggregation (weighting, decay over time, minimum sample size) is still open.
_Avoid_: Reputation, credibility score

## Open questions

- **How is the Rubric authored/versioned?** Needs a decision ticket.
- **How does TrustScore aggregate individual Opinions into one standing?** Weighting, decay over time, minimum sample size before it's meaningful. Needs a decision ticket, blocked on the Rubric ticket settling how a Verdict is represented (categorical vs. numeric, etc.).
