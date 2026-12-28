#!/bin/sh
# Links this repo's own skills and commit guard into ~/.claude, and registers the guard in ~/.claude/settings.json
# and in every Orca Claude profile, which keeps its own copy of that file. Safe to run again, for example after
# adding a profile. Skills are links, so editing them here changes them everywhere.
# ./install.sh --check reports what is missing and changes nothing.
set -eu
repo=$(cd "$(dirname "$0")" && pwd)
claude="$HOME/.claude"
check=0; [ "${1:-}" = "--check" ] && check=1
missing=0

link() { # source target
  [ "$(readlink "$2" 2>/dev/null || true)" = "$1" ] && return 0
  if [ $check = 1 ]; then echo "missing: $2"; missing=1; return 0; fi
  if [ -e "$2" ] || [ -L "$2" ]; then echo "already there and not ours, left alone: $2" >&2; missing=1; return 0; fi
  mkdir -p "$(dirname "$2")"; ln -s "$1" "$2"; echo "linked $2"
}
for s in "$repo"/skills/*/; do s=${s%/}; link "$s" "$claude/skills/$(basename "$s")"; done
link "$repo/hooks/weakened-checks.mjs" "$claude/hooks/weakened-checks.mjs"

cmd='node "$HOME/.claude/hooks/weakened-checks.mjs"'
for f in "$claude/settings.json" "$HOME/Library/Application Support/orca/claude-profiles"/*/home/settings.json; do
  [ -f "$f" ] || continue
  jq -e --arg c "$cmd" 'any(.hooks.PreToolUse[]?.hooks[]?; .command == $c)' "$f" >/dev/null && continue
  if [ $check = 1 ]; then echo "hook missing: $f"; missing=1; continue; fi
  cp -p "$f" "$f.bak-weakened-checks"
  jq --arg c "$cmd" '.hooks.PreToolUse = ((.hooks.PreToolUse // []) + [{matcher:"Bash",hooks:[{type:"command",command:$c,timeout:10}]}])' "$f" > "$f.new"
  cat "$f.new" > "$f"; rm "$f.new"; echo "hook added: $f"
done
[ $missing = 0 ] && echo "ok" || exit 1
