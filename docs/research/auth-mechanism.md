# Research: account/auth mechanism for rate-limiting

Issue: [#5 Research: account/auth mechanism for rate-limiting](https://github.com/hfournier/pants-on-fire/issues/5) (part of the wayfinder map, [#1](https://github.com/hfournier/pants-on-fire/issues/1))

## Scope reminder

Per `CONTEXT.md`, accounts on Pants on Fire exist **only** to grant a returning visitor a higher rate limit than anonymous/IP-based visitors get. No login is required to submit a URL at all. There is no saved history, no voting, no comments. So the bar for "account" here is: cheaply prove "this is the same person who signed up," nothing more. This rules out anything that requires building real user-management UX.

---

## 1. Low-friction auth approaches

### 1a. Netlify Identity — still supported, but not magic-link, and has a rocky history

Netlify's own current docs present Identity as a live, recommended feature with no deprecation banner:

> "Netlify Identity service brings a full suite of authentication functionality... For new projects, we recommend `@netlify/identity` instead [of the older widget/gotrue-js libraries]."
— [Netlify Docs: Authenticate users with Netlify Identity](https://docs.netlify.com/manage/security/secure-access-to-sites/identity/overview/), and [Get started with Identity](https://docs.netlify.com/manage/security/secure-access-to-sites/identity/get-started/) (fetched 2026-08-24)

Netlify Identity previously carried an official deprecation notice (Identity + Git Gateway), and community discussion (Netlify's own support forum) indicates that deprecation was reversed as of February 2026 — see [Netlify Identity is staying (Feb 2026 reversal)](https://answers.netlify.com/t/netlify-identity-is-staying-feb-2026-reversal-what-changed-whos-affected-and-how-to-proceed/162733). The original 2023 deprecation blog post (`netlify.com/blog/deprecation-notice-netlify-identity-and-git-gateway/`) now 404s, consistent with Netlify having walked the announcement back. **Bottom line: as of today, Identity is officially supported and recommended for new projects**, but its on-again/off-again status over the past few years is itself a signal of platform-investment risk for something we'd depend on long-term.

More importantly for this use case: the official Identity get-started guide documents only **email/password signup and OAuth (Google, GitHub, GitLab, Bitbucket)** — no passwordless/magic-link flow is mentioned anywhere in that page. Requiring visitors to set a password to get a rate-limit bump is exactly the friction this project wants to avoid.

### 1b. Auth.js (NextAuth-equivalent) — no official Astro support

Auth.js's official installation docs list officially supported frameworks as **Next.js, Qwik, SvelteKit, and Express only** — Astro is not among them. — [Auth.js: Installation](https://authjs.dev/getting-started/installation) (fetched 2026-08-24)

Astro support exists only via a third-party community package, `auth-astro`, which wraps Auth.js core as an Astro integration. Its own README states it is a stopgap:

> "We currently are waiting for the PR in the official next-auth repository to be merged. Once this has happened, this package will be deprecated."
— [github.com/nowaythatworked/auth-astro](https://github.com/nowaythatworked/auth-astro) (fetched 2026-08-24)

It does work with Astro's `server` output mode and Netlify (it documents setting `AUTH_TRUST_HOST=true` for hosts like Netlify), but it's an unofficial wrapper of unclear long-term maintenance status, waiting on an upstream merge that may never land. Astro's own official authentication guide doesn't mention Auth.js at all (see 1d below). Not recommended for this project.

### 1c. Hosted auth provider: Clerk — officially endorsed by Astro, generous free tier

Astro's own docs explicitly call out Clerk as having "an official Clerk SDK for Astro" (see 1d). Clerk's Astro quickstart (`npx clerk@latest init`) auto-detects Astro, installs the SDK, and wires up sign-in/sign-up UI components. — [Clerk: Astro Quickstart](https://clerk.com/docs/astro/getting-started/quickstart) (fetched 2026-08-24)

Clerk supports magic links and email codes as built-in auth methods, even on the free ("Hobby") plan:

> Free tier: "Up to 3 dashboard seats," "Unlimited applications," "50,000 MRU (monthly retained user) limit per app," including "social connections, email codes, magic links, and webhooks."
— [Clerk Pricing](https://clerk.com/pricing) (fetched 2026-08-24)

Clerk is a full user-management product (dashboards, MFA, org support, session management) — more machinery than a "just prove you're returning" feature strictly needs, and it's a third dependency to add to the stack. But it is low-friction to integrate and low-risk (officially endorsed by Astro).

### 1d. Astro's own guidance: no official solution, but Clerk/Better Auth/Supabase called out

> "There is no official authentication solution for Astro, but you can find community 'auth' integrations in the integrations directory."
— [Astro Docs: Authentication](https://docs.astro.build/en/guides/authentication/) (fetched 2026-08-24)

That same page highlights **Better Auth** ("framework-agnostic... supports Astro out of the box," open-source/self-hosted, no vendor lock-in but requires running it against your own database), **Clerk** ("an official Clerk SDK for Astro"), and **Lucia** (a session-auth pattern/resource, not a hosted service), plus separate guides for backend-as-a-service options including Supabase.

### 1e. Hosted auth via Supabase Auth — native magic link, doubles as the project's future DB

Supabase Auth has first-class, dedicated support for passwordless login:

> "Magic Links: Users receive a clickable link via email that logs them in directly... one-time use only." Also supports "One-Time Passwords (OTPs)" as an alternative. Email auth is "enabled by default." Rate limit: "Users can request a new link/code only once every 60 seconds." Links expire after 1 hour by default (configurable).
— [Supabase Docs: Passwordless email logins](https://supabase.com/docs/guides/auth/auth-email-passwordless) (fetched 2026-08-24)

Astro's own backend guide for Supabase documents the exact SSR integration pattern needed: Astro configured with `output: 'server'`, `export const prerender = false` on auth endpoints, and the session token stored via `cookies.set('sb-access-token', ...)` — a plain server-side cookie, framework/host-agnostic (no Netlify-specific coupling). — [Astro Docs: Supabase](https://docs.astro.build/en/guides/backend/supabase/) (fetched 2026-08-24)

Free tier: **50,000 monthly active users**, 500MB DB, 5GB egress (see §4 for full pricing). Notably, Supabase's free/Pro product bundles a hosted **Postgres database** with Auth — if the sibling "database technology" ticket (issue #4) lands on Supabase/Postgres, auth and data storage come from one vendor; if it lands elsewhere, Supabase Auth still works standalone since it's just an HTTP API + cookie, not tied to using Supabase's DB for anything else.

### 1f. Roll-your-own magic link

Fully possible (send a signed, expiring token by email; verify on click; set a session cookie) but requires building and maintaining: a token-storage table (depends on whatever DB issue #4 picks), a transactional email sender (e.g., Resend/Postmark — a new vendor either way), token expiry/replay handling, and session cookie logic — all by hand. Cheapest at scale and zero auth-vendor lock-in, but disproportionate build/maintenance cost for a feature whose only job is "bump the rate limit."

---

## 2. Anonymous (non-account) IP rate-limiting on Netlify

Netlify has a **native, platform-level rate-limiting primitive** that requires no database at all for the anonymous tier:

> "Customers in all plans can programmatically apply limits to specific functions, edge functions, or redirects, by adding rules in code." Config-based rules are available on **all plans** (Free/Starter/Personal get 2 rules per project, Pro gets 5, Enterprise-with-HP-Edge gets 100 plus UI-based rules).
— [Netlify Docs: Rate limiting](https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/) (fetched 2026-08-24)

Example (Edge Function or Function config, works today, no DB needed):

```ts
export const config: Config = {
  path: "/api/submit",
  rateLimit: {
    windowLimit: 100,
    windowSize: 60,
    aggregateBy: ["ip", "domain"],
  },
};
```

Key facts from the same doc:
- Aggregation modes on non-Enterprise plans: **`["ip", "domain"]`** only (per-visitor limiting). A domain-wide shared limit (`["domain"]` alone) is Enterprise-with-High-Performance-Edge only.
- Exceeding the limit can **block (HTTP 429)** or **rewrite** to another path.
- Max window size 180s, default 60s.
- Applied after DDoS/firewall/WAF checks, before your function code runs (so rejected requests don't consume compute).

**Limitation for this project's needs:** the built-in aggregation keys are only `ip` and `domain` — there is no built-in way to aggregate by a cookie, header, or session token on non-Enterprise plans (that's confirmed absent from the code-based rule config; header/cookie-based *conditions* only appear in Enterprise UI-based rules). That means Netlify's native primitive alone can enforce **one flat per-IP limit**; it cannot natively give logged-in visitors a *different, higher* limit on the same endpoint.

The practical way to get "higher limit for accounts" out of this primitive without extra infra: route logged-in vs. anonymous submissions through **different paths** (e.g. `/api/submit` for anonymous with a low Netlify-native per-IP rule, `/api/submit/member` for authenticated requests — reached only after the app verifies the session cookie — with a separate, higher-limit rule). This still needs zero database for the anonymous tier and only minimal app logic (check for a valid session cookie, pick the endpoint) for the account tier — it does not need the sibling database (issue #4) at all for basic enforcement, since Netlify's counters are managed by the platform itself.

If finer-grained control is later wanted (e.g., a genuinely dynamic per-user quota rather than two flat tiers), that would require custom counting — e.g. via [Netlify Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/) or the database chosen in issue #4. Netlify Blobs was evaluated for this and is **not recommended** for counters: it's explicitly optimized for "frequent reads and infrequent writes," defaults to eventual consistency (up to ~60s propagation), and "does not include a concurrency control mechanism" — concurrent requests can race past a limit. A real database with atomic increments (issue #4's pick) would be needed for that tier. **This is a dependency on issue #4 only if/when finer-grained quotas are wanted — the two-flat-tier design above does not block on it.**

---

## 3. Compatibility with Astro SSR + Netlify adapter

Confirmed directly from the official adapter docs:

> The Netlify adapter "fully supports SSR mode." Enable it via `output: 'server'` (site-wide) or per-page on-demand rendering. Setup is `adapter: netlify()` in `astro.config.mjs`. The adapter generates both **Netlify Functions** (`.netlify/functions-internal/`) and **Netlify Edge Functions** (`.netlify/edge-functions/`), and "automatically configures Netlify Blobs for session storage," enabling Astro's built-in sessions/middleware/actions.
— [Astro Docs: Netlify adapter](https://docs.astro.build/en/guides/integrations-guide/netlify/) (fetched 2026-08-24)

This confirms the whole stack fits together:
- **Supabase Auth** (recommended, see §5) is a plain REST API + cookie session — no Netlify-specific requirement, and Astro's official Supabase guide documents the `output: 'server'` + cookie pattern directly.
- **Netlify's native rate limiting** operates at the Edge/Function config layer that the Netlify adapter already generates into (`.netlify/edge-functions/`), so no extra deployment step is needed beyond adding the `rateLimit` config block to the relevant route.
- **Clerk's Astro SDK** is middleware-based, and the Netlify adapter explicitly supports "middleware execution capabilities," so it is also compatible, though not tested here beyond Astro's own endorsement.

---

## 4. Rough cost at small scale (top recommendation: Supabase Auth)

From Supabase's official pricing page:

> **Free plan**: "50,000 monthly active users," 500MB database, 5GB egress, 1GB file storage. Free projects pause after 1 week of inactivity; capped at 2 active projects.
> **Pro plan ($25/mo)**: "100,000 monthly active users (then $0.00325 per MAU)," 8GB disk (then $0.125/GB), 250GB egress (then $0.09/GB), plus daily backups and no auto-pause.
— [Supabase Pricing](https://supabase.com/pricing) (fetched 2026-08-24)

For a new fact-checking site, expected account volume is almost certainly well under 50,000 monthly active users for a long time, so **the Free plan covers this project's auth needs at $0/month**, with a clear, predictable upgrade path ($25/mo Pro, mainly to remove the 1-week auto-pause) if it needs to become "always on" before volume alone would force an upgrade. Note: if issue #4 does *not* pick Supabase for the app database, the Free plan's low DB caps (500MB) are irrelevant to the auth decision — Auth's MAU limit is the only cap that matters here.

By comparison, Clerk's free tier is also 50,000 MRU/month at $0, going to $25/mo (Pro) — essentially the same cost shape. — [Clerk Pricing](https://clerk.com/pricing) (fetched 2026-08-24)

---

## 5. Recommendation

**Use Supabase Auth (magic link / OTP email) for the account layer.**

Reasoning:
1. **It's the only option evaluated with dedicated, first-party magic-link support confirmed directly in its docs** — exactly the low-friction "prove you're a returning visitor" mechanism the issue asks for. Netlify Identity, by contrast, only documents password + OAuth. Clerk also supports magic links, but as one feature of a much larger user-management product this project doesn't need (dashboards, MFA, org/team support).
2. **It's host-agnostic.** It's a REST API plus a cookie Astro sets itself (per Astro's own Supabase guide) — no coupling to Netlify's specific runtime the way Netlify Identity is, and no dependency on an actively-uncertain product (Identity was deprecated, then reportedly un-deprecated in the last few months — a track record that doesn't inspire confidence for a multi-year dependency).
3. **It doesn't require building/maintaining the token-storage + email-delivery pipeline** that a hand-rolled magic link would need — appropriate for a feature this narrow in scope, keeping with the project's stated minimalism (no history, no voting, no comments).
4. **It's free at this project's expected scale** (50,000 MAU free tier), with straightforward paid upgrade economics if that ever changes.
5. **It has a natural synergy with, but no hard dependency on, issue #4.** If that ticket picks Supabase/Postgres as the app's database, auth and data live in one vendor account. If it picks something else, Supabase Auth still works fine standing alone — it was evaluated purely as an auth service here, independent of that decision.

For rate-limiting itself: **do not build a rate-limiter from scratch.** Use Netlify's native per-IP code-based rate-limit rules (§2) on the public submission endpoint for anonymous visitors — this needs no database and is available on every Netlify plan including Free. Give logged-in (Supabase-authenticated) visitors a higher limit by routing them to a second endpoint/path carrying its own, more generous native rate-limit rule, gated by checking for a valid Supabase session cookie in Astro middleware. This keeps the entire rate-limiting layer database-free and avoids blocking on issue #4; a database only becomes necessary later if the project wants per-user dynamic quotas rather than two flat tiers.
