#!/usr/bin/env bash
# PreToolUse(Write|Edit|MultiEdit) guard. Exit 2 + stderr message blocks the write.
# Fail-open on any parse or runtime error.
INPUT="$(cat 2>/dev/null)" || exit 0
HOOK_INPUT="$INPUT" node -e '
try {
  const cp = require("child_process"), path = require("path");
  const p = JSON.parse(process.env.HOOK_INPUT || "{}");
  const ti = p.tool_input || {};
  const file = String(ti.file_path || "");
  if (!file) process.exit(0);
  const root = process.env.CLAUDE_PROJECT_DIR || p.cwd || process.cwd();
  const rel = path.relative(root, path.resolve(root, file)).split(path.sep).join("/");
  const text = [ti.content, ti.new_string].concat((ti.edits || []).map(e => e && e.new_string)).filter(x => typeof x === "string").join("\n");
  const block = (why) => { process.stderr.write("BLOCKED by .claude/hooks/guard-write.sh: " + why + "\n"); process.exit(2); };

  // 1. Applied Flyway migrations are immutable: fix forward with a new version.
  if (/^db\/leads\/migrations\/V[^\/]*\.sql$/.test(rel)) {
    let tracked = false;
    try { cp.execFileSync("git", ["cat-file", "-e", "HEAD:" + rel], { cwd: root, stdio: "ignore", timeout: 3000 }); tracked = true; } catch (e) {}
    if (tracked) block(rel + " already exists in git HEAD. Applied migrations are immutable; add a new V<next>__*.sql instead (fix forward).");
  }

  // 2. Real env files never get written by an agent (.env.example is fine).
  const base = path.basename(rel);
  if (/^\.env(\..+)?$/.test(base) && base !== ".env.example") block(base + " may hold secrets. Edit .env.example with placeholders instead.");

  // 3. Secret patterns.
  const secrets = [
    [/AKIA[0-9A-Z]{16}/, "AWS access key id"],
    [/-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/, "private key block"],
    [/gh[pousr]_[A-Za-z0-9]{36,}/, "GitHub token"],
    [/github_pat_[A-Za-z0-9_]{20,}/, "GitHub fine-grained token"],
    [/xox[abprs]-[A-Za-z0-9-]{10,}/, "Slack token"],
    [/sk-ant-[A-Za-z0-9_-]{20,}/, "Anthropic API key"],
    [/\bsk-[A-Za-z0-9]{32,}/, "API secret key"],
    [/AccountKey=[A-Za-z0-9+\/=]{20,}/, "Azure storage account key"],
    [/eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/, "JWT"],
    [/(?:password|passwd|secret|api[_-]?key|access[_-]?token|client[_-]?secret)["\x27]?\s*[:=]\s*["\x27][A-Za-z0-9\/+_.-]{20,}["\x27]/i, "hard-coded credential assignment"]
  ];
  for (const [re, name] of secrets) if (re.test(text)) block("content looks like a secret (" + name + "). Use a placeholder such as <SECRET_NAME> and read it from the environment.");

  // 4. No em dash (AGENTS.md language rule).
  if (text.indexOf(String.fromCharCode(8212)) !== -1) block("the em dash character is not allowed in this repo. Use a comma, colon, parentheses or a plain hyphen.");
} catch (e) { process.exit(0); }
'
rc=$?
if [ "$rc" -eq 2 ]; then exit 2; fi
exit 0
