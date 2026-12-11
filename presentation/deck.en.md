# Web platform modernization, technical proposal

A 30-minute presentation (plus 30 minutes of Q&A) for the client's technical team and leadership. Presented by Johan Méndez. This is a faithful translation of `deck.es.md`; the Spanish deck is the one presented.

Conventions. SLO figures are proposals for discussion, not commitments or client facts. Anything not from the case is labeled an assumption or a decision.

Total time of 30 minutes (29 of content, including the 4-minute demo, plus 1 of buffer).

---

## 1. Modernizing without stopping operations

**On-slide text**
- Agenda (business, architecture, migration and SEO, data and leads, CI/CD and demo, P0 incident, team and AI agents, roadmap and success measures)

**Visual**
Clean cover with the title and a one-line agenda in six milestones (business, architecture and migration, data and leads, delivery with demo, P0 incident, team and agents with roadmap). Mark the live demo with an icon.

**Speaker notes**
Good morning, and thank you for your time. I'm Johan Méndez, and I will present how I propose to modernize the portal and the microsites over the next quarter.

I will follow an order designed for this room. I start with the business, which problem we solve and how we will know we succeeded. Then I move to the architecture, how we migrate without stopping operations, how we protect organic search ranking, and how we model data and leads. About halfway through I will give you a live demonstration of about four minutes, a lead that survives a CRM outage, and the delivery package the provider would receive. Then I work through the critical scenario of the first sixty minutes, how I distribute work between a Mid and a Junior developer, how we use AI agents with human controls, and I close with the roadmap and how we will measure the quarter's success.

One note on honesty, where the case does not give a fact, I call it an assumption, and the numeric targets you will see are proposals for discussion, not promises. At the end there are thirty minutes for your questions and I want them to be demanding.

**Timing** 1 min

**Transition** Let us start with what matters to leadership, which business problem we are solving.

---

## 2. A business problem, with speed, search ranking and leads at stake

**On-slide text**
- Today, monolithic WordPress, plugins and tags that slow Core Web Vitals and SEO
- Changing a CRM form is slow and regression-heavy
- Success (proposal), critical routes 99.9%, leads accepted 99.95%, LCP 2.5 s

**Visual**
Three cards "pain, business effect, success measure", (1) CWV and SEO, less organic traffic, LCP/INP/CLS at the 75th percentile; (2) operational rigidity, slow campaigns, forms as content; (3) third-party production, outage risk, proposed SLOs. Bottom band, "zero tolerance becomes measurable objectives".

**Speaker notes**
The case describes three pains, and each has a business cost. First, plugins and analytics tags degrade Core Web Vitals, and that penalizes organic ranking, which is customer acquisition without paid media. Second, any structural change or new CRM form takes too long and requires heavy regression testing. Marketing waits weeks for something that should be content. Third, production is controlled by an external provider, with formal approvals and no real-time log access, so every release is slow and every incident is opaque.

There is a key phrase in the case, zero tolerance for outages. I translate it into measures we can monitor, because promising an absolute zero would be dishonest when a third party operates the network edge. For discussion, I propose, monthly availability of critical routes of 99.9%, lead acceptance of 99.95%, and Google's thresholds at the 75th percentile, with an LCP of 2.5 seconds. These are proposals, not client data. In week one we measure the real baseline.

**Timing** 2 min

**Transition** With those measures in mind, let us look at the architecture that makes them possible.

---

## 3. A small, decoupled architecture with a clear boundary with the provider

**On-slide text**
- Front Door + WAF as the single entry
- Next.js, Directus and a lead worker, three workloads on AKS
- Managed PostgreSQL and Redis; the CRM is never on the visitor's path

**Visual**
Simplified version (11 nodes at most) of `docs/40-architecture/target-architecture.md`, opening diagram. Visitor, Front Door + WAF, WordPress (legacy), Next.js web, Directus (cms), lead-worker, PostgreSQL (content and leads databases), Redis, CRM, static fallback origin (Blob), and a band "Delivery package (engineering) applied by the provider". No Key Vault, Monitor or blue/green in this drawing.

