---
id: OPS-runbook-p0
type: operations
title: "P0 incident runbook: edge change breaks the site"
status: draft
confidence: proposed
sources: [docs/10-product/case-analysis.md, docs/40-architecture/external-verification.md]
verified_at: n/a
updated: 2026-12-09
related: [ARCH-feature-flags, ADR-0014-feature-flags, OPS-postmortem-example, OPS-edge-change-governance, OPS-observability, OPS-raci, OPS-release-process, ARCH-availability, PROD-case-analysis]
---

# Runbook: P0, provider edge change takes the site or the lead path down

## When to use

Case fact: about two hours after the first go-live, the provider applies a WAF/CDN update; the site degrades or lead forms stop working; the VP Marketing demands answers and the direction wants an update every 15 minutes. Use this runbook for that scenario and for any outage with the same shape. Timings follow position P14 of the [case analysis](../../10-product/case-analysis.md).

## Severity definitions

Decision (proposals to agree with the client and provider):

| Level | Definition | Examples | Update cadence |
| --- | --- | --- | --- |
| P0 | Public site or the lead path is down or unusable for a significant share of visitors, or data loss is possible | Edge change blocks the site or lead form POSTs; AKS origin and fallback both unavailable | Every 15 minutes |
| P1 | Serious degradation with a workaround, or a risk to the lead pipeline | CRM outage with leads queued in the outbox; high 5xx on one slice; dead letters growing | Every 60 minutes |
| P2 | Limited impact, no lead or revenue path affected | Slow pages, one non-critical route failing, CWV regression | Next working day |

## Declaration criteria

Declare P0 when any of these is true, without waiting for certainty:

- External availability fails in 2 or more regions for 2 consecutive runs
- The synthetic test lead fails through the real edge
- A critical route returns non-200 (contract suite failing)
- The provider or the client reports the site down and we cannot disprove it within 5 minutes

Declaring and downgrading later is cheap. Declaring late is not.

## Roles

| Role | Who (default) | Responsibility |
| --- | --- | --- |
| Incident Commander (IC) | Eng lead | Decisions, timeline, owns the bridge |
| Tech Lead | Mid (lead if IC is delegated) | Diagnosis using telemetry and external checks |
| Provider Liaison | Eng lead or Mid, with the provider's on-call | Requests freeze and rollback, relays change log |
| Comms Owner | Eng lead (IC delegates comms to the Mid if the lead is deep in recovery) | The only voice to client stakeholders |
| Business Verification | Client product contact | Confirms leads and business flow work after recovery |
| Scribe | Junior | Keeps the timeline in real time, collects evidence |

One bridge (a single call plus one written channel). Nobody speaks to stakeholders except the Comms Owner.

## Minute by minute

| Window | Actions | Output |
| --- | --- | --- |
| 0 to 5 min | Declare P0. Name the roles. Open the bridge. Ask the provider to freeze all edge changes. Start the timeline. Send the **initial** message (facts only) | Roles named, bridge open, freeze requested |
| 5 to 15 min | Scope with external synthetics and telemetry: which routes, which regions, is the lead path affected. Ask the provider for the change log of the last 6 hours and compare timestamps with the first failure. Walk the decision tree below. Decide on the edge rollback. Send update 1 at minute 15 | Hypothesis, edge rollback **requested by minute 15 at the latest** |
| 15 to 30 min | Provider redeploys the previous known-good edge IaC version, or switches the offending WAF rule to Detection. Propagation can take up to about 20 minutes (Verified: external verification Q16), so expect the effect late in this window. Lead continuity: if the AKS origin is also unhealthy, the static fallback origin shows phone and WhatsApp contact. Update at minute 30 | Rollback propagating; fallback live if needed |
| 30 to 45 min | Re-verify through the real edge path until propagation completes. Do not call recovery early. Test lead end to end. Confirm outbox drained and no dead letters | Evidence of recovery |
| 45 to 60 min | Stabilize and keep the incident open for observation. Confirm the freeze stays. Send the **recovery** message. Schedule the post-mortem | Recovery update, post-mortem booked |

Limits to say out loud on the bridge:

- The static fallback origin helps only when the AKS origin is unhealthy. It does not help when Front Door or the WAF itself is the failure (see [availability](../../40-architecture/availability-and-zero-downtime.md)).
- The outbox protects only requests that reached our origin. Leads blocked at the WAF never reached us. We say so and quantify from WAF logs when we can.

## Decision tree

