# Agenda and run of show

Presenter: the technical lead of the project. Format: 30 minutes of presentation, then 30 minutes of Q&A. Audience: client technical team, direction, Marketing (VP), Data, Analytics, Media. Slide content and speaker notes are in [deck.es.md](deck.es.md) (presented) and [deck.en.md](deck.en.md).

## Minute by minute

| Clock | Slide | Min | Cue | Audience focus |
|---|---|---|---|---|
| 00:00 | 1. Modernizamos el portal sin un solo apagón, ruta por ruta | 1 | Agenda, announce the demo at about minute 17 | All |
| 01:00 | 2. El problema es de negocio: velocidad, posicionamiento y leads que no podemos perder | 2 | Name the SLO figures as proposals | Direction, Marketing |
| 03:00 | 3. Una arquitectura pequeña y desacoplada, con una frontera clara con el proveedor | 2.5 | Say "CMS down does not take the site down" | Technical, Direction |
| 05:30 | 4. Migramos ruta por ruta: nunca hay un apagón | 2.5 | Say "zero downtime is a property of the mechanism" | Technical, Direction |
| 08:00 | 5. Protegemos el SEO con un inventario, redirecciones probadas y el mismo URL siempre que sea posible | 2.5 | Name tag owners (Marketing, Data, Media) explicitly | Marketing, Data, Analytics, Media |
| 10:30 | 6. Dos bases con dueños distintos: el contenido en Directus y los leads con transacción y cola | 2.5 | Last sentence sets up the demo | Data, Technical |
| 13:00 | 7. Entregamos al proveedor un paquete con evidencia, ensayado y reversible | 3 | End on "let me show it working" | Technical |
| 16:00 | 8. Demostración en vivo: un lead sobrevive a la caída del CRM y el paquete de entrega | 4 | See demo cues below | All |
| 20:00 | 9. En los primeros 60 minutos de un P0 mandan los roles, la cadencia y el retroceso del borde | 3.5 | Say the WAF limit out loud | Direction, Marketing, Technical |
| 23:30 | 10. Con un Mid y un Junior repartimos resultados, no tickets, y emparejamos lo riesgoso | 2 | Mention pairing is bounded | Direction |
| 25:30 | 11. Los agentes de IA aconsejan y redactan; las puertas deterministas y las personas deciden | 2 | "AI never touches production" | All |
| 27:30 | 12. En 12 semanas la primera rebanada queda en producción, si decidimos cinco cosas ahora | 1.5 | Read the five decisions, then stop | Direction |
| 29:00 | Buffer | 1 | Absorbs overrun, otherwise start Q&A early | |
| 30:00 | Q&A | 30 | Use the bridge phrases in the private Q&A prep | All |

Checkpoints: the demo must start by 16:30 at the latest; slide 9 must start by 21:00. If either is missed, apply the compression plan below.

## Demo cue points (slide 8, 4 minutes)

Pre-flight (before the session, outside the 30 minutes): stack up, database migrated, worker running with a short backoff base (about 2 s), mock CRM page open and refreshing, terminal in the repo root, a second terminal with the database query ready, the delivery package command tested. Command reference: `apps/lead-worker/README.md` section "Demo (3 to 4 minutes)".

| Demo time | Step | What the audience sees | Say |
|---|---|---|---|
| 0:00 | Switch to the shared screen | Terminal and CRM page | "Left terminal, right a mock CRM" |
| 0:15 | 1. Submit a lead (happy path) | `202 accepted`; the lead appears on the CRM page within one poll | "Accepted means stored" |
| 1:00 | 2. Put the CRM in `down` mode, submit another lead | Still `202`; query shows `failed_retrying` and `next_attempt_at` | "The visitor never sees the outage" |
| 2:00 | 3. Put the CRM back to `none` | Worker drains; `delivered`; CRM shows the lead once, version 1 | "Same id, so no duplicate" |
| 2:50 | 4. Generate the delivery package (`pnpm delivery:package`), list its tree, open `release.json` | Digests, migrations, rollback steps, evidence folder | "This is what the provider receives" |
| 3:45 | Switch back to slides | Slide 9 | Transition sentence |

Safe shortcut if time is short: skip step 4's tree walk and show only `release.json` (30 seconds saved).

## If the demo fails

1. Decide within 10 seconds. A failed command is not debugged live.
2. Say once: "Let me switch to the recorded output so we keep our time." No apologies, no explanation of the cause.
3. Switch to the pre-recorded output in `docs/60-specs/demo-runbook.md` once it exists (captured terminal output and screenshots of each of the four steps). Until that file exists, use the screenshots kept on the slide 8 fallback sheet.
4. Narrate the same four steps from the captured output; the speaker notes of slide 8 work unchanged.
5. If even the fallback fails, narrate from slide 6 (the leads diagram and the states) and promise the walkthrough during Q&A.
6. After the session, record the cause in the incident log of the demo runbook.

## If time overruns

Compress in this order, never touching slide 8 (demo), slide 9 (P0) or slide 12 (decisions):

| Overrun | Action |
|---|---|
| Up to 1 minute | Use the buffer; no change |
| 1 to 2 minutes | Slide 3: skip the component walk, give the three decisions only (save 0.5). Slide 10: say only the three owners (save 0.5) |
| 2 to 3 minutes | Also compress slide 5 to the 301 map and the GTM point (save 1) and slide 11 to controls only (save 0.5) |
| More than 3 minutes | Demo step 4 reduced to `release.json` only (save 0.5); slide 2 to one sentence per pain (save 0.5). Move remaining detail to Q&A |

If running early, do not add content: open the Q&A early.

## Roles in the room

- Presenter: the technical lead of the project.
- Timekeeper: someone on the team (or a phone timer) signals at 16:00 and 23:30.
- Q&A: answers are prepared in the private Q&A prep; answer in under 90 seconds, then invite a follow-up.