**Speaker notes**
This is the target architecture, deliberately small. Everything enters through Azure Front Door with WAF, which decides which origin answers each route. WordPress for what we have not migrated yet, and Next.js for what we have. Next.js runs on Kubernetes in Azure, AKS, next to Directus as the CMS and a worker that delivers leads to the CRM. Three workloads, no microservices and no service mesh, because a three-person team cannot sustain that complexity. PostgreSQL and Redis are managed services outside the cluster.

Three decisions to highlight. One, pages are pre-rendered and cached, so if Directus goes down, editing stops but the public site does not. Two, the CRM is not on the visitor's path, the form writes to our database and a worker delivers later. Three, the boundary with the provider is organizational, we deliver a versioned package with immutable images, manifests and evidence; the provider applies it with its own credentials. We chose AKS on technical merit, because it lets us verify the new version before traffic and roll back in seconds, and we keep Azure Container Apps as the alternative if the provider does not operate Kubernetes.

**Timing** 2.5 min

**Transition** And this architecture is built next to WordPress, not in its place overnight. Let us see how.

---

## 4. Without stopping operations, in five layers

**On-slide text**
- Route-by-route migration, each route goes back to WordPress in minutes
- Blue/green on AKS, rollback in seconds
- Three Azure zones, a zone failure does not take the site down
- Static fallback, if the cluster does not respond, Front Door serves the essentials
- Lead queue, if the CRM goes down, no accepted lead is lost

**Visual**
Five uniform cards, each with the layer name and one line of what it protects. No route diagram. The strangler fig, DNS and the multi-cloud decision live only in the notes. Source `docs/40-architecture/edge-routing-and-coexistence.md`.

**Speaker notes**
This answers the question on migration and coexistence with zero downtime. The technique is called strangler fig, the new platform grows around the old one and replaces it in parts. Front Door remains the single public entry and decides per route. A whole section, for example the blog or a product, moves to the new origin with a configuration change. WordPress stays alive for everything else and there is no DNS change and no big-bang day.

Each migration has a cycle. URL inventory, build, validation on a preview URL comparing against the original, the route change as a reviewed change request, an observation window, and only then retiring the WordPress route. Rollback is pointing the route back to WordPress, and that takes minutes.

To be precise, zero downtime is a property of the mechanism, not an absolute promise. It is built in layers, route-by-route migration, blue/green releases inside AKS (one switch, verified before traffic, rollback in seconds), three availability zones, a static fallback and the lead queue. We rejected multi-cloud because the shared database would remain a single point of failure and it would add a second provider to coordinate. One condition, the provider must manage these routes as versioned code; it is part of the edge change governance agreement.

**Timing** 2.5 min

**Transition** Moving routes without losing ranking is the real risk. Let us see how we protect it.

---

## 5. We protect SEO in every migration

**On-slide text**
- URL inventory (sitemaps, Search Console and analytics)
- 301 redirects tested in CI, no chains and no 404s
- The same URL whenever possible
- Metadata, sitemaps and structured data per page
- GTM off the critical path and Search Console watched after every migration

**Visual**
Three-row table "page type, rendering, reason" (home, product and landing with SSG/ISR; articles with ISR; search and simulators with SSR only if needed). Below, five numbered steps. Draft-mode preview is editorial, not SEO, so it stays out of the table. Source `docs/10-product/case-analysis.md`, positions P7 to P9.

**Speaker notes**
It has to be said clearly, a technology migration is a risk event for SEO. Our goal is neutral first and positive afterwards, thanks to the speed improvement.

The five steps on the slide rest on these pieces, and the table shows how we render each page type. Draft-mode preview exists for editors, it is not an SEO topic. First, a complete URL inventory from the WordPress crawl, sitemaps, Search Console and the most visited pages. Second, a 301 redirect map in git, tested on every change, every old URL answers 200 or a single permanent redirect, with no chains and no 404s, kept for at least twelve months. We keep the same URLs whenever we can. Third, rendering per page type, home, products and landings static with incremental regeneration when content is published; articles with ISR; and SSR only where the page truly depends on the request. Fourth, dynamic metadata with canonical, one sitemap per site and structured data, organization, breadcrumbs, FAQ, article and financial product.

