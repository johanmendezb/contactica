# Before anything: read docs/state/START.md and docs/README.md

The project memory lives in `docs/`. Start with `docs/state/START.md` (what the project is, standing
rules, lessons) and `docs/state/STATUS.md` (what is done, what is next), then `docs/README.md` (the
index) and the document for your task.

## Rules

- **Docs are the source of truth.** If code and docs disagree, fix one of them in the same change.
- **Run `pnpm docs:check` (or `node scripts/docs-check.mjs`) before and after each task.** It must end with zero errors.
- **Scope.** Work only on the three case pillars: A) migration architecture, CMS data model and SEO;
  B) CI/CD and quality when a provider controls production; C) P0 incident response, team distribution
  and AI agents. No extra themes.
- **Language.** Everything in the repo is English: code, docs, file names, commits. No em dashes
  (use commas, colons, parentheses or a plain hyphen).
- **Claim labels.** Label claims as Case fact, Verified (with URL and date), Decision or Assumption.
  Never invent client facts (SLAs, traffic, vendors, regulations).
- **Frontmatter.** Every markdown file under `docs/` carries the frontmatter defined in
  `docs/00-meta/frontmatter.md`.

## Security

- No secrets in files, commits or prompts. Use placeholders.
- Agents never receive production credentials. Production is controlled by the provider.
- Humans approve anything that touches production, schema migrations, and releases.
- Never use `git stash`. Do not commit or push unless the task says so.

## Tiered agent model

An orchestrator plans, splits the work and reviews results. Builders, reviewers and verifiers run as
subagents with an explicitly pinned, cheaper model (never inherited). Every subagent prompt carries:
full context (tree, branch, what not to touch), the files to read first, a measurable success
criterion, an output file, and ends with a one-line `VEREDICTO:`. The orchestrator reads the summary
and confirms with grep, not by reading whole reports.

## Session close

Nothing stays only in a chat. Before ending a session: update `docs/state/STATUS.md` (with how each
item was verified), add lessons to `docs/state/START.md`, update `docs/state/BACKLOG.md`, record or amend
ADRs in `docs/90-decisions/`, then run docs:check. See `docs/00-meta/maintenance.md`.

## AI harness

Agents run hub and spoke: the orchestrator session plans, integrates and commits after human review;
subagents in `.claude/agents/` (planner, builder, reviewer, verifier, docs-keeper) use pinned models.
Details: `docs/30-team-and-ai/agent-topology-and-harness.md`.

- Commands (`.claude/commands/`): `/plan`, `/spec`, `/build`, `/review`, `/verify`, `/docs-sync`,
  `/release-package`, `/incident-update`, `/postmortem`. Procedures live in `.claude/skills/`.
- Hooks (`.claude/hooks/`) block secrets, production contexts, `git stash`, force push to main and edits
  to applied migrations. Do not bypass them; `ALLOW_FORCE_PUSH=1` is set by a human only.
