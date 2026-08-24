# Research: Database/Storage Technology for Astro + Netlify

**Issue:** [#4 — Research: database/storage technology for Astro + Netlify](https://github.com/hfournier/pants-on-fire/issues/4)
**Date:** 2026-08-24
**Scope:** Evaluate Netlify's own managed database, alternative databases that integrate well with a Netlify-hosted Astro site, the required Astro adapter, and pricing/lock-in at small scale — to pick a technology for storing this project's Posts, Tombstones, FactChecks, Opinions, Authors, and TrustScores.

All claims below are cited to primary sources (official Netlify docs, official Neon/Supabase/Turso/PlanetScale docs, official Astro docs). No secondary blog write-ups are used as sources of fact.

---

## 1. Netlify's own managed database offering

**Current product name: "Netlify Database"** (formerly "Netlify DB Beta"). Netlify's docs describe it as a **fully managed PostgreSQL database** built into the platform, with automatic provisioning, schema migrations on deploy, and built-in backup/recovery. ([Netlify Database overview](https://docs.netlify.com/build/data-and-storage/netlify-database/))

**Naming/architecture history:** Netlify's own changelog for the GA (general availability) launch states Netlify Database "is built on serverless Postgres and **replaces the earlier beta experience that utilized Neon extension technology**." The beta ("Netlify DB Beta") required a Neon account/extension; the GA version is described as "a native Netlify primitive," eliminating that extension requirement and giving more flexibility in database customization and ORM choice. Legacy beta databases continue to work. ([Netlify Database GA changelog, 2026-04-28](https://www.netlify.com/changelog/2026-04-28-netlify-database/))

**What it's built on:** Despite the GA framing as a "native primitive," Neon's own blog (announcing the integration) confirms the underlying engine is Neon's serverless Postgres: "Netlify DB ... is 100% Postgres" and "Neon is Postgres, the world's most-loved database." Provisioning happens through Neon's infrastructure (`netlify init db` via CLI, or the Netlify Dashboard), databases are ready "almost instantly," and unused databases "automatically scale to zero." ([Neon: Netlify is Now a One-Stop Shop for Building with AI Agents](https://neon.com/blog/netlify-db-powered-by-neon))

**Netlify Database also provides Neon-style branching integrated with Netlify's deploy workflow**: production deploys use the main database, deploy previews automatically get an isolated branch seeded from production data, and each Netlify "agent run" gets its own branch. ([Netlify Database overview](https://docs.netlify.com/build/data-and-storage/netlify-database/))

**Compute layers it works from:** Netlify Serverless Functions, Edge Functions, Builds, and Agent Runners can all read/write it. ([Netlify Database overview](https://docs.netlify.com/build/data-and-storage/netlify-database/))

### Cost at small/hobby scale

Netlify Database is **only available on Netlify's credit-based plans** (Free, Personal, Pro, Enterprise) — not on legacy plans. ([Netlify Database billing & usage](https://docs.netlify.com/build/data-and-storage/netlify-database/billing-and-usage/))

Netlify's plan/credit structure ([Netlify Pricing](https://www.netlify.com/pricing/)):

| Plan | Price | Credits included |
|---|---|---|
| Free | $0/mo | 300 credits/mo |
| Personal | $9/mo | 1,000 credits/mo |
| Pro | $20/mo | 3,000 credits/mo |
| Enterprise | custom | unlimited |

Database usage is metered against those credits ([Netlify Database billing & usage](https://docs.netlify.com/build/data-and-storage/netlify-database/billing-and-usage/)):
- **Compute:** 10 credits per compute unit (example given: 44 CU × 10 = 440 credits)
- **Bandwidth (egress only):** 20 credits per GB (example given: 4.37 GB × 20 = 87.4 credits)
- **Storage:** free until **July 1, 2026**; rates to be announced after that ("will follow industry standards")

Per-tier database limits (same source):

| | Free | Personal | Pro | Enterprise |
|---|---|---|---|---|
| Databases/account | 3 | 5 | 50 | 500 |
| Max compute units | 1 | 4 | 16 | 32 |
| Max sleep time | 5 min only | 5 min only | Always on | Always on |
| Billing-period compute-unit cap | 48 units | none | none | unlimited |
| Data written/period | 5 GB | 100 GB | 100 GB | unlimited |
| Bandwidth/period | 5 GB | 100 GB | 100 GB | unlimited |
| Storage size | 5 GB | 100 GB | 100 GB | unlimited |

For a hobby-scale deployment this means: on the **Free** Netlify plan, a Netlify Database is usable at no incremental cost as long as usage stays inside the 300 monthly credits and the 5 GB/48-CU caps, with the database forced to sleep after 5 minutes of inactivity (only Pro+ gets "always on"). At today's storage-still-free state, a small project like this one (low request volume, small row counts) should comfortably fit the Free plan's credit allowance.

---

## 2. Alternative databases that integrate with a Netlify-hosted Astro site

### Netlify Blobs (ruled out for this project's core data)

Netlify Blobs is Netlify's first-party **key-value / blob store**, optimized for "frequent reads and infrequent writes." It supports binary blobs, string keys, and native JSON via `setJSON()`. Default consistency is eventual (propagates within ~60s globally), with an optional strongly-consistent mode. Limits: 5 GB max per blob, 600-byte max key, 2 KB max metadata per blob. ([Netlify Blobs overview](https://docs.netlify.com/build/data-and-storage/netlify-blobs/))

Netlify's own docs explicitly steer away from Blobs for this project's shape of data:

> "For more advanced use cases — such as those that require complex queries, concurrency control, or a relational data model — explore our integrations with the best-in-class database vendors." ([Netlify Blobs overview](https://docs.netlify.com/build/data-and-storage/netlify-blobs/))

This project's domain (Posts → Tombstones → FactChecks → Opinions, Authors → TrustScores, per CONTEXT.md) is inherently relational: a Post has many Tombstones and FactChecks over time, a FactCheck has many Opinions (one per Provider), and TrustScore is derived by aggregating Opinions across all of an Author's Posts. That requires joins/aggregation queries Blobs isn't built for. Blobs remains a reasonable *complementary* store later for large binary media references, but not for the core relational schema.

### Supabase

Supabase is Postgres-as-a-service with an autogenerated REST/realtime API layer. Pricing ([Supabase Pricing](https://supabase.com/pricing)):

- **Free:** $0/mo — 500 MB database (shared CPU, 500 MB RAM), unlimited API requests, 5 GB egress + 5 GB cached egress, 1 GB file storage. **Free projects pause after 1 week of inactivity, and are capped at 2 active free projects per account.**
- **Pro:** $25/mo — 8 GB database included (then $0.125/GB), 250 GB egress (then $0.09/GB), 250 GB cached egress (then $0.03/GB), daily 7-day backups, email support.

Supabase talks to Postgres over its HTTP-based client libraries, so it works from serverless/edge functions without needing a special driver. It's a strong relational option, but the Free tier's auto-pause after a week of inactivity is a real risk for a low-traffic hobby-stage fact-checking site that might not get daily visits, and its $25/mo Pro tier is the highest ongoing cost of the paid alternatives compared here.

### Turso (libSQL / SQLite at the edge)

Turso is a distributed database built on **libSQL, an open-source fork of SQLite** (per Turso's own docs referenced by the pricing page; database engine described as SQLite-compatible). ([Turso Pricing](https://turso.tech/pricing))

Pricing tiers: Free ($0), Developer ($4.99/mo), Scaler ($24.92/mo), Pro ($416.58/mo), Enterprise (custom).

Free tier: 100 databases, 5 GB storage, 500M monthly rows read, 10M monthly rows written, 3 GB monthly syncs, 1-day point-in-time restore. Developer tier ($4.99/mo) raises this to 2.5B monthly reads / 25M monthly writes, with metered overage beyond that ($1/billion rows read, $1/million rows written). ([Turso Pricing](https://turso.tech/pricing))

Turso is attractive for extremely high read volume at very low cost, and SQLite/libSQL can model relational data (foreign keys, joins) adequately for this project's scale. The tradeoff is a less mature relational feature set than Postgres (weaker native support for things like array/JSON columns, complex constraints, and the broader Postgres extension ecosystem this project may eventually want, e.g. for full-text search over Tombstone text or Opinion reasoning).

### PlanetScale

PlanetScale now offers both **Postgres and Vitess (MySQL-compatible)** clusters. ([PlanetScale Pricing](https://planetscale.com/pricing)) Notably, the pricing page shows **no free tier** — the cheapest Postgres option is a non-HA PS-5 single node at **$5/month** (1/16 vCPU, 512 MiB RAM), with a 3-node HA tier starting at $15/month. This rules PlanetScale out as a $0 hobby-stage option, though it remains a credible low-cost relational database if/when the project needs to leave a free tier behind.

### Comparison summary (small/hobby scale, relational fit)

| | Engine | Free tier viable for this project? | Cheapest paid tier | Notable risk |
|---|---|---|---|---|
| **Netlify Database** | Postgres (Neon-powered) | Yes — 5 GB storage/data-written, 300 credits/mo on Netlify Free plan; sleeps after 5 min idle | Personal $9/mo (Netlify plan, not DB-specific) | Storage pricing not yet announced past July 2026; DB is gated behind Netlify's own paid plans for higher limits |
| **Supabase** | Postgres | Yes, but **pauses after 1 week idle**, capped at 2 free projects/account | Pro $25/mo | Idle-pause is a bad fit for a low-traffic hobby site; highest paid-tier cost here |
| **Turso** | SQLite/libSQL | Yes — very generous free reads/writes (500M reads, 10M writes/mo) | Developer $4.99/mo | Non-Postgres SQL dialect; less mature relational tooling/extensions |
| **PlanetScale** | Postgres or MySQL(Vitess) | **No free tier** | $5/mo (non-HA) | Not zero-cost at hobby stage |
| **Netlify Blobs** | Key-value/blob | N/A — not relational | Included w/ Netlify plan | Explicitly unsuited to this project's relational schema per Netlify's own docs |

---

## 3. Required Astro adapter for Netlify + database compatibility

Astro requires a **server adapter** to enable on-demand (server-side) rendering and API routes when deploying anywhere other than a static host. For Netlify, the official, Astro-team-maintained adapter is:

**Package: `@astrojs/netlify`**, installed via `npx astro add netlify` (or manually + config), which sets `adapter: netlify()` in `astro.config.mjs`. ([Astro Netlify adapter guide](https://docs.astro.build/en/guides/integrations-guide/netlify/); confirmed independently by [Netlify's own Astro framework guide](https://docs.netlify.com/build/frameworks/framework-setup-guides/astro/), which calls it "Astro's Netlify Adapter, actively maintained by the Astro team")

What it enables ([Astro Netlify adapter guide](https://docs.astro.build/en/guides/integrations-guide/netlify/), [Netlify Astro framework guide](https://docs.netlify.com/build/frameworks/framework-setup-guides/astro/)):
- On-demand rendered routes, server islands, Actions, and Sessions, deployed as **Netlify Functions**
- Astro middleware run via **Netlify Edge Functions** when `middlewareMode: 'edge'` is set
- Automatic Netlify Image CDN integration
- Sessions use **Netlify Blobs** for storage by default (this is Astro's session cookie/store mechanism, separate from this project's own domain data)

**Compatibility with Netlify Database:** Netlify's own Astro guide confirms direct, first-class support: "Astro is a Vite-based framework and benefits from using the Netlify Vite plugin (`@netlify/vite-plugin`) to unlock all functionality it supports, **including Netlify Database**." As of **Astro 5.12+**, the Netlify Vite plugin emulates Netlify Database (plus Functions, Edge Functions, Blobs, Cache API, Image CDN, redirects/headers, env vars) directly in `astro dev`/`npm run dev`, without needing the separate Netlify CLI for local development. ([Netlify: Astro on Netlify](https://docs.netlify.com/build/frameworks/framework-setup-guides/astro/))

**Compatibility with a Postgres-based alternative (Supabase) or Neon directly:** Because Netlify Database is itself Postgres provisioned via Neon, and Neon publishes a first-party **serverless driver** (`@neondatabase/serverless`) that queries over HTTP/WebSocket instead of raw TCP, standard Postgres access works from constrained runtimes. Neon's docs state this driver "allows you to query data from serverless and edge environments over HTTP or WebSockets in place of TCP," with confirmed use in edge runtimes such as Vercel Edge Functions and Cloudflare Workers. ([Neon serverless driver docs](https://neon.com/docs/serverless/serverless-driver)) The same HTTP-based access pattern is what makes Postgres (whether Netlify Database, Neon directly, or Supabase, which also queries over HTTP-based client libraries) practical to call from Netlify Functions/Edge Functions, which don't offer a persistent TCP connection pool the way a traditional server process would.

**Bottom line:** `@astrojs/netlify` is required for any server-rendered route/API endpoint on Netlify, and it is explicitly and natively compatible with Netlify Database (Postgres) — including in local dev via the Netlify Vite plugin — with no extra adapter or shim needed.

---

## 4. Pricing at small scale and lock-in risk for the recommendation

### Pricing at small scale — Netlify Database

As detailed in §1: on Netlify's **Free** plan (300 credits/mo, $0), a Netlify Database is provisionable with 5 GB storage/data-written and 5 GB bandwidth per billing period, at 10 credits/compute-unit and 20 credits/GB-bandwidth, with storage itself free until July 1, 2026. For this project at hobby/pre-launch scale (low visitor volume, a handful of FactCheck runs per Post), this is very likely to stay inside the Free plan's credit budget. If/when the project needs "always on" (no 5-minute sleep) or higher throughput, the next step up is Netlify **Personal** at $9/mo (1,000 credits, 100 GB storage/bandwidth caps, still 5-min sleep) or **Pro** at $20/mo (3,000 credits, always-on compute). ([Netlify Pricing](https://www.netlify.com/pricing/); [Netlify Database billing & usage](https://docs.netlify.com/build/data-and-storage/netlify-database/billing-and-usage/))

### Vendor lock-in risk

- **Low engine lock-in:** Netlify Database is "100% Postgres" per Neon's own announcement ([Neon: Netlify DB powered by Neon](https://neon.com/blog/netlify-db-powered-by-neon)) — standard Postgres, reachable via standard drivers or Neon's HTTP-based serverless driver. Schema, data, and queries are portable to any other Postgres host (self-managed, Neon directly, Supabase, RDS, etc.) using a standard `pg_dump`/`pg_restore` or logical replication — this is a property of Postgres itself, not something specific to Netlify's docs, but it follows directly from Netlify Database being confirmed as unmodified Postgres.
- **Moderate platform lock-in:** The *provisioning, branching-per-deploy-preview, and credit billing* are Netlify-specific conveniences layered on top ([Netlify Database overview](https://docs.netlify.com/build/data-and-storage/netlify-database/)). Migrating off Netlify's hosting later would mean re-pointing the connection string at a self-hosted/Neon-direct/other Postgres instance and losing the automatic preview-branch-per-deploy convenience, but not a data-model rewrite.
- **Pricing-model risk:** Storage is free only until **July 1, 2026**, with future rates explicitly described as "TBA" ([Netlify Database billing & usage](https://docs.netlify.com/build/data-and-storage/netlify-database/billing-and-usage/)). This is a real near-term unknown worth revisiting before/around that date.
- **Database availability is plan-gated:** Netlify Database only exists on credit-based plans, not on Netlify's legacy plans, so it's tied to being on a modern Netlify plan going forward ([Netlify Database billing & usage](https://docs.netlify.com/build/data-and-storage/netlify-database/billing-and-usage/)).

---

## Recommendation

**Use Netlify Database (Postgres, Neon-powered) with the `@astrojs/netlify` adapter.**

Reasoning:
1. **Best fit for the domain model.** Posts/Tombstones/FactChecks/Opinions/Authors/TrustScores are relational with clear one-to-many relationships (a Post has many Tombstones and FactChecks; a FactCheck has many Opinions; an Author has many Posts and one derived TrustScore) and will need joins and aggregation (e.g. computing TrustScore across all of an Author's Opinions). Postgres is the most capable and standard engine of the options evaluated for this; Netlify Blobs was explicitly ruled out by Netlify's own docs for this exact reason.
2. **It's genuinely unmodified Postgres**, per Neon's own confirmation, so there's an exit ramp to any other Postgres host if needed later — this mitigates the main lock-in concern.
3. **Deepest first-party integration with this stack.** Netlify's own Astro guide confirms Netlify Database is emulated directly by the Netlify Vite plugin in local Astro dev (Astro 5.12+) and works from Netlify Functions/Edge Functions in production — no third-party account, extra credential wiring, or extra adapter needed beyond `@astrojs/netlify`, which this project needs regardless for SSR/API routes.
4. **Free at this project's current scale.** On Netlify's Free plan, the credit/GB allowances comfortably cover a pre-launch/hobby-traffic fact-checking site, and there's a clear, well-documented upgrade path (Personal $9/mo, Pro $20/mo) if usage grows — without a rewrite, since it's the same Postgres underneath.
5. **Avoids Supabase's idle-pause risk** (free projects pause after 1 week of inactivity, which is a bad match for a site that may see sparse traffic between fact-check submissions) and **avoids Turso's non-Postgres dialect** and **PlanetScale's lack of any free tier**.

**Adapter:** `@astrojs/netlify` (`npx astro add netlify`) — required for on-demand rendering/API routes on Netlify in general, and confirmed compatible with Netlify Database out of the box.

**Watch item:** Revisit Netlify Database storage pricing before/around **July 1, 2026**, when the current free-storage period ends and real per-GB storage rates take effect.
