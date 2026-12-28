---
name: test-instructions
description: Use when writing or changing a skill, an agent definition or CLAUDE.md rules, when trimming instructions, or when asked whether a rule, reviewer or skill actually works.
---

# Test instructions

An instruction nobody tested is a guess. After superpowers' `writing-skills` and agent-skills' `evals/`.

- **Prefer a check to a rule.** If a script can detect it, write the script and shorten the prose.
- **See it fail first.** Run the task on a fresh agent without the rule. If it already behaves, don't add the rule.
- **Then see it pass** with the rule, same prompt. Never mention in the prompt that it is a test or what you expect.
- **Reviewers and classifiers**: about ten small cases with known problems plus a few clean ones that look suspicious. Report misses and false alarms separately; a reviewer that flags everything has perfect recall.
- **Trimming**: remove a passage, rerun the cases, keep the cut if nothing drops.
- **Model output varies.** One run proves little: repeat a case before calling it better or worse, and state the run counts.
- **Fix the wrong half.** If the expectation was wrong, fix the case. Don't loosen the scorer to get a better number.

A skill's `description` says only *when* to use it. If it summarises the steps, agents follow the summary and never open the skill.

These cost tokens, so keep them out of commit hooks and run them when the instruction changes. For a plugin, `claude plugin eval` does this with a no-plugin baseline.
