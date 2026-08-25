# Research: Astro Server Islands on the Netlify adapter

Ticket: [#18](https://github.com/hfournier/pants-on-fire/issues/18) — confirms/refutes an assumption made in [#16](https://github.com/hfournier/pants-on-fire/issues/16) ("Design Provider-panel integration architecture"), which specified each of the 3 AI Provider calls per fact-check renders as its own Astro Server Island, each assumed to get its own separate synchronous Netlify Function invocation with its own ~55s execution budget (inside Netlify's 60s sync ceiling).

Date: 2026-08-25. Sources are Astro's and Netlify's own docs plus the relevant GitHub issues; forum posts are called out explicitly as non-authoritative where used.

## 1. Does Server Islands work on `@astrojs/netlify` in production? Version requirements / caveats?

**Yes, with a stable feature set and a known-fixed caveat.**

- Server Islands shipped **experimental in Astro 4.12** (July 2024, [Astro 4.12 blog post](https://astro.build/blog/astro-4120/)) and became **stable (non-experimental) in Astro 5.0** (Dec 2024, [Astro 5.0 blog post](https://astro.build/blog/astro-5/)).
- `@astrojs/netlify` added Server-Islands-aware runtime support starting at **6.0.0** (published 2024-12-03 per npm registry, coinciding with Astro 5.0's release). Current latest is **8.2.4** (npm, checked 2026-08-25). The Astro Netlify adapter docs ([docs.astro.build/en/guides/integrations-guide/netlify/](https://docs.astro.build/en/guides/integrations-guide/netlify/)) state plainly: "This adapter allows Astro to deploy your on-demand rendered routes and features to Netlify, including server islands, actions, and sessions." No separate opt-in flag is documented — it works automatically once the adapter is installed and the route/page is server-rendered.
- **Requirement**: Server Islands only work on pages that are **on-demand rendered** (`output: 'server'`, or `output: 'hybrid'`/per-page `export const prerender = false` in older Astro). A fully static (`output: 'static'`) site does not get working islands from the Netlify adapter — see caveat below. This repo's current `astro.config.mjs` has no `output` or adapter configured yet (defaults to static, no `@astrojs/netlify` installed), so both need to be added before islands will work at all.
- **Known, now-fixed caveat**: [withastro/astro#13277](https://github.com/withastro/astro/issues/13277), "Server Island not working with adapter and output:'static'" — reported Feb 2025, **closed 2025-02-21**. The bug was specific to `output: 'static'` builds using the Netlify adapter only for extra Netlify services (e.g. Image CDN); the Node adapter was reportedly unaffected in the same static config. Since this project will need `output: 'server'` anyway (each fact-check page needs on-demand rendering to trigger provider calls), this bug's scope does not apply to the planned setup, but it's a good sign to pin a recent `@astrojs/netlify` version and explicitly set `output: 'server'`.
- No other unsupported-configuration warnings were found in Astro's or Netlify's current docs for the server + Netlify adapter combination.

## 2. Does each island get its own Netlify Function invocation/budget, or do they share the parent request's budget?

**Best available answer: each island gets its own invocation and thus its own execution-time budget — but this is inferred from how the pieces are documented to work individually, not from one explicit sentence in either vendor's docs that says so outright. Flagging this as a residual risk per the instructions below.**

What is directly documented:

- Astro's Server Islands docs ([docs.astro.build/en/guides/server-islands/](https://docs.astro.build/en/guides/server-islands/)) describe the mechanism as: the static shell ships with a placeholder + a small script per `server:defer` component; on page load, that script **fetches the deferred component from a dedicated `/_server-islands/...` endpoint** as its own network request, and "a slower island won't delay the rest of your personalized content from being available" — each island is "loaded independently from the rest." This describes N separate HTTP requests for N islands on a page (one per island, distinct from the request that served the shell).
- On the Netlify side, `@astrojs/netlify` bundles the SSR entry (all on-demand routes, including the `/_server-islands/` endpoint) into a **single Netlify Function's code** rather than generating a dedicated function per island or per route — confirmed by a code change in the adapter, [withastro/astro#13576](https://github.com/withastro/astro/pull/13576) ("extract shared logic for server island loading into a function and only include it once"), which only makes sense if all islands share one function's *bundle*.
- Netlify's Functions docs ([docs.netlify.com/build/functions/configuration/](https://docs.netlify.com/build/functions/configuration/)) list the **synchronous execution limit as 60 seconds, and explicitly non-configurable** ("Configurable?: No") — matching the 60s ceiling ticket #16 assumed. (Note: older Netlify forum threads reference a legacy 10s default / 26s Pro-tier timeout; that appears to be a previous-generation Functions runtime. The *current* official docs page states a flat 60s sync limit with no plan tiering, so #16's "~55s budget inside a 60s ceiling" figure is consistent with current Netlify docs.)

**The gap**: "one function's bundled code" is not the same thing as "one function invocation." Netlify Functions (like the AWS Lambda they run on) are invoked per inbound HTTP request — each request is dispatched to an available execution environment and gets a fresh timeout clock, regardless of whether the code being run is shared across many routes. Since each server island is fetched as its own distinct HTTP request (to `/_server-islands/<island>?props=...`), the strong inference is that each one is its own invocation with its own fresh 60s budget — the parent page's shell request finishes and returns *before* any island fetch even begins (island fetches are kicked off by a script in the already-delivered HTML), so there is no shared "parent request" whose clock could be split across islands in the first place.

However, **neither Astro's docs nor Netlify's docs contain a single explicit sentence confirming "each server island request is billed/timed as an independent Netlify Function invocation."** This was searched for directly (Astro Server Islands docs, Astro Netlify adapter docs, Netlify Functions overview/configuration/API reference docs) and not found stated in those terms. The conclusion above is a reasonable and well-supported inference from (a) how Astro documents the island-fetch mechanism as separate HTTP requests, and (b) how Netlify Functions/Lambda invocations are documented to work in general (request-scoped execution) — but it is inference, not a direct quote answering the exact question asked.

**Residual risk**: recommend a cheap empirical check before leaning further on this architecture — deploy a minimal page with 2-3 `server:defer` islands where each island's server-side code sleeps for e.g. 50 seconds, deploy it to Netlify, and confirm all islands resolve successfully in parallel rather than the page or later islands timing out. This would convert the inference above into a verified fact at low cost, and is a natural task for whoever picks up initial Netlify deployment setup (not done as part of this research ticket, which was scoped to docs research).

## 3. Anything suggesting islands are a poor fit for "wait on a slow external API call per island," or relevant concurrency/cold-start/connection-limit caveats?

**No direct red flags for this project's shape (3 islands, each one slow external API call), but a few adjacent points worth noting:**

- Astro's own guidance on when *not* to use Server Islands ([astro.build/blog/future-of-astro-server-islands/](https://astro.build/blog/future-of-astro-server-islands/) and docs) is about content ratio, not latency: "Some pages may require so much dynamic content that it still makes sense to render the entire page on the server" (i.e., don't use islands when *most* of the page is dynamic — better to just SSR the whole page) and "Other sites may still wish to fetch dynamic content as JSON from API endpoints instead" (i.e., islands are one option among several for personalized/dynamic content, not mandatory). Neither of these is a latency-based warning — this project's shell (Tombstone + Embed) is static/fast while exactly 3 islands are dynamic, which is the shape islands were designed for, not the "high ratio of dynamic to static" case they warn against.
- No latency ceiling, connection-limit, or "don't use for slow calls" warning was found in Astro's or Netlify's docs specifically about Server Islands. The general Netlify sync-function 60s ceiling (see Q2) is the operative constraint, same as it would be for any Netlify Function-backed request.
- **Concurrency**: Netlify Functions run on AWS Lambda under the hood. AWS Lambda's default account-level concurrency ceiling is 1,000 simultaneous executions per region (general AWS Lambda docs, not Netlify-specific — I could not find a Netlify-published concurrency-limit page for Functions despite searching Netlify's Functions overview, configuration, API reference, and usage/billing docs). At 3 concurrent island invocations per page view, this is nowhere near a meaningful constraint unless traffic reaches very high concurrent-visitor volumes, at which point it would apply equally to any Netlify Functions-based architecture, not something specific to the islands approach.
- **Browser-side parallelism**: each island's fetch is initiated independently by its own inlined script per Astro's docs, so a page with 3 islands is expected to issue 3 concurrent `fetch()` calls to `/_server-islands/...`. Modern browsers over HTTP/2 (Netlify's default for its CDN/edge) do not meaningfully limit concurrent requests to the same origin the way legacy HTTP/1.1's ~6-connection cap did, so 3 parallel island requests is not a browser-side bottleneck.
- **Cold starts**: no islands-specific cold-start guidance found. Ordinary Lambda cold-start behavior (typically low hundreds of ms to a couple seconds for small Node bundles) would apply per invocation as it would to any Netlify Function; nothing in the docs suggests server islands trigger it more or less than a normal SSR request.

## Summary for the map / ticket #16

**The core assumption in #16 — 3 islands, each its own synchronous Netlify Function invocation, each with its own ~55s budget inside Netlify's documented 60s sync ceiling — is well-supported by current Astro and Netlify docs and is NOT contradicted by anything found.** The one gap is that no single doc sentence explicitly states "each island fetch is a separate, independently-timed invocation" — that's inferred from how island fetches are documented as separate HTTP requests, combined with how Netlify/Lambda invocations are documented to work in general. Recommend the empirical smoke test described in Q2 once initial Netlify deployment is stood up, but nothing here rises to "reopen #16."

One real, actionable finding: this repo does not yet have `@astrojs/netlify` installed or `output: 'server'` configured (`astro.config.mjs` is currently a bare static config) — that setup work, plus pinning a recent adapter version (8.x), is a prerequisite before any of this can be verified in practice, separate from the architecture question #16 raised.

### Sources

- https://docs.astro.build/en/guides/server-islands/
- https://astro.build/blog/astro-4120/
- https://astro.build/blog/astro-5/
- https://astro.build/blog/future-of-astro-server-islands/
- https://docs.astro.build/en/guides/integrations-guide/netlify/
- https://docs.netlify.com/build/functions/overview/
- https://docs.netlify.com/build/functions/configuration/
- https://docs.netlify.com/build/functions/api/
- https://docs.netlify.com/build/functions/usage-and-billing/
- https://developers.netlify.com/guides/how-astros-server-islands-deliver-progressive-rendering-for-your-sites/
- https://github.com/withastro/astro/issues/13277 (closed 2025-02-21)
- https://github.com/withastro/astro/pull/13576
- npm registry: `@astrojs/netlify` version/time metadata (6.0.0 published 2024-12-03; latest 8.2.4 as of 2026-08-25)