Fifth piece, Core Web Vitals against GTM. With Marketing, Data and Media we inventory tags with an owner for each, remove dead ones, load GTM off the critical path and behind consent, and set a performance budget in CI. We never remove a tag without its owner's sign-off, so we do not lose measurement. Server-side tagging we evaluate later, with data.

**Timing** 2.5 min

**Transition** For all this to be content and not code, we need a well-thought data model. That is the next point.

---

## 6. Two databases with different owners, content in Directus, leads with a transaction and a queue

**On-slide text**
- Content, pages with reusable blocks, products, articles, forms, settings and SEO
- Leads, submission, outbox and attempts, in a separate database with isolated personal data
- Accepted = stored, a CRM outage loses no leads

**Visual**
Two panels. Left, simplified content ERD (8 entities, sites, pages, pages_blocks, financial_products, articles, forms, form_fields, seo_metadata), based on `docs/50-data/erd.md`, sections "Content database" and "page builder detail". Right, leads ERD (3 tables, lead_submission, lead_outbox, lead_delivery_attempt) with the states pending_delivery, failed_retrying, delivered, dead_letter, based on `docs/50-data/erd.md` ("Leads database") and `docs/20-domain/lead-lifecycle.md`. 11 nodes in total.

**Speaker notes**
This slide answers the schemas and data model part. Directus works on PostgreSQL, so our diagram is literally the database. On the left, the content model, a site has pages, and each page is composed of reusable blocks, such as hero, text, call to action or FAQ. There are also financial products with versioned legal disclaimers, articles with authors and categories, forms defined as content, per-site settings and reusable SEO metadata. That is 24 collections, within the free tier limit for the demo; with a commercial license that limit is revisited.

To migrate content cleanly, a script maps the WordPress export, does a dry run and produces a validation report; a person samples it.

On the right, the leads, in another database. The reason is twofold, nobody else touches personal data, and each tool owns its own part, Directus the content and Flyway, with forward-only migrations, the leads. The key is that the form stores the submission and an outbox row in a single transaction and answers "accepted" only after commit. A worker delivers to the CRM with retries. If the CRM goes down, the lead waits; it is not lost. That is exactly what we will see in the demo.

**Timing** 2.5 min

**Transition** All this reaches production through a package the provider applies. Let us see how we validate it before handing it over.

---

## 7. We hand over a rehearsed, reversible package

**On-slide text**
- Deploy is not release

**Visual**
Only the CI/CD pipeline diagram, six nodes (pull request gates, build once, staging rehearsal, delivery package, human approval, the provider applies). Below, the release-class table labelled "Deploy is not release" with the high-uncertainty row highlighted (flag on, 5/25/100%, off without a deploy). The fixed apply order lives only in the notes. Source `docs/70-operations/ci-cd-pipeline.md` and `docs/70-operations/release-process.md`, "Release classes".

**Speaker notes**
This is the answer to the deployment pillar. Since the provider controls production, our job is to hand over something so well verified that applying it is routine, not a bet.

While I show the diagram and the flags row I say three things. We validate quality, schema, security and performance before handoff. The provider applies, and we never hold production credentials. And deploy is not release, feature flags are turned off without a deploy.

GitHub Actions validates everything on our side. On every pull request, as blocking gates, types, unit tests and integration tests with a temporary database, schema integrity with Directus and Flyway, end-to-end tests of the critical journeys, accessibility, Lighthouse budgets, the redirect map, and scans for secrets, dependencies and code. When it reaches main, the image is built once, scanned, a bill of materials is generated and it is signed. Then exactly that image is rehearsed in staging, including a rollback rehearsal.

The result is a versioned, immutable package, manifests with digests, migrations, schema snapshot, smoke tests the provider runs without access to our repository, rollback steps and an evidence directory. Evidence instead of trust. That is how we reduce blockers, the provider knows what changes and how to undo it. The order of application is fixed, additive migrations, new green deployment, smoke tests, one traffic switch, approved once, observation; green was verified before traffic and rollback takes seconds. If something fails, we return to the previous digest. Databases only move forward; rollback is app version N-1, compatible with the expanded schema.

