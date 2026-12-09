#!/usr/bin/env bash
# PreToolUse(Bash) guard. Reads the hook JSON from stdin. Exit 2 + stderr message blocks the command.
# Fail-open: any parse or runtime error exits 0 so a hook bug never breaks a session.
INPUT="$(cat 2>/dev/null)" || exit 0
HOOK_INPUT="$INPUT" node -e '
try {
  const p = JSON.parse(process.env.HOOK_INPUT || "{}");
  const cmd = String((p.tool_input && p.tool_input.command) || "");
  if (!cmd) process.exit(0);
  const block = (why) => { process.stderr.write("BLOCKED by .claude/hooks/guard-bash.sh: " + why + "\n"); process.exit(2); };

  if (/(^|[\s;&|(])git\s+(-\S+\s+|-c\s+\S+\s+)*stash\b/.test(cmd))
    block("git stash is forbidden in this repo (AGENTS.md). Commit to a branch or copy the files instead.");

  const push = cmd.match(/(^|[\s;&|(])git\s+(?:-\S+\s+)*push\b([^;&|]*)/);
  if (push) {
    const args = push[2].trim().split(/\s+/).filter(Boolean);
    const force = args.some(a => a === "--force" || a === "-f" || a.startsWith("--force-with-lease") || /^-[a-zA-Z]*f[a-zA-Z]*$/.test(a)) || args.some(a => /^\+/.test(a));
    const positional = args.filter(a => !a.startsWith("-"));
    const refs = positional.slice(1);
    const hitsMain = refs.length === 0 || refs.some(r => /(^|[:+\/])(main|master)$/.test(r) || r === "HEAD");
    if (force && hitsMain && process.env.ALLOW_FORCE_PUSH !== "1")
      block("force push to main (or to an unspecified branch) needs a human. A person sets ALLOW_FORCE_PUSH=1 in the session environment; an agent must never set it.");
  }

  if (/\bkubectl\b/.test(cmd) && /(--context[=\s]+\S*prod|use-context\s+\S*prod)/i.test(cmd))
    block("kubectl against a production context. Production is controlled by the provider; agents never touch it.");
  if (/\bhelm\b/.test(cmd) && /--kube-context[=\s]+\S*prod/i.test(cmd))
    block("helm against a production context is not allowed.");

  if (/(^|[\s;&|(])az\s/.test(cmd) && /(--subscription[=\s]+\S*(prod|PRODUCTION)|account\s+set\b[^;&|]*(prod|PRODUCTION))/i.test(cmd))
    block("az command against the production subscription. Production credentials never reach agents.");
} catch (e) { process.exit(0); }
' 
rc=$?
if [ "$rc" -eq 2 ]; then exit 2; fi
exit 0
