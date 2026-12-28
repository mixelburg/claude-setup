@RTK.md

# Subagent models — don't spend Opus by default

The main session runs on Opus; subagents should not. `CLAUDE_CODE_SUBAGENT_MODEL=sonnet` in
`settings.json` makes Sonnet the default for any agent that declares no model, but plugin
agents that pin `model: opus` in their frontmatter ignore it. So pass `model` on the Agent
call explicitly:

- **haiku** — `Explore`, file/symbol lookups, "find where X lives", grep-style sweeps,
  summarising logs or command output, `web-fetch` page reads, `statusline-setup`.
- **sonnet** — everything else by default: `general-purpose`, `Plan`, code reviewers
  (`*-code-reviewer`, `conventions-reviewer`), docs/refactor agents, implementation work,
  workflow agents. Every `comprehensive-review:*` agent (`code-reviewer`,
  `security-auditor`, `architect-review`) always runs on Sonnet, never Opus: user decision
  2026-12-14.
- **opus** — only when the stakes justify it outside `comprehensive-review:*`, or when a
  Sonnet pass came back shallow on a genuinely hard problem. Say in one line why Opus was
  chosen.

Forks (`subagent_type: "fork"`) always inherit the parent model — prefer a fresh Sonnet/Haiku
agent with a good brief over a fork when the task doesn't need the full conversation.
A user, project CLAUDE.md or skill that names a model for an agent wins over this.

# Working habits, in every repo

- **Never lower the bar to get to green.** No bare lint or type suppression, skipped or deleted
  test, or raised limit: fix the cause, or write the reason next to it. A hook refuses a
  `git commit` that adds one without a reason. New repo or flaky tests: `guard-the-bar` skill.
- **In tests, wait for the condition, not for a time.** A fixed sleep needs a comment saying why.
- **Before a costly-to-reverse decision** (migration, access rules, money, auth, public API,
  deleting data), run the `doubt` skill, before writing the code.
- **Improving a number by repeated experiments**: `autoresearch` skill. It ends in a pull request
  you never merge yourself.
- **Changing a skill, agent or CLAUDE.md rule**: `test-instructions`. Messy memory: `tidy-memory`.

These skills, the hook and the installer live in `~/claude-setup` (public repo): edit them there,
and never put project names, hosts or customer data in it.