One image, built once, identified by digest, what we test is what runs.

The strategy depends on the release class, declared in the package and approved in the change request. Standard, the default, blue/green with one switch, verified on a preview hostname before any user traffic, rollback in seconds. Low-risk patch, such as copy, style or a minor dependency patch, a rolling update of the active color, cheaper and faster, with rollback in minutes; CI rejects the class if the diff touches migrations, flags, the CMS snapshot or the contracts. Hotfix during a P0 or P1, the same blue/green, expedited, with smoke tests on the preview only and a short window. High-uncertainty feature, such as the quote simulator or a wallet, deployed dark with the flag off, then exposed to internal users, 5%, 25% and 100%; rollback is turning the flag off, with no deploy and no provider step.

That is a feature-level canary, every percentage step is ours, audited per feature. An infrastructure canary, a weighted traffic split, is not adopted in the first quarter, every percentage step would be a provider change and an approval, and it needs sustained traffic per route and automated analysis. Schema changes go as expand and contract across releases; edge changes follow edge governance.

Deploy is not release. New or risky features ship behind a feature flag that we turn off in production without a deploy or a provider ticket, using a narrow role agreed in the RACI, with every toggle audited. Each flag declares up front what happens when it is off, a new quote simulator or a wallet integration needs special handling, so it is designed for that before go-live. Blue/green reverts a deploy; a flag turns off one feature afterwards.

**Timing** 3 min

**Transition** Better than describing it, let me show it working.

---

## 8. Live, a lead survives the CRM outage

**On-slide text**
- 1. Lead accepted and delivered
- 2. CRM down or flag off, the visitor gets "accepted", the lead waits
- 3. CRM back, delivery without duplicates
- 4. The delivery package, inside

**Visual**
Shared screen, not a static slide, terminal and the mock CRM page side by side. The slide shows the seven steps and the inner diagram, with no plan B banner (see `presentation/agenda-and-run-of-show.md` for the time cues and the fallback plan).

**Speaker notes**
I am switching to my screen. On the left I have a terminal, and on the right the page of a mock CRM that refreshes every two seconds.

Step one. I submit a lead through the form. I get "accepted" and within seconds it appears in the CRM. Step two. I turn the CRM off, so it now answers with an error. I submit another lead. The visitor still gets "accepted", because the lead is already durably stored. In the database query you can see the retrying-failure state and the next retry time. Variant, instead of stopping the CRM, I turn off CRM delivery with a flag; the lead is still accepted and waits, and when I turn it on it is delivered. Step three. I turn the CRM back on. The worker retries, the lead moves to delivered and it appears in the CRM exactly once, with version one, no duplicates, because the lead identifier travels as an idempotency key. Step four. I generate the delivery package and show you its contents, which include the version file with digests, the migrations, the rollback steps and the test, security and performance evidence. It is what the provider would receive.

Two honest clarifications, the CRM is a simulator, the real one we define with you; and this mechanism protects leads that reach our origin. What the firewall blocks earlier does not reach us, and that is why the next section covers it.

Plan B, for me only. If the live demo fails, I show the recorded output from docs/60-specs/demo-runbook.md and narrate the same steps.

**Timing** 4 min

**Transition** That last clarification takes us straight to the hardest scenario in the case, the provider's firewall takes the portal down.

---

## 9. The first 60 minutes of a P0

**On-slide text**
- Agents during the incident
- Incident analyst, reads telemetry read-only and proposes hypotheses with evidence
- Update writer, a draft every 15 minutes, a person sends it
- Post-mortem assistant, orders the timeline
- AI proposes, a person decides and acts

**Visual**
Horizontal 0-60 timeline with five segments (0-5 declare and roles; 5-15 scope and first update; 15-30 rollback and lead fallback; 30-45 verify through the real edge; 45-60 stabilize and recovery update). Below, a compact "Agents during the incident" row with three agents and the note "AI proposes, a person decides and acts". The four roles and the three key points live only in the notes. Source `docs/70-operations/runbooks/p0-incident-runbook.md`, "Minute by minute".