```mermaid
flowchart TD
  S[Alert or report:<br/>site or leads failing] --> E{External checks fail<br/>from several regions?}
  E -->|no, only one| X[Likely local or ISP.<br/>Keep watching, P2]
  E -->|yes| C{Provider change in<br/>the last 6 hours?}
  C -->|edge or WAF| ED[Edge suspected]
  C -->|none known| O{Origin health probes<br/>and app telemetry}
  ED --> ER[Request edge rollback now:<br/>previous known-good IaC<br/>or rule to Detection]
  ER --> PR[Wait propagation, re-run<br/>edge contract suite]
  O -->|AKS origin unhealthy| OR{Our last release<br/>within window?}
  O -->|origin healthy, edge returns errors| ED
  O -->|app errors only| AP[App suspected]
  OR -->|yes| RB[Roll back app:<br/>switch backend back to blue]
  OR -->|no| PL[Provider platform issue:<br/>escalate, fallback origin takes over]
  AP --> FF{Symptom maps to one<br/>flagged feature or tag?}
  FF -->|yes| KS[Turn that flag off:<br/>kill switch, no ticket,<br/>then verify and diagnose]
  FF -->|no| L{Only lead submissions fail?}
  L -->|CRM errors, outbox growing| CR[CRM suspected:<br/>leads safe in outbox,<br/>raise P1, inform client]
  L -->|no| RB
  KS --> V
  PR --> V[Verify lead path<br/>through the real edge]
  RB --> V
  PL --> V
  CR --> V
```

### Kill switches (feature flags) as a mitigation

Decision ([ADR-0014](../../90-decisions/ADR-0014-feature-flags.md)): kill switches are **pre-approved** here. The on-call engineer may turn one off without a change request and without a provider ticket, using the scoped App Configuration role (see [RACI](../ownership-raci.md)). It is the first option when the symptom maps to one feature, and it is faster and smaller than rolling the whole release back.

| Symptom | Flag | Turning it OFF does | Then |
| --- | --- | --- | --- |
| A tag or pixel degrades Core Web Vitals or breaks a page | `third-party-tags` | GTM is not loaded, even with consent; pages revalidate through `/api/flags/changed` | Inform Marketing (they lose analytics while OFF); fix the tag; turn it back ON |
| CRM misbehaves (bad data, duplicates, overload) and we want to stop sending | `lead-crm-delivery` | The worker stops delivering; leads are still accepted (202) and wait in the outbox | Alert on outbox age; inform the client and the CRM owner; turn ON and watch the backlog drain; no duplicates (idempotent upsert) |
| The new form version misbehaves | `lead-form-v2` | The v1 form renders | Diagnose; keep OFF until fixed |

Rules: record each toggle in the incident timeline with time and person; verify the effect through the real edge path (a test lead, a page fetch); do not leave a kill switch OFF without an owner and a deadline; a flag that cannot be explained by `off_behavior` in the registry is not a valid mitigation. If the flagged feature has in-flight state (see `needs_special_handling` in `flags/flags.yaml`), read its notes before turning it off.

## Provider escalation path

Contact details are placeholders to be filled and tested in week 1 (Assumption: the provider gives a 24 hour contact).

| Level | Who | When | How |
| --- | --- | --- | --- |
| 1 | Provider on-call engineer (name and phone: `<fill>`) | At declaration, minute 0 to 5 | Phone, then the ticket channel |
| 2 | Provider service manager (`<fill>`) | No acknowledgment in 10 minutes, or rollback not started by minute 15 | Phone |
| 3 | Provider account executive and client sponsor (`<fill>`) | Rollback not effective by minute 30 | Phone, with the IC and the client sponsor |

The ask is always specific: "freeze edge changes now" and "redeploy edge IaC version `<known-good>`", never "please look at it".

## Evidence preservation

The Scribe collects, before the situation changes: timestamps of first failure and each action; screenshots and output of external checks; the provider change log and the IaC diff of the suspect change; WAF logs for the window; our telemetry queries (saved, not just viewed); correlation ids of failed requests (no PII); outbox depth over time. Stored in the incident folder, referenced from the post-mortem.

## Recovery acceptance criteria

Recovery is declared only when all hold, observed through the real edge:

- External availability green from all regions for at least 15 minutes after propagation completes
- Edge contract suite passes (critical routes, redirects, headers, test lead)
- Outbox age under 2 minutes and no growth in dead letters
- Business Verification confirms a real form submission reaches the CRM
- Error rate and latency back to baseline
- The edge freeze remains in place until the post-mortem decides otherwise

## How the lead path is verified

1. Submit a test lead through the production form on the public hostname, with the marked test identity.
2. Confirm HTTP acceptance and the submission id in the response.
3. Confirm the row in the leads database with `is_test = true` and the outbox state moving to delivered (telemetry or the provider, read-only).
4. Confirm arrival in the CRM or its sandbox.
5. Review WAF logs for blocked lead POSTs in the incident window to estimate leads that never reached us.

## Communication templates

Send every 15 minutes during P0 even when there is no news ("no change, next update at HH:MM"). Never state an ETA we do not control. Fill the angle brackets.

### Initial (minute 0 to 5)

English:

> Subject: Incident <ID>: <site or service> impacted, investigating
> Status: we have declared an incident at <HH:MM>. <What users see>. 
> What we know: <facts, e.g. external checks fail from N regions since HH:MM>.
> What we do not know yet: <cause, scope>.
> Actions under way: incident team assembled, provider asked to freeze edge changes.
> Next update: <HH:MM> (15 minutes) or earlier if something changes.
> Contact: <Comms Owner name and phone>

