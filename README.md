# claude-setup

My Claude Code setup: global instructions, settings, hooks, plugins, skills and MCP servers.
Snapshot of `~/.claude` with secrets and session data left out.

## Files

| File | Goes to | What |
|---|---|---|
| `CLAUDE.md`, `RTK.md` | `~/.claude/` | Global instructions (RTK token-saving CLI proxy) |
| `settings.json` | `~/.claude/` | Permissions, hooks, plugins, marketplaces, status line, model |
| `hooks/rtk-rewrite.sh` | `~/.claude/hooks/` | PreToolUse Bash hook: rewrites commands to `rtk` |
| `hooks/context-mode-cache-heal.mjs` | `~/.claude/hooks/` | SessionStart: heals context-mode plugin cache paths |
| `statusline.sh` | `~/.claude/` | Status line: logged-in account + model |
| `keybindings.json` | `~/.claude/` | Custom keybindings |
| `mcp-servers.json` | `mcpServers` in `~/.claude.json` | MCP servers, keys replaced by placeholders |
| `skills.md` | - | Installed skills and their sources |

## Plugins

Enabled in `settings.json` (marketplaces in `extraKnownMarketplaces`):

- [ponytail](https://github.com/DietrichGebert/ponytail): laziest working solution
- [context-mode](https://github.com/mksglu/context-mode): keeps raw tool output out of context
- [playwright-skill](https://github.com/lackeyjb/playwright-skill): browser automation
- [claude-code-workflows](https://github.com/wshobson/agents): comprehensive-review, code-documentation, code-refactoring
- [impeccable](https://github.com/pbakaus/impeccable): frontend design
- [ui-ux-pro-max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill): UI/UX design
- [21st](https://github.com/21st-dev/claude-code-plugin): 21st.dev components

## MCP servers

mui-mcp, serena, context7, aws-mcp, figma. See `mcp-servers.json`.

## Notes

- Orca and Superset hooks in `settings.json` are added automatically by those apps; they no-op when the app isn't running.
- Required tools: [rtk](https://github.com/rtk-ai/rtk), `jq`, `node`, `serena`, `uvx`.

## Install

```sh
cp CLAUDE.md RTK.md settings.json statusline.sh keybindings.json ~/.claude/
mkdir -p ~/.claude/hooks && cp hooks/* ~/.claude/hooks/
```
Merge `mcp-servers.json` into `~/.claude.json` and fill in the API keys.