**Speaker notes**
Minute 0 to 5. I declare the P0 without waiting for certainty, because declaring and downgrading later is cheap and declaring late is not. I name the roles, commander, tech lead, provider liaison, a single communications voice and a scribe. I open a single bridge and ask to freeze edge changes. Minute 5 to 15, with our external monitors, which do not depend on the provider, I scope which routes and regions fail, ask for the change log and cross-check timestamps. The first update goes out, with facts and no invented ETA. Minute 15 to 30. I request the rollback, meaning redeploy the last known-good edge configuration, or switch the WAF rule to detection mode. Since propagation can take up to about twenty minutes, I do not declare victory early. I activate the alternate contact path. Minute 30 to 60. I verify through the real edge, test a lead end to end and send the recovery update.

With the provider I unblock coordination through a prior agreement, a joint runbook, a change calendar and contract tests after any change. An uncomfortable truth, leads blocked by the WAF never reached us, and we say so and quantify it with their logs. A kill switch is one more mitigation option. Afterwards, a blameless post-mortem with timeline, impact, cause and actions with owners.

Three key points to say while I show the timeline. One bridge, one voice, an update every 15 minutes even with no news. Request the edge rollback before minute 15, with propagation up to about 20 minutes. Blameless post-mortem in 48 to 72 hours, with actions and owners. The four roles are commander, tech lead, provider liaison and communications with a single voice.

During the incident I lean on three AI agents. The incident analyst reads telemetry read-only and proposes hypotheses with evidence. The update writer prepares a draft every 15 minutes and a person sends it. The post-mortem assistant orders the timeline. The agents use read-only access through MCP and never receive production credentials. AI proposes, a person decides and acts.

**Timing** 3.5 min

**Transition** An incident like that is handled by a small team. Let me show how I organize it.

---

## 10. Each person owns an outcome

**On-slide text**
- Lead, architecture, CI/CD, package, provider, lead pipeline
- Mid, rendering and migration, 301 map, integration, E2E and regression
- Junior, blocks, accessibility, SEO, fixtures; everyone tests their own code

**Visual**
Three columns (Lead, Mid, Junior) with "owns", one "Tests" row per person and "decides alone". A strip stating "everyone writes unit tests for their own code (Definition of Done)" and a bottom strip with 4 "done in pairs" items (301 map of each migration, schema migrations, form and CRM adapter, edge contract tests). Source `docs/30-team-and-ai/team-ownership.md`.

**Speaker notes**
This slide answers how I would distribute work with a Mid-level and a Junior developer. The principle is to delegate outcomes, not tickets, each person owns a workstream, with clear limits on what they decide alone and what they decide with others.

As lead, I carry the architecture and decision records, CI/CD and the delivery package, the provider interface, and the critical lead path, because an error there loses money. The Mid owns, end to end, content rendering and migration, the Directus to Next.js data layer, the WordPress scripts and the redirect map, and is my deputy in incidents. The Junior builds the block library, the metadata and structured data, the accessibility checks and the validation reports between source and target; that is high-value, bounded work.

Testing has owners too. Every engineer writes unit tests for their own code, it is part of the Definition of Done. The Mid owns integration tests (the Directus data layer, the leads route against a real database, the worker against a mock CRM), the end-to-end critical journeys with Playwright, and the regression suite per migration. URL parity and an HTML and metadata diff between the old and the new site. The Junior owns unit tests of the block library, accessibility checks (axe in CI plus a manual keyboard pass), SEO regression checks and the test fixtures, and pairs with the Mid on E2E. I own the test strategy and the CI gates, the contract tests (CRM adapter and the edge suite with the provider) and release verification.

Weekly sync with the provider (daily in go-live weeks). The reason, provider changes need lead time for formal approvals, and a fixed slot keeps a joint change calendar, which avoids uncoordinated edge changes like the one in the P0 scenario.

To avoid becoming a bottleneck with the Junior, pairing is intentional and limited. I do it on the first migration of each area and on eight risky items, and the Mid is second reviewer of their pull requests. Documents and ADRs get knowledge out of a single head. The real risk is overload; that is why scope is strict.

