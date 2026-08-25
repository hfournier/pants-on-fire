# Free/low-cost-tier AI providers for the Panel

Research for GitHub issue [#12](https://github.com/hfournier/pants-on-fire/issues/12), part of the wayfinder map [#1](https://github.com/hfournier/pants-on-fire/issues/1).

**Question:** With Anthropic, OpenAI, and xAI all requiring paid, metered keys (no ongoing free tier — that combination is being handled separately as an opt-in "bring your own key" add-on in [#11](https://github.com/hfournier/pants-on-fire/issues/11)), is there a genuinely free (not a one-time trial credit that expires) set of AI Providers, ideally from different companies, that could form Pants on Fire's *default* Panel per the domain vocabulary in [CONTEXT.md](../../CONTEXT.md)?

**Method note:** Every claim below is sourced directly from a provider's own current documentation, pricing page, or legal terms — fetched directly (not from secondary blog write-ups, aggregator "free LLM list" sites, or cached training knowledge) on **2026-08-25**. Where a provider's public docs do not publish a number (several gate exact rate limits behind an authenticated dashboard), that gap is disclosed explicitly rather than filled in from a secondary source. All URLs are primary (the provider's own domain, or their legal-terms subdomain).

---

## 1. Google Gemini (AI Studio / Gemini API free tier)

### Rate limits

Google's own rate-limits page does **not** publish exact per-model numbers. As of its own "Last updated 2026-08-18" stamp, it states rate limits are "tied to the project's usage tier" and directs developers to check them in Google AI Studio, which requires sign-in:

> "Rate limits depend on a variety of factors (such as your usage tier) and can be viewed in Google AI Studio... View your active rate limits in AI Studio... Specified rate limits are not guaranteed and actual capacity may vary."

Source (primary): [Gemini API Rate limits](https://ai.google.dev/gemini-api/docs/rate-limits), last updated 2026-08-18.

Confirmed hands-on: the linked dashboard, `https://aistudio.google.com/rate-limit`, redirects unauthenticated requests straight to `accounts.google.com/ServiceLogin` — there is no public, unauthenticated page showing the actual RPM/TPM/RPD numbers for the free tier. **This project could not verify Gemini's exact free-tier numeric ceilings from a primary, publicly accessible source** — only by creating a real Google account and checking the dashboard, which was out of scope for this research pass.

What the same rate-limits page does confirm: free-tier ("Free" usage tier) has no spend-based rate limit ("N/A"), qualifies automatically for "Active project or free trial" with no billing account required, and is one step below "Tier 1" (which requires linking billing).

### Models included at the free tier

Confirmed via Google's own pricing page: the free tier gets the **Flash family**, not the flagship reasoning model:

- `gemini-3.5-flash`, `gemini-3.6-flash`, `gemini-3.7-flash`: Standard-tier Input/Output/Context-caching price listed as **"Free of charge"**.
- `gemini-3.1-pro-preview` (the current flagship, "the best model family... for multimodal understanding, agentic capabilities"): Standard-tier Input/Output price listed as **"Not available"** at the free tier — paid only ($2.00 / $12.00 per 1M tokens in/out).

Source (primary): [Gemini API Pricing](https://ai.google.dev/gemini-api/docs/pricing).

### Public-facing/third-party-visitor use

Two clauses matter here, both from Google's own Gemini API Additional Terms of Service (Effective March 23, 2026):

1. **Ambiguous, but not a clear bar on public tools**: "Use of Google AI Studio and Gemini API is for developers building with Google AI models for professional or business purposes, not for consumer use." Read plainly, this restricts *who may be the developer* (a business/professional builder, not an individual consumer poking at the API for personal entertainment) rather than barring the developer's own product from having consumer-facing visitors. It is genuinely ambiguous and worth a second read by whoever owns legal risk for this project.
2. **A concrete, unambiguous blocker for part of the audience**: "You may use only Paid Services when making API Clients available to users in the European Economic Area, Switzerland, or the United Kingdom." — i.e., the free ("Unpaid") tier **cannot legally be used to serve any visitor located in the EEA, Switzerland, or the UK**, full stop. A public site with arbitrary global visitors would need to either geofence that population away from the Gemini-free-tier code path or pay for those requests.

Source (primary, quoted verbatim): [Gemini API Additional Terms of Service](https://ai.google.dev/gemini-api/terms).

### Data use on the free tier

Also from the same Additional Terms:

> "When you use Unpaid Services, including, for example, Google AI Studio and the unpaid quota on Gemini API, Google uses the content you submit to the Services and any generated responses to provide, improve, and develop Google products and services and machine learning technologies... To help with quality and improve our products, human reviewers may read, annotate, and process your API input and output... Do not submit sensitive, confidential, or personal information to the Unpaid Services."

This is a real friction point specific to Pants on Fire's shape: the whole point of the product is to submit **other people's** social-media post text (which routinely contains personal information about named third parties) to the free tier, for human review, in direct tension with Google's own instruction not to do that. This doesn't make it unlawful, but it's a designed-in mismatch worth flagging explicitly to the site owner rather than quietly working around.

Also confirmed directly on the pricing page: for every free-tier model row, "Used to improve our products" = **Yes**; for the paid tier, **No**. This matches the ToS text and is stated per-model, not just in the legal boilerplate.

### Sanity check on capability

The free-tier Flash-family models (`gemini-3.5/3.6/3.7-flash`) are current-generation, actively-marketed, non-legacy models — Google's own copy calls `gemini-3.6-flash` "our most intelligent model built for speed" — not a deprecated or crippled model. They are one tier below the flagship reasoning model (`gemini-3.1-pro-preview`, free-tier "Not available"), which is the normal shape of a free tier (mid-tier model, not the frontier one) rather than a toy. Plausibly adequate for a truthfulness Verdict plus tone/reading-level/grammar scoring task.

---

## 2. Groq (fast inference of open-weight models)

### Rate limits

Groq's own docs publish an explicit numeric table for the Free Plan (current as fetched 2026-08-25):

| Model | RPM | RPD | TPM | TPD |
|---|---|---|---|---|
| `openai/gpt-oss-120b` | 30 | 1,000 | 8,000 | 200,000 |
| `openai/gpt-oss-20b` | 30 | 1,000 | 8,000 | 200,000 |
| `openai/gpt-oss-safeguard-20b` | 30 | 1,000 | 8,000 | 200,000 |
| `qwen/qwen3.6-27b` (preview) | 30 | 1,000 | 8,000 | 200,000 |
| `groq/compound`, `groq/compound-mini` (agentic systems) | 30 | 250 | 70,000 | — |
| `whisper-large-v3` / `-turbo` (speech-to-text, not relevant here) | 20 | 2,000 | — | — |

Source (primary): [Groq Rate Limits](https://console.groq.com/docs/rate-limits).

**Important finding not assumed from the issue's framing**: Meta's Llama models — which the issue named as an example ("Llama, Mixtral, etc.") — are **no longer on Groq's self-serve free *or* paid Developer tier**. Groq's own current models page lists `llama-3.1-8b-instant` and `llama-3.3-70b-versatile` with pricing/rate-limit columns both reading **"Enterprise" / "Contact Sales"** — i.e. sales-negotiated access only, not available via a self-serve API key at any price tier. The self-serve free tier today is built around OpenAI's open-weight `gpt-oss` models and Groq's own `compound`/`compound-mini` agentic systems, plus preview models like Qwen. Source (primary): [Groq Supported Models](https://console.groq.com/docs/models).

### Public-facing/third-party-visitor use

The Groq Services Agreement (which governs GroqCloud/API use — a separate document from the marketing-site Terms of Use, which explicitly disclaims covering "Groq's cloud services") **affirmatively contemplates and permits** exactly this project's shape:

> "'End Users' means the end users of a Customer Application who are authorized by Customer to access or use the Cloud Services and AI Model Services through such Customer Application."
>
> "...the right to use Groq's APIs to integrate the Cloud Services and AI Model Services into your Customer Application and to make the Cloud Services and AI Model Services available to End Users through your Customer Applications." (Section 3.1)

The one relevant restriction found: "Customer may not resell or lease access to its Account" (Section 3.2) — i.e., you cannot hand out your Groq account/API key itself as a product. Building a backend that calls Groq and shows the result to site visitors (Pants on Fire's actual architecture) is a different, permitted thing and is the exact scenario the "Customer Offering" / "End User" language describes.

Source (primary): [Groq Services Agreement](https://console.groq.com/docs/legal/services-agreement).

### Data use / free-tier durability

Groq's own data-handling docs state inference inputs/outputs are **not retained by default**; the only retention is transient (up to 30 days) logging for system-reliability/abuse-monitoring purposes, opt-outable via Zero Data Retention settings — no default "used to train our models" or "human reviewers read your data" clause was found, unlike Gemini's free tier.

Source (primary): [Your Data in GroqCloud](https://console.groq.com/docs/your-data).

Groq's Billing FAQ confirms the Free tier is a genuinely persistent plan state (not an expiring credit): you can upgrade to the paid Developer tier and **downgrade back to Free at any time**, after which "your account returns to Free tier rate limits and restrictions" — it is a standing plan, not a one-time trial balance that runs out.

Source (primary): [Groq Billing FAQs](https://console.groq.com/docs/billing-faqs).

### Sanity check on capability

`openai/gpt-oss-120b` is OpenAI's own released open-weight 120B-parameter model with built-in reasoning capability (Groq's own copy: "OpenAI's flagship open-weight language model... reasoning capabilities"). This is a serious, current-generation model, not a toy — plausibly adequate for the Verdict + tone/reading-level/grammar task the Rubric would ask for.

---

## 3. Mistral AI (La Plateforme free tier)

### Rate limits

Mistral's own docs confirm a free plan mode exists but, like Gemini, **do not publish exact numbers** in public documentation — they are gated behind an authenticated dashboard:

> "Free mode - Allows you to create API keys and use included monthly usage within the limits shown on the Limits page." ... "View your current rate limits at [Admin Panel › API › Limits]" (a link to `admin.mistral.ai/plateforme/limits`, which requires an account).

Source (primary): [Usage and limits](https://docs.mistral.ai/admin/billing-usage/usage-limits) and [Workspace usage and limits](https://docs.mistral.ai/admin/workspaces/usage-limits).

**This project could not verify Mistral's exact free-tier numeric ceiling from a primary, publicly accessible source.** Third-party aggregator sites commonly cite "2 RPM, 1 billion tokens/month" for the free "Experiment" plan, but that figure appears nowhere in Mistral's own public docs as fetched today, so it is reported here only as an unverified secondary claim, not as fact. A hands-on check (create a free account, read the authenticated Limits page) would be needed before relying on a specific number.

### Models included at the free tier

Not confirmed from a primary, unauthenticated source for the same reason — the current public API-pricing page (`mistral.ai/pricing/api`) lists all models (Mistral Large 3, Medium 3.5, Small 4, Codestral, etc.) purely as metered/paid per-token prices, with no separate "included in free tier" column. Source (primary): [Mistral API Pricing](https://mistral.ai/pricing/api). Whether the free "Experiment" mode grants access to the flagship `mistral-large-latest` or only smaller models is therefore **unverified** here.

### Public-facing/third-party-visitor use

Mistral's Commercial Terms of Service (Effective August 5, 2026 — the terms that govern API/"Mistral AI Products on Mistral AI Infrastructure" use, distinct from the separate consumer terms for the Le Chat/Vibe chat app) explicitly define and permit exactly this project's shape:

> "'Customer Offering' means Customer's own products and services that it makes available to third parties which involve use of the Mistral AI Products." ... "'End User' means anyone who accesses the Mistral AI Products through or under a Customer Account, in connection with Customer Infrastructure, or in connection with a Customer Offering."

Section 2.2 requires the Customer to bind its End Users to equivalent use restrictions and forbids reselling/transferring API keys — neither is a problem for Pants on Fire's normal backend-calls-API architecture.

Source (primary): [Commercial Terms of Service](https://legal.mistral.ai/terms/commercial-terms-of-service).

### Data use on the free tier

The Commercial Terms (Section 4.2, "Training") state Mistral will not train on Customer Data/Outputs **except** "when you (i) opted-in to training on a Mistral AI Product set to opt-out by default or (ii) have not opted-out of training on a Mistral AI Product set to opt-in by default." This confirms *some* Mistral products default to opt-in training that the customer must manually turn off — but the primary ToS text does not itself name which specific plan tier (free vs. paid) is opt-in-by-default. Secondary sources consistently report the free "Experiment" tier is the opt-in-by-default one (requiring a manual opt-out in the Admin Console's Privacy settings) — plausible and consistent with the ToS's structure, but **not independently confirmed here from Mistral's own text naming the free tier specifically**, so it's flagged rather than stated as fact.

Source (primary): [Commercial Terms of Service](https://legal.mistral.ai/terms/commercial-terms-of-service), §4.2.

### A relevant Usage Policy nuance

Mistral's Usage Policy prohibits using the product to **generate** "content that is deliberately misleading, false, or intended to deceive others," including "spreading false information about current events." This governs the model *producing* misinformation, not *evaluating* third-party content's truthfulness — a different, permitted use case — but it's worth keeping in mind when the Rubric prompt is authored (e.g., don't ask the model to draft a "more convincing false version" of a Post as part of its reasoning).

Source (primary): [Usage Policy](https://legal.mistral.ai/terms/usage-policy).

### Sanity check on capability

Assuming the free tier does grant access to at least Mistral's mid-tier models (unverified, see above), Mistral Medium 3.5 and Small 4 are current-generation, actively marketed models, not legacy/toy models. Plausibly adequate for the task, with the caveat that this project could not confirm which specific models the free tier actually unlocks.

---

## 4. Other providers considered and ruled out

### Cerebras — ruled out: not actually an ongoing free tier

Cerebras's own pricing page states plainly: "Get started with **$5 in free credits** after making an account," and its own rate-limits doc says those credits "expire **30 days** after they're granted." Cerebras's own docs go further and rule out any other reading:

> "Cerebras doesn't currently offer a no-cost tier that renews automatically or a per-model always-free allowance."

This is precisely the "one-time trial credit that expires" case the site owner asked to exclude, stated in the provider's own words. Ruled out on that basis alone, regardless of Cerebras's genuinely fast inference speed.

Sources (primary): [Cerebras Inference Rate Limits](https://inference-docs.cerebras.ai/support/rate-limits), [Cerebras Pricing](https://www.cerebras.ai/pricing).

### Cohere — ruled out: too low a ceiling, and self-described as non-production

Cohere's own docs draw a hard line between "evaluation keys (free but limited in usage)" and "production keys (paid and much less limited in usage)." The free/Trial key is capped at **1,000 API calls per month total** (about 33/day) — far below anything a real public site could run on — and Cohere's own "Going Live" doc frames the Trial key as something you outgrow before "you want to serve Cohere in production," with production requiring the paid key. Unlike Cerebras, the Trial key itself doesn't expire — but its ceiling and Cohere's own framing rule it out as a Panel seat for a public-facing tool.

Sources (primary): [Different Types of API Keys and Rate Limits](https://docs.cohere.com/docs/rate-limits), [Going Live with a Cohere Model](https://docs.cohere.com/docs/going-live).

### OpenRouter — considered, not recommended

OpenRouter is a router/aggregator that proxies to many different labs' models rather than being an AI lab itself. Its own docs confirm a genuinely ongoing (non-expiring) free tier for `:free`-suffixed models: **20 requests/minute and 50 requests/day** by default, rising to **1,000 requests/day** after a one-time lifetime credit purchase of $10 (a permanent unlock, not a consumable/expiring trial balance). Source (primary): [OpenRouter API Limits](https://openrouter.ai/docs/api-reference/limits).

Two reasons it's not recommended as a Panel seat here: (1) OpenRouter's own FAQ says free models "have low rate limits and are usually not suitable for production use" — a direct, self-issued caveat; (2) because it proxies to whichever underlying lab happens to be serving a given free model at a given time, using OpenRouter as a "different" Panel seat risks quietly landing on the same underlying model/company already covered by a direct integration (e.g. Gemini or an open-weight model also reachable via Groq) — working against the Panel's "no single AI's judgment stands alone" principle in a way that isn't visible from OpenRouter's model name alone.

---

## Recommendation

**Yes — there is a plausible free-tier Panel, but with real caveats the site owner should decide on explicitly, not have decided for them by default.**

**Groq** is the strongest, most confidently-verified seat: a genuinely persistent (non-expiring) free plan, published numeric rate limits (`openai/gpt-oss-120b`: 30 RPM / 1,000 RPD / 8,000 TPM / 200,000 TPD), a Services Agreement that explicitly names and permits exactly Pants on Fire's shape ("Customer Offering" serving "End Users"), and no default training-on-your-data clause.

**Google Gemini** can be a second seat (Flash-family models are free, current-generation, not legacy), but two things need an explicit decision first, not a silent default:
- The free tier legally cannot serve visitors in the EEA, Switzerland, or the UK — the site would need to either geofence that traffic to a paid path or accept the free Gemini seat only fires for a subset of visitors.
- Free-tier input/output is used to "provide, improve, and develop" Google's products, including human review — in tension with Google's own instruction not to submit personal information to the free tier, which is unavoidable given the product submits third parties' social-media posts.

**Mistral AI** can plausibly be a third seat (its Commercial Terms explicitly permit this use case, matching Groq's posture), but this research could not verify its actual free-tier rate-limit numbers or exact model list from any public, unauthenticated source — Mistral gates that information behind its authenticated admin console. Before relying on Mistral in production, someone needs to actually create a free account and read `admin.mistral.ai/plateforme/limits` firsthand; this report cannot state a number it couldn't verify.

Together, Groq + Gemini + Mistral are three genuinely different companies (not the same lab wearing different names, and none of them Anthropic/OpenAI/xAI), which preserves the "no single AI's judgment stands alone" principle CONTEXT.md describes for the Panel.

**Concrete ceiling before paying/throttling becomes necessary**: the tightest *confirmed* number among the three is Groq's own published free-tier cap for its best available free model: **1,000 requests/day and 200,000 tokens/day** for `openai/gpt-oss-120b`. If a single FactCheck's Groq Opinion (Rubric prompt + Post text + response) runs in the range of roughly 1,500–3,000 tokens, that ceiling works out to on the order of **60–130 Groq-side FactChecks per day** before Groq alone would need throttling or a paid Developer-tier upgrade — a real, currently-binding number, not a rough guess, though the token-per-Opinion estimate is illustrative since the Rubric hasn't been authored yet (open question, per CONTEXT.md). Because Gemini's and Mistral's actual ceilings are unverified/unpublished, the Panel's true day-one capacity is bounded by whichever of the three turns out tightest in practice — likely Groq's known number unless the others turn out lower once measured hands-on.

**Recommended next steps before shipping a default Panel on this basis:**
1. Create real Gemini and Mistral accounts and read their authenticated rate-limit dashboards to replace this report's "unverified" flags with real numbers.
2. Decide explicitly (not by default) how to handle EEA/Switzerland/UK visitors given Gemini's free-tier restriction.
3. Decide explicitly whether submitting third-party post text (which may include personal information about named individuals) to Gemini's free tier — which Google's own terms advise against for personal information — is acceptable for this project, or whether Gemini should be dropped or made conditional.
4. Build the Panel abstraction so a Provider seat can be swapped to a paid tier (or the #11 bring-your-own-key providers) per-Provider once its free ceiling is hit, rather than the whole Panel failing together.
