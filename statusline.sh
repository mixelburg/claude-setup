#!/bin/sh
# Status line: shows the logged-in Claude account, and still feeds Orca's status hook.
payload=$(cat)

orca="$HOME/.orca/agent-hooks/claude-statusline.sh"
[ -x "$orca" ] && printf '%s' "$payload" | /bin/sh "$orca" >/dev/null 2>&1 &

if [ -n "$CLAUDE_CONFIG_DIR" ]; then cfg="$CLAUDE_CONFIG_DIR/.claude.json"; else cfg="$HOME/.claude.json"; fi
account=$(jq -r '.oauthAccount.emailAddress // empty' "$cfg" 2>/dev/null)
[ -n "$ANTHROPIC_API_KEY" ] && [ -z "$account" ] && account="API key"
model=$(printf '%s' "$payload" | jq -r '.model.display_name // empty' 2>/dev/null)

printf '👤 %s' "${account:-not logged in}"
[ -n "$model" ] && printf '  ·  %s' "$model"