**Timing** 2 min

**Transition** That team does more with AI agents, as long as we control them well.

---

## 11. AI works as a system, with a hub that orchestrates, bounded specialists and gates that decide

**On-slide text**
- Specialists never talk to each other, everything goes through the hub
- CI decides and a person approves; AI never touches production

**Visual**
Native hub-and-spoke diagram, the hub (orchestrator run by the engineer) in the center; specialists, planner, builder, reviewer, verifier, docs-keeper; on demand, migration, SEO, incident. Below, the 360 lifecycle as seven chips with their command (Plan /plan, Specify /spec, Build /build, Review /review, Verify /verify, Document /docs-sync, Deliver /release-package) and the five harness layers, context, procedure, guardrails (hooks), verification (gates), human approval. Source `docs/30-team-and-ai/agent-topology-and-harness.md`.

**Speaker notes**
The case gives total freedom to propose AI agents, and I propose using them as a system, not as a chat. There is a hub, an orchestrator session run by an engineer. It hands work to bounded specialists, planner, builder, reviewer, verifier and docs-keeper, and on demand content migration, SEO and incidents. The specialists never talk to each other, everything goes through the hub, so there is one source of truth and every decision is audited in a single record.

The lifecycle has seven steps, each with a command, plan, specify, build, review, verify, document and deliver. Commands and skills encode how the team works, so a schema change or a migration is done the same way by anyone. Hooks block before damage, secrets, production, force push and edits to migrations already applied. Deterministic gates, the same ones as CI, decide whether it passes; a person approves. AI never touches production.

This repository was built this way. For the Mid and the Junior it means the same context, the same procedure and the same gates as the Lead, they deliver with quality without depending on how well they phrase a prompt.

**Timing** 2 min

**Transition** I close with the quarter calendar and how we will measure success.

---

## 12. In 12 weeks, the first migration in production

**On-slide text**
- Weeks 1-2 discovery; 3-4 foundation; 5-7 first migration; 8-9 controlled rollout; 10-12 expand
- Five measures, speed of migrated pages, organic traffic, lost leads, time to launch a form, releases with a proven rollback

**Visual**
Five-phase bar (12 weeks) with one readable line per phase, taken from `docs/10-product/quarter-roadmap.md` (gantt diagram and "Phases" section). Below, five measures with a plain label and a dark target line, no invented figures.

**Speaker notes**
The quarter has five phases. Weeks one and two, discovery, decisions, access and baselines for performance, traffic and leads. Three and four, foundation, with the pipeline, a rehearsed test package in staging and the content model. Five to seven, the first migration, with forms as content, the lead queue, the 301 map and edge contract tests. Eight and nine, controlled rollout, with a change freeze after go-live and the P0 runbook rehearsed. Ten to twelve, second migration and tag cleanup with sign-off from their owners. It is an ambitious plan for three people, which is why we start with the lead path and leave the microsites for last.

This is how we measure the quarter's success, always against a baseline we set in the first two weeks, without promising figures we do not have today. One. Core Web Vitals at the 75th percentile for migrated routes, against that baseline. Two, organic traffic on those routes, stable or better. Three, zero accepted leads lost. Four, the time to create a new form as content, from weeks to days. Five, every release with a rollback rehearsed before it ships. Thank you; I am ready for your questions.

**Timing** 1.5 min

**Transition** We open the floor for questions.

---

## Time summary

| # | Slide | Min |
|---|---|---|
| 1 | Title and agenda | 1 |
| 2 | Business and success | 2 |
| 3 | Target architecture | 2.5 |
| 4 | Migration and coexistence | 2.5 |
| 5 | SEO protection | 2.5 |
| 6 | Data and leads | 2.5 |
| 7 | CI/CD and delivery package | 3 |
| 8 | Live demo | 4 |
| 9 | P0, first 60 minutes | 3.5 |
| 10 | Team | 2 |
| 11 | AI agents | 2 |
| 12 | Roadmap and success measures | 1.5 |
| | Buffer | 1 |
| | **Total** | **30** |
