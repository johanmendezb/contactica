# Presentation

The 30-minute technical proposal (then 30 minutes of Q&A) for the client's technical team and leadership.

## What is here

| File | Content |
|---|---|
| [deck.es.md](deck.es.md) | The deck in Spanish (the one presented): per slide, headline, on-slide text, visual, speaker notes, timing, transition |
| [deck.en.md](deck.en.md) | The same deck in English, same structure |
| [agenda-and-run-of-show.md](agenda-and-run-of-show.md) | Minute-by-minute run of show, demo cues, demo failure plan, overrun plan |

## How the deck is built

The Markdown files are text only. A design step later turns `deck.es.md` and `deck.en.md` into slides, generated as PPTX and PDF. Each slide carries one headline, at most about 35 words of on-slide text and one visual. The "Visual" field names the source diagram (file and heading) and asks for a simplified version of at most 12 nodes. Speaker notes stay in the notes of each slide and are not shown on screen.

Language rules: neutral Spanish, no em dashes. Claims follow the repo labels (Case fact, Verified, Decision, Assumption); the SLO figures are proposals for discussion.

## Traceability: case ask to slide

Ask identifiers follow `docs/10-product/case-analysis.md`, section 3.

| Case ask | Slide(s) |
|---|---|
| Business impact before technical detail (D4 to D6) | 1, 2 |
| A1 to A3: gradual migration, zero downtime, coexistence | 3, 4 |
| A4 to A9, A10: schemas, collections, relations, scalability | 6 |
| A11: clean migration of existing content | 6 |
| A14: SSR/SSG/ISR per page type | 5 |
| A12, A13, A15 to A17: SEO impact, 301 map, metadata, sitemaps, structured data | 5 |
| A18: Core Web Vitals against GTM | 5 |
| D1 to D3: architecture, CI/CD and ERD diagrams | 3, 7, 6 |
| B1 to B4: validate quality, schema, security, performance before handoff | 7 |
| B5, B6: fewer blockers and emergency rollbacks | 7, 8 |
| C1: P0 first 60 minutes and pressure/communication | 9 |
| C2: unblocking the provider | 9 |
| C3: restore or rollback protocol | 9 |
| C4: post-mortem deliverable | 9 |
| C5: distribution for 1 Mid and 1 Junior | 10 |
| C6 to C8: AI agents, tools, MCPs, rules, CI integration, human controls | 11 |
| Roadmap and decisions required from the client | 12 |
| Live demo (lead survives CRM outage, delivery package) | 8 |

Coverage: all 7 explicit asks (migration and coexistence, schemas/ERD, SEO, CI/CD, P0, Mid/Junior distribution, AI agents) have a dedicated slide.

## Build the files (PPTX and PDF)

The generator lives in `presentation/build/` and has its own `package.json` (outside the pnpm workspace).

```bash
cd presentation && npm install --no-workspaces   # once: pptxgenjs and playwright-core
node build/build-all.mjs                         # diagrams + PPTX + PDF, Spanish and English
node build/build-all.mjs --skip-diagrams         # reuse rendered diagrams (faster)
```

Root shortcut to add to the root `package.json`: `"deck:build": "node presentation/build/build-all.mjs"`.

Outputs in `presentation/dist/`: `contactica-modernizacion-es.pptx|pdf` and `contactica-modernization-en.pptx|pdf`.

- Text, headlines and speaker notes are read from `deck.es.md` and `deck.en.md`; the visual labels live in `build/content.mjs`.
- Mermaid sources: `diagrams/<name>.<lang>.mmd`, rendered to `assets/` (SVG and 2x PNG) by `build/diagrams.mjs` with the theme in `build/mermaid-config.json`. The P0 timeline, team ownership, roadmap and demo steps are native shapes, not Mermaid.
- The PDF is rendered from an HTML twin of each slide (same coordinates, Arial) with headless Chromium (`build/html-to-pdf.mjs`), because Keynote automation hung. Slide thumbnails for review go to `build/thumbs-<lang>/`.
- Fonts: Arial in both PPTX and PDF so the two look the same.
