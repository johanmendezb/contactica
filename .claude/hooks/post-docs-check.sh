#!/usr/bin/env bash
# PostToolUse(Write|Edit|MultiEdit): after a change under docs/, run the docs validator quietly.
# Non-blocking: the edit already happened. Prints one summary line; on errors, exit 2 feeds the
# error lines back to the agent so it fixes them in the same turn. Fail-open on any other problem.
INPUT="$(cat 2>/dev/null)" || exit 0
FILE="$(HOOK_INPUT="$INPUT" node -e 'try{const p=JSON.parse(process.env.HOOK_INPUT||"{}");process.stdout.write(String((p.tool_input&&p.tool_input.file_path)||""))}catch(e){}' 2>/dev/null)"
ROOT="${CLAUDE_PROJECT_DIR:-$PWD}"
case "$FILE" in
  "$ROOT"/docs/*|docs/*) ;;
  *) exit 0 ;;
esac
[ -f "$ROOT/scripts/docs-check.mjs" ] || exit 0
OUT="$(cd "$ROOT" && node scripts/docs-check.mjs 2>&1)" || OUT="$OUT"
SUMMARY="$(printf '%s\n' "$OUT" | grep -E '^docs:check:' | tail -1)"
[ -n "$SUMMARY" ] || exit 0
if printf '%s' "$SUMMARY" | grep -qE ' 0 errors'; then
  echo "$SUMMARY"
  exit 0
fi
printf '%s\n' "$OUT" | grep -iE 'error|ERR' | head -8 >&2
echo "$SUMMARY" >&2
exit 2
