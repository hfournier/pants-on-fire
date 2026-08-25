# BYOK ToS permissibility — Anthropic, OpenAI, xAI

Research for [issue #10](https://github.com/hfournier/pants-on-fire/issues/10), feeding the decision in issue #11 ("Decide how visitors access premium Providers").

**Scenario evaluated**: a visitor to Pants on Fire pastes their own personal Anthropic / OpenAI / xAI API key into the site. Pants on Fire's server stores the key for the duration of one request, uses it to call that Provider's API on the visitor's behalf, bills the call to the visitor's own account with the Provider, and (per the design intent, though this is a build decision, not a ToS one) does not persist the key beyond the request. This is evaluated as an alternative to Pants on Fire holding its own paid account/key with the Provider (the "site-run paid accounts" option, out of scope for this ticket).

**Method**: primary sources only — each provider's own Terms of Service, Usage/Acceptable Use Policy, and (where relevant) official developer documentation. Every claim below is quoted or closely paraphrased with a source URL and section reference. Fetched 2026-08-25; terms change over time; re-verify before relying on this for a build decision if much time has passed. Where a provider's terms are genuinely silent, that is stated plainly rather than inferred.

---

## Anthropic

Primary sources used:
- Consumer Terms of Service, effective October 8, 2025 — https://www.anthropic.com/legal/consumer-terms
- Commercial Terms of Service, effective June 17, 2025 — https://www.anthropic.com/legal/commercial-terms
- Usage Policy, https://www.anthropic.com/legal/aup
- Claude Code — Legal and compliance (official developer docs), https://docs.anthropic.com/en/docs/claude-code/legal-and-compliance

### 1. Does the ToS address an app accepting an end user's own API key and calling on their behalf?

Yes, in two places, though the two documents point at each other in a way worth flagging.

The Consumer Terms of Service (which govern Claude.ai / Claude Pro for individuals) state up front: "Our Commercial Terms of Service govern your use of any Anthropic API key, the Anthropic Console, or any other Anthropic offerings that reference the Commercial Terms of Service. For clarity, this does not include Claude.ai or Claude Pro use for individuals or entities." Despite that hand-off, the same Consumer Terms document goes on, under "2. Account creation and access," to say explicitly: **"You may not share your Account login information, Anthropic API key, or Account credentials with anyone else. You also may not make your Account available to anyone else."** (https://www.anthropic.com/legal/consumer-terms, §2). This is the plainest, most directly on-point sentence found in any of the three providers' consumer-facing terms — but it sits in a document that Anthropic itself says isn't the one governing API keys, which is a real ambiguity, not something this research is resolving by inference.

The Commercial Terms of Service (which do govern API keys) don't repeat that exact "don't share your key" line, but §D.5 "Service Account" puts responsibility for all account activity on the Customer and requires prompt notice of compromise (https://www.anthropic.com/legal/commercial-terms, §D.5).

The clearest and most current statement of Anthropic's actual position on this pattern is in its Claude Code developer docs, under "Authentication and credential use": **"Anthropic does not permit third-party developers to offer Claude.ai login into their own applications, or to route requests through Free, Pro, or Max plan credentials on behalf of their users. Moreover, developers may not collect, store, or intermediate Claude.ai credentials or session tokens — sign-in to a Claude account must complete through Anthropic's own flow."** And separately, under "Can customers offer Claude Code in their products?": **"Customers may not pay for, resell, or intermediate Claude usage on their end users' behalf. Each end user must authenticate with their own Anthropic API key, Claude subscription plan credentials, or 3P inference provider credential... That usage is billed directly to the end user under their own agreement with Anthropic..."** (https://docs.anthropic.com/en/docs/claude-code/legal-and-compliance, "Authentication and credential use" and "Can customers offer Claude Code in their products?").

**Caveat on scope**: that last passage is written specifically in the context of products that preinstall or embed the actual Claude Code binary/agent — not a generic web app calling the Messages API through Anthropic's SDK. Read literally, the pattern it sanctions is the end user's *own client* authenticating directly with Anthropic's servers — not a third-party server receiving the key and making the call itself. Pants on Fire's proposed design (visitor pastes key into Pants on Fire's server; the server makes the call) is exactly the "intermediation" this text singles out as not permitted, but whether Anthropic would apply this same language to a non-Claude-Code web app that simply proxies API calls is not stated anywhere found in this research. That is a real gap — see the question to put to Anthropic, below.

### 2. Does it distinguish an individual's personal use of their own key from that key being embedded in a public-facing third-party app?

Yes. The Commercial Terms of Service's Overview explicitly sanctions Anthropic's key holder ("Customer") using its *own* key "to power products and services Customer makes available to its own customers and end users" (§A.1, https://www.anthropic.com/legal/commercial-terms). That's the site-run-own-key model (issue #11's other option), not BYOK. Nothing in the Commercial Terms carves out an exception for an End User handing their own separately-obtained key to a third-party product; the Claude Code compliance page's "must authenticate with their own... credential," "billed directly to the end user," and "may not... intermediate" language draws the line exactly at that point — an individual using their own key directly is fine, a third party collecting and routing someone else's key or credential is not.

### 3. Official OAuth-based / "sign in with" delegation mechanism for third-party apps?

Anthropic runs an OAuth flow for Claude Free/Pro/Max/Team/Enterprise, but its own docs state it is **"intended exclusively for purchasers of Claude Free, Pro, Max, Team, and Enterprise subscription plans and is designed to support ordinary use of Claude Code and other native Anthropic applications"** — and, as quoted above, third-party developers are explicitly told not to route requests through it or collect its credentials (https://docs.anthropic.com/en/docs/claude-code/legal-and-compliance, "Authentication and credential use"). The same page tells third-party developers what to use instead: **"should use API key authentication through Claude Console or a supported cloud provider"** — i.e., the third party (Pants on Fire) should hold its own key, the site-run-paid-account pattern, not a visitor-delegated one. There is no documented Anthropic mechanism that lets a third-party app make metered calls against an individual end user's own Anthropic billing. This is a confirmed absence, not silence — Anthropic's own docs describe what exists and rule out the alternative.

### 4. Prohibitions on reselling, proxying, or relaying API access through a middleman?

Yes, in the Commercial Terms of Service: **"Customer may not and must not attempt to (a) access the Services to build a competing product or service, including to train competing AI models or resell the Services except as expressly approved by Anthropic; ... or (c) support any third party's attempt at any of the conduct restricted in this sentence"** (§D.4 "Use Restrictions," https://www.anthropic.com/legal/commercial-terms). The Consumer Terms separately bar using the Services "to develop any products or services that compete with our Services, including to develop or train any artificial intelligence or machine learning algorithms or models or resell the Services" (§3, https://www.anthropic.com/legal/consumer-terms). Most directly on point is the Claude Code page's **"Customers may not pay for, resell, or intermediate Claude usage on their end users' behalf"** quoted above — "intermediate... on their end users' behalf" is close to a verbatim description of the BYOK-proxy pattern.

### 5. Security/liability language for a third party handling another party's key?

Both documents place responsibility for account activity, and for reporting compromise, on the account/key holder: the Consumer Terms say "You are responsible for all activity occurring under your Account, and you agree to notify us immediately if you become aware of any unauthorized access to your Account" (§2); the Commercial Terms say "Customer is responsible for all activity under its account. Customer will promptly notify Anthropic if Customer believes the account it uses to access the Services has been compromised..." (§D.5). Neither document contemplates or addresses a scenario where a third party (Pants on Fire) is transiently holding someone else's key on the key owner's behalf — there is no ToS carve-out or safe-harbor for that arrangement, session-only or not. Liability for misuse of the key, however it occurs, sits with the visitor as the account holder.

### Verdict: Anthropic — **Prohibited**

The weight of evidence — the Consumer Terms' explicit "may not share your... Anthropic API key... with anyone else," the Commercial Terms' anti-reselling clause, and especially the Claude Code compliance page's explicit "may not... intermediate Claude usage on their end users' behalf" / "developers may not collect, store, or intermediate... credentials" language — points to prohibited. The one open gap: Anthropic's clearest statement is framed around products embedding the Claude Code binary specifically, not generic third-party web apps that call the Messages API via SDK. **What a direct question to Anthropic developer support would need to resolve**: does the "customers may not intermediate Claude usage on their end users' behalf" rule apply generally to any third-party service that accepts a pasted API key and makes calls with it, or is it specific to Claude Code redistribution? Given the Consumer Terms' flat "don't share your API key with anyone" sentence exists independently of that question, treat the pattern as prohibited unless Anthropic says otherwise in writing.

---

## OpenAI

Primary sources used:
- OpenAI Services Agreement (the API/business/developer terms, formerly "Business Terms"), effective January 1, 2026, updated December 1, 2025 — https://openai.com/policies/business-terms/
- Usage Policies, effective October 29, 2025 — https://openai.com/policies/usage-policies/
- App Developer Terms, updated July 9, 2026 — https://openai.com/policies/developer-apps-terms/
- Apps SDK / MCP server authentication docs — https://developers.openai.com/plugins/build/auth

The Services Agreement states its own scope up front: **"This OpenAI Services Agreement only applies to use of OpenAI's APIs, ChatGPT Enterprise, ChatGPT Business, ChatGPT for Clinicians, and other services for customers who are businesses and developers, and does not apply to OpenAI services used by consumers or individuals unless specified above."** Since it explicitly names "OpenAI's APIs" as in-scope, this is the governing document for any individual's personal API key, not just for corporate accounts.

### 1. Does the ToS address an app accepting an end user's own API key and calling on their behalf?

Yes, explicitly and unambiguously. Section 3.1 "Customer Account": **"Customer will not share Account access credentials or individual login credentials between multiple users. Customer may not resell or lease access to its Account or any End User Account."** Section 3.3 "Restrictions" lists things Customer must not do, including at (g): **"buy, sell, or transfer API keys from, to, or with a third party."** (https://openai.com/policies/business-terms/, §3.1, §3.3(g)). Pasting a visitor's key into Pants on Fire's server is, on plain reading, a transfer of that API key to a third party.

### 2. Does it distinguish personal use vs. embedding a key in a public-facing app?

Yes, but only in the direction of the *provider's own* key being embedded, not an end user's. Section 2.2 "Use" explicitly grants "the right to use OpenAI's API to integrate the Services into Customer Applications and to make Customer Applications available to End Users" — the site-run-own-key pattern is fully sanctioned. There is no parallel carve-out anywhere in the Agreement for an End User supplying their own separately-obtained key to a Customer Application; §3.3(g)'s "buy, sell, or transfer API keys... with a third party" is unqualified and applies regardless of whether the transfer is between businesses or between a consenting individual and an app.

### 3. Official OAuth-based delegation mechanism for third parties to bill against a user's own OpenAI account?

Not found, and the one OAuth mechanism OpenAI does document runs the opposite direction from what would be needed. The Apps SDK / MCP server authentication docs describe ChatGPT itself acting as the OAuth *client*, authenticating to a third party's own MCP server so ChatGPT can call *that third party's* API on the user's behalf inside that third party's system (https://developers.openai.com/plugins/build/auth, "Custom auth with OAuth 2.1" and "OAuth flow"). The App Developer Terms confirm the same direction: **"The Services may send a request to your API ('App Request') on behalf of a User"** (§1.2, https://openai.com/policies/developer-apps-terms/) — OpenAI's platform is calling the developer's API, not the reverse. This is not a mechanism for a third-party site like Pants on Fire to consume OpenAI's API against a visitor's own OpenAI billing. Community discussion (OpenAI's own developer forum, and third-party GitHub issues) shows a "Sign in with ChatGPT to bring your own plan into a third-party app" feature has been requested, but no first-party OpenAI documentation confirming such a feature exists was found in this research pass.

### 4. Prohibitions on reselling, proxying, or relaying access through a middleman?

Yes, explicitly, as quoted under Q1: "Customer may not resell or lease access to its Account or any End User Account" and "buy, sell, or transfer API keys from, to, or with a third party" (§3.1, §3.3(g), https://openai.com/policies/business-terms/).

### 5. Security/liability language for a third party handling another party's key?

Section 3.1: "Customer will promptly notify OpenAI if it becomes aware of unauthorized access to the Account or the Services." Section 3.2 "End Users": "Customer is responsible for all activities that occur under its Account, including the activities of End Users with an End User Account or who access the Services through a Customer Application" (https://openai.com/policies/business-terms/). As with Anthropic, liability for account activity sits with the account/key holder (the visitor), and there is no ToS provision contemplating or protecting a transient third-party custodian of someone else's key.

### Verdict: OpenAI — **Prohibited**

This is the least ambiguous of the three. Section 3.3(g)'s "buy, sell, or transfer API keys from, to, or with a third party" and §3.1's "may not resell or lease access to its Account" describe the BYOK-paste pattern almost exactly, with no stated exception for a visitor voluntarily handing their key to a service. No official alternative delegation mechanism (an OAuth flow letting a third-party bill against a user's own OpenAI account) exists per OpenAI's own developer documentation.

---

## xAI (SpaceXAI)

Primary sources used:
- Terms of Service – Consumer, effective August 24, 2026 — https://x.ai/legal/terms-of-service
- Terms of Service – Enterprise (governs API/developer use), last updated August 14, 2026 — https://x.ai/legal/terms-of-service-enterprise
- Acceptable Use Policy, effective August 14, 2026 — https://x.ai/legal/acceptable-use-policy
- xAI news posts describing officially supported third-party OAuth integrations: https://x.ai/news/grok-opencode, https://x.ai/news/grok-kilocode, https://x.ai/news/grok-hermes

The Consumer Terms of Service state: "Our Enterprise Terms of Service govern the use of our Services for developers and businesses, including SpaceXAI APIs and PromptIDE" (https://x.ai/legal/terms-of-service) — so the Enterprise Terms are the governing document for anyone's API key, individual or company.

### 1. Does the ToS address an app accepting an end user's own API key and calling on their behalf?

Indirectly but meaningfully. The Enterprise Terms' "Permitted Users" clause states: **"Customer will ensure that each Permitted User keeps its user credentials strictly confidential and does not share them with any unauthorized person."** "Permitted Users" is defined narrowly as "employees, agents, independent contractors, and consultants" of Customer, accessing "solely on Customer's behalf" (https://x.ai/legal/terms-of-service-enterprise, "Permitted Users"). A public third-party web app such as Pants on Fire does not fit that definition, so on a plain reading, handing it a key is sharing credentials with an "unauthorized person" under xAI's own terms. Separately, the access grant itself is described as **"the limited, non-transferable (except as expressly permitted herein), non-sublicensable right to... access and use solely for Customer's business purposes"** (same section, "Access to and Use of Services") — a raw-key-paste pattern, where the visitor's access rights are effectively being exercised through Pants on Fire's server, sits uneasily with "non-transferable" and "non-sublicensable."

### 2. Does it distinguish individual personal use vs. embedding in a public third-party app?

Yes. The Enterprise Terms explicitly sanction Customer using the API "to develop integrations between the Services and Customer's own products" and to "distribute or otherwise make the Bundled Service available to Customer's end users" — again the site-run-own-key pattern (Customer holds its own key; Customer's End Users use Customer's product) — provided "Customer may only provide End Users with access to the Services as part of a Bundled Service" (https://x.ai/legal/terms-of-service-enterprise, "Access to and Use of Services"). This is structurally different from End Users bringing their own individually-obtained keys into a third party's product, which the Agreement does not describe as a sanctioned pattern anywhere found in this research.

### 3. Official OAuth-based delegation mechanism?

**Yes — and this is the one clear divergence from Anthropic and OpenAI.** xAI's own news posts document and actively promote a "Grok OAuth (SuperGrok Subscription)" sign-in flow specifically built for third-party developer tools: *"Use your SuperGrok or X Premium subscription inside OpenCode. After connecting your Grok account, start coding with Grok Build... Inside OpenCode, run /connect and pick xAI... both use your Grok subscription: xAI Grok OAuth (SuperGrok Subscription) — opens your browser to sign in. xAI Grok OAuth (Headless / Remote / VPS) — prints a code and URL for SSH or remote hosts."* (https://x.ai/news/grok-opencode, May 21, 2026). xAI has published parallel posts for other third-party tools — Kilo Code (https://x.ai/news/grok-kilocode) and Nous Research's Hermes Agent (https://x.ai/news/grok-hermes) — describing the same "connect your Grok account" OAuth pattern rather than a pasted API key. This is exactly the sanctioned alternative to raw key handling that Q3 in this ticket asks about: a consumer authorization flow that lets a third-party tool make metered calls against the end user's own subscription, rather than the tool collecting a static secret.

**What this research could not confirm from a primary source**: the technical shape of the flow (grant type, where the token is held, whether it's usable from a server-side backend versus only a local CLI/agent process) is not documented on x.ai or docs.x.ai in anything this research turned up — the specifics found elsewhere (PKCE, loopback redirect, OS-keychain-only token storage) come from third-party integrators' own docs (Hermes Agent, OpenClaw), not from xAI, and are not repeated here as confirmed fact. It is also not established whether this flow is available to arbitrary third-party developers (self-service) or only to the specific partner integrations xAI has announced. **This is the direct question to put to xAI**: is the Grok-subscription OAuth flow shown for OpenCode/Kilo Code/Hermes Agent available to any third-party developer (including a web backend like Pants on Fire's server, not just a local CLI tool), and if so, where is it documented for self-service integration?

### 4. Prohibitions on reselling, proxying, or relaying access through a middleman?

The Acceptable Use Policy prohibits "leasing, selling, reselling, distributing, distilling, manipulating... our Service, including our systems, models, or algorithms" and "scraping, harvesting or reselling any Input or Output" (https://x.ai/legal/acceptable-use-policy) — this reads as aimed at reselling access to xAI's models/outputs wholesale, not specifically at a third party using a visitor's own key on the visitor's own behalf. Two AUP lines are closer analogues but genuinely ambiguous: **"Taking unauthorized actions on behalf of others"** and **"Take unauthorized actions on behalf of others"** appear twice, under "Not complying with laws or regulations" and "Do not harm people or property" respectively — the word "unauthorized" is doing the work here, and a visitor who knowingly and voluntarily supplies their own key/OAuth-connects to Pants on Fire has arguably authorized the action, so this clause's applicability to the BYOK pattern is unclear rather than a clean prohibition. The clearest analogue to a proxying prohibition is the Enterprise Terms' "non-transferable... non-sublicensable" access grant discussed under Q1.

### 5. Security/liability language for a third party handling another party's key?

The Enterprise Terms place responsibility squarely on the Customer/key holder: "Customer will ensure that each Permitted User keeps its user credentials strictly confidential and does not share them with any unauthorized person. Customer will immediately notify SpaceXAI in writing if it becomes aware of (a) any loss, compromise, or misuse of any user ID or password; or (b) any unauthorized access to or use of the Services" (https://x.ai/legal/terms-of-service-enterprise, "Permitted Users"). As with the other two providers, there is no ToS provision addressing or protecting a transient third-party custodian of someone else's key — liability for misuse sits with the key's owner.

### Verdict: xAI — **Permitted with conditions**

Unlike Anthropic and OpenAI, xAI has a documented, actively-promoted, first-party OAuth mechanism ("Grok OAuth / SuperGrok Subscription") intended for exactly this shape of problem: a third-party tool making metered calls against an end user's own xAI billing. That is the condition: **use the OAuth subscription-connect flow, not a pasted raw API key.** A raw-key-paste implementation (the literal BYOK pattern as described in this ticket) sits on much shakier ground under the Enterprise Terms' "Permitted Users" and "non-transferable, non-sublicensable" language — closer to Anthropic's and OpenAI's prohibited posture. Before building against the OAuth flow, confirm with xAI whether it's open to arbitrary third-party developers (including a server-side web backend, not just the CLI-agent integrations xAI has publicly announced) — that detail was not found in any xAI-authored source in this research pass.

---

## Summary

| Provider | Raw API-key BYOK-paste | Official delegated alternative | Verdict |
|---|---|---|---|
| Anthropic | Consumer Terms explicitly bar sharing your API key "with anyone else"; Claude Code compliance docs bar third parties "intermediat[ing] Claude usage on their end users' behalf" | None documented — OAuth is locked to Claude Code/Claude.ai; third parties are told to use their own API key instead | **Prohibited** |
| OpenAI | Services Agreement explicitly bars "buy, sell, or transfer API keys... with a third party" and reselling/leasing Account access | None documented — Apps SDK OAuth runs the opposite direction (ChatGPT calling a third party's API, not vice versa) | **Prohibited** |
| xAI | Enterprise Terms' credential-confidentiality and non-sublicensable-access language make raw-key-paste doubtful | Yes — xAI's own news posts document a "Grok OAuth (SuperGrok Subscription)" flow built for third-party tools to bill against a user's own subscription | **Permitted with conditions** (use the OAuth flow; confirm self-service availability directly with xAI) |

All three providers place ToS liability for account/key activity on the account holder (the visitor), and none of the three documents an exception, safe harbor, or session-only handling provision for a third party that transiently holds someone else's credential — that liability allocation is a build constraint regardless of which provider's terms end up governing the final design.
