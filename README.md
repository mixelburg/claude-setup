# claude-setup

My Claude Code setup: global instructions, settings, hooks, plugins, skills and MCP servers.
Snapshot of `~/.claude` with secrets and session data left out.

## Files

| File | Goes to | What |
|---|---|---|
| `CLAUDE.md`, `RTK.md` | `~/.claude/` | Global instructions: which model subagents use, working habits, RTK token-saving CLI proxy |
| `settings.json` | `~/.claude/` | Permissions, hooks, plugins, marketplaces, status line, model |
| `hooks/rtk-rewrite.sh` | `~/.claude/hooks/` | PreToolUse Bash hook: rewrites commands to `rtk` |
| `hooks/context-mode-cache-heal.mjs` | `~/.claude/hooks/` | SessionStart: heals context-mode plugin cache paths |
| `hooks/weakened-checks.mjs` | linked by `install.sh` | PreToolUse Bash hook: refuses a `git commit` that silences a check without a reason |
| `skills/` | linked by `install.sh` | My own skills, see below |
| `install.sh` | - | Links the skills and the hook, registers the hook in every profile |
| `statusline.sh` | `~/.claude/` | Status line: logged-in account + model |
| `keybindings.json` | `~/.claude/` | Custom keybindings |
| `mcp-servers.json` | `mcpServers` in `~/.claude.json` | MCP servers, keys replaced by placeholders |
| `skills.md` | - | Third-party skills and their sources |

## My skills and the commit guard

Four repos were read for ideas in December 2026. None is installed whole: most of their content overlaps with
what is here, and superpowers wants a design approved before anything is built, which is not how I work.

| Piece | What it does | Idea from |
|---|---|---|
| `doubt` | A fresh agent tries to break a costly-to-reverse decision before the code is written | [agent-skills](https://github.com/addyosmani/agent-skills) `doubt-driven-development` |
| `autoresearch` | Improve one number by experiments: one editable surface, a locked measurement, keep or revert, a holdout, a pull request a person merges | [karpathy/autoresearch](https://github.com/karpathy/autoresearch) |
| `test-instructions` | See a rule fail without it and pass with it, measure misses and false alarms | [superpowers](https://github.com/obra/superpowers) `writing-skills`, agent-skills `evals/` |
| `tidy-memory` | Consolidate Claude's file memory, locally | [claude-cookbooks](https://github.com/anthropics/claude-cookbooks) "dreaming" |
| `guard-the-bar` | Build a repo gate that notices a lowered bar; wait for conditions instead of sleeping | agent-skills `constraint-driven-development`, superpowers `condition-based-waiting` |
| `hooks/weakened-checks.mjs` | The enforced part, in every repo: no bare `@ts-ignore`, `eslint-disable`, `# noqa`, unexplained test skip or `.only` in a commit | same |

The hook reads only the lines a commit adds, and lets them through when they give a reason:

```ts
// eslint-disable-next-line no-eval -- the input is a constant
// skip: waits for the new API
```

It steps aside in a repo that has its own `scripts/weakenedChecks.check.ts`. It does not notice deleted tests or
raised limits; that needs a check in the repo, and the `guard-the-bar` skill says how to build one.
Self-test: `node hooks/weakened-checks.mjs --test`.

`~/.claude/skills/<name>` links into this clone, so an edit here is live everywhere. Orca gives each Claude account
a profile that shares `~/.claude/skills` and `~/.claude/hooks` but keeps its own `settings.json`: run `./install.sh`
again after adding one, and `./install.sh --check` to see whether anything is missing.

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

serena, context7, aws-mcp. See `mcp-servers.json`.

## Notes

- Orca and Superset hooks in `settings.json` are added automatically by those apps; they no-op when the app isn't running.
- Required tools: [rtk](https://github.com/rtk-ai/rtk), `jq`, `node`, `serena`, `uvx`.

## Install

```sh
git clone https://github.com/mixelburg/claude-setup ~/claude-setup && cd ~/claude-setup
mkdir -p ~/.claude/hooks
cp CLAUDE.md RTK.md settings.json statusline.sh keybindings.json ~/.claude/   # overwrites: back up yours first
cp hooks/rtk-rewrite.sh hooks/context-mode-cache-heal.mjs ~/.claude/hooks/
./install.sh
```
Merge `mcp-servers.json` into `~/.claude.json` and fill in the API keys.
