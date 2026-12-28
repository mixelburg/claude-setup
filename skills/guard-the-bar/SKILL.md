---
name: guard-the-bar
description: Use when setting up quality gates or CI in a repo, when agents keep silencing linters, skipping tests or raising limits to get to green, or when tests are flaky because of fixed sleeps.
---

# Guard the bar

The cheapest way from red to green is to silence what is red. Tightening may be silent; loosening must say why.

The global hook `weakened-checks.mjs` already refuses a `git commit` that adds a bare suppression, an unexplained test skip, or `.only`. For a repo with its own gate, add a check that also compares the branch with its merge base and fails on:

- fewer tests in a file, a deleted test file, or a test that lost every assertion;
- a raised limit or budget, or a lowered minimum;
- more fixed waits (`sleep`, `waitForTimeout`, promise around `setTimeout`) in tests than before.

How to build it:

- **Compare with the merge base**, not the tip of the main branch, or a branch that is behind looks as if it deleted things.
- **Compare, don't store a count.** A number in the tree conflicts between branches and goes stale.
- **Identify a finding by its content**, not its line or file, so moved code isn't new code.
- **Always leave a way out that needs a reason**: a comment where there is a line for it, a commit trailer (`Weakens-check: <file> — <why>`) where there isn't.
- **Prove it**: break each rule once on purpose and see it fail.

## Fixed waits

Wait for the condition: the element, the response, the row, the file. A fixed wait is right only when time is the subject: proving something does *not* happen, measuring over a window, or the interval inside a polling loop. Say so in a comment.