Spanish:

> Asunto: Incidente <ID>: <sitio o servicio> afectado, en investigación
> Estado: declaramos un incidente a las <HH:MM>. <Qué ven los usuarios>.
> Lo que sabemos: <hechos, por ejemplo: las comprobaciones externas fallan desde N regiones desde las HH:MM>.
> Lo que aún no sabemos: <causa, alcance>.
> Acciones en curso: equipo de incidente reunido, se pidió al proveedor congelar cambios en el borde (edge).
> Próxima actualización: <HH:MM> (15 minutos) o antes si hay novedades.
> Contacto: <nombre y teléfono del responsable de comunicación>

### 15-minute update

English:

> Subject: Incident <ID>: update <N>
> Status at <HH:MM>: <improving, unchanged, worsening>.
> Facts: <what is confirmed since the last update>.
> Unknowns: <what we are still checking>.
> Actions: <for example: rollback of the edge change requested at HH:MM; changes of this kind can take up to about 20 minutes to take effect>.
> Business impact so far: <leads affected or protected, as known; say "not yet quantified" if unknown>.
> Next update: <HH:MM>.

Spanish:

> Asunto: Incidente <ID>: actualización <N>
> Estado a las <HH:MM>: <mejorando, sin cambios, empeorando>.
> Hechos: <lo confirmado desde la última actualización>.
> Incógnitas: <lo que seguimos verificando>.
> Acciones: <por ejemplo: se solicitó a las HH:MM revertir el cambio en el borde; este tipo de cambios puede tardar hasta unos 20 minutos en surtir efecto>.
> Impacto en el negocio hasta ahora: <leads afectados o protegidos, según se sepa; "aún no cuantificado" si se desconoce>.
> Próxima actualización: <HH:MM>.

### Recovery

English:

> Subject: Incident <ID>: service restored, under observation
> At <HH:MM> the service was verified as restored through the public path (<checks passed>).
> Cause (preliminary): <trigger in one sentence, no blame>.
> Leads: <delivered normally / queued and delivered / possible leads blocked before reaching our systems between HH:MM and HH:MM, being quantified>.
> We keep the incident open for observation until <HH:MM>. Edge changes remain frozen.
> Next update: <HH:MM>. Post-mortem: <date>.

Spanish:

> Asunto: Incidente <ID>: servicio restablecido, en observación
> A las <HH:MM> verificamos que el servicio funciona por la vía pública (<comprobaciones superadas>).
> Causa (preliminar): <detonante en una frase, sin culpas>.
> Leads: <entregados con normalidad / en cola y entregados / posibles leads bloqueados antes de llegar a nuestros sistemas entre HH:MM y HH:MM, en proceso de cuantificación>.
> Mantenemos el incidente abierto en observación hasta las <HH:MM>. Los cambios en el borde siguen congelados.
> Próxima actualización: <HH:MM>. Post-mortem: <fecha>.

### Closure

English:

> Subject: Incident <ID>: closed
> Closed at <HH:MM>. Duration: <X> minutes. Impact: <summary>.
> Summary of cause and fix: <2 to 3 sentences>.
> Preventive actions with owners and dates: <list; mandatory edge contract tests, change freeze, joint change calendar>.
> Post-mortem (blameless): <date and link>.

Spanish:

> Asunto: Incidente <ID>: cerrado
> Cerrado a las <HH:MM>. Duración: <X> minutos. Impacto: <resumen>.
> Resumen de causa y solución: <2 a 3 frases>.
> Acciones preventivas con responsables y fechas: <lista; pruebas de contrato del borde obligatorias, ventana de congelación, calendario conjunto de cambios>.
> Post-mortem (sin culpas): <fecha y enlace>.

Assumption: client communications are in Spanish, with English for the provider and for the team; confirm with the client.

## Handling the VP Marketing

| Do | Do not |
| --- | --- |
| One voice: the Comms Owner. Engineers stay on the bridge | Let engineers answer directly in side chats |
| Lead with business impact: what visitors and leads experience | Lead with technology |
| Structure every message as facts, unknowns, next update time | Mix facts with guesses |
| Say "we do not know yet" and when we will know more | Invent an ETA. A time we do not control (propagation, provider action) is never promised |
| Offer a direct short call at fixed times, aligned with the 15 minute cadence | Take ad hoc calls that pull the Tech Lead off the recovery |
| Ask Business Verification to confirm the lead flow | Declare recovery before verification through the real edge |
| Give a specific next step and who owns it | Defend the provider or point blame; the post-mortem is blameless |

If pressure rises: the IC (not the Comms Owner) escalates to the client sponsor to agree on the cadence, and restates what the team needs: time on the recovery, no parallel requests.

## After: post-mortem trigger

Every P0 gets a blameless post-mortem within 48 to 72 hours. See the [illustrative example](postmortem-p0-example.md). Corrective actions need an owner role and a due date, and feed the backlog.
