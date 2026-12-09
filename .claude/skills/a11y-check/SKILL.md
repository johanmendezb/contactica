---
name: a11y-check
description: Use when adding or changing interactive UI, forms, navigation, images or colors, to check accessibility with axe and manual keyboard review.
---

# Accessibility check

## Procedure
1. Semantics first: landmarks, heading order, labels tied to inputs, error text linked with aria-describedby, alt text that describes purpose (empty alt for decoration).
2. Keyboard: every control reachable and operable, visible focus, no traps, logical tab order.
3. Contrast and motion: respect the tokens already in apps/web; honor prefers-reduced-motion.
4. Run the axe scan through the Playwright suite (`pnpm e2e`); serious and critical violations block.
5. Describe the manual keyboard pass in the PR (what was tried, result).

## Gate
axe serious and critical = 0 (docs/80-quality/definition-of-done.md), `pnpm e2e`, `pnpm lint`.

## Never
Disable a rule to get green; use placeholders as labels; rely on color alone; generate alt text for editorial content without an editor approving it.
