---
name: doubt
description: Use before committing to a decision that is expensive to reverse - a database migration, access rules, money movement, authentication, a public API, concurrency or ordering claims, deleting data - or when about to state "this is safe" or "this can't happen" without having run it. Not for renames, formatting, or one-line changes.
---

# Doubt

A fresh reviewer tries to break the decision while changing course is still cheap. This comes before the code; the normal code review still follows.

1. **Claim.** Write the decision in two or three lines. If you can't, it isn't a decision yet.
2. **Extract.** The smallest thing a reviewer can hold in mind: the proposal or the diff, plus the contract it must meet (invariants, who may call it, what must never happen). Include evidence that contradicts you.
3. **Doubt.** One fresh agent (not a fork: it must not see your reasoning), on the model the user's instructions name for reviewers. Give it the artifact, the contract and the repo path. **Do not give it your claim**, because it tends to come back confirmed. Prompt:

   > Find what is wrong with this. Assume the author is overconfident. Look for unstated assumptions, unhandled cases, races and reordering, ways a caller can violate the contract, conflicts with existing code, and what happens halfway through a failure. Do not summarise or praise. For each issue give the concrete input or sequence that breaks it. If you find none, say so.

4. **Reconcile.** Check every finding against the code yourself. Each is one of: contract was unclear (fix the contract, ask again), real (change the design), real but accepted (write down why), or wrong (say what disproves it).
5. **Stop** when a round brings nothing new and real, or after three rounds. Three rounds that each find something real mean the design is wrong: rethink it, don't patch it.

Then carry on without asking for approval, unless a finding needs a decision only the user can make. Report in one or two lines what the doubt changed.
