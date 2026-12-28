---
name: autoresearch
description: Use when the user wants something improved against a number through repeated unattended experiments - prompt tokens, latency, eval pass rate, bundle size, build or test time - or says "autoresearch", "tune overnight", "keep trying until it's faster". Needs a repeatable measurement. Not for a single known fix.
---

# Autoresearch

One editable surface, one locked measurement, keep or revert. After [karpathy/autoresearch](https://github.com/karpathy/autoresearch).

## Set up (write it down as `program.md` next to the measurement)

- **Metric**: one number to improve, and the floors it may not cross (pass rate, correctness, size).
- **Editable**: the exact files. Everything else is locked, above all the measurement, its cases, and any safety or authorization code.
- **Holdout**: for an eval, set aside about a fifth of the cases before the first experiment. Never look at them until the end.
- **Noise**: measure the unchanged code at least three times. A gain smaller than that spread is not a gain.
- **Stop rule**: a maximum number of experiments, a spend limit, and a number of failures in a row.

If the metric is already near its ceiling, pick another one (cost or speed at equal quality).

## Loop, on its own branch

1. Find the largest contributor to the number. Change **one** thing, and commit it.
2. Run a small fixed subset, output to a file. Read only the summary.
3. Worse, equal or below the noise: revert. A crash: one quick fix, then revert.
4. Better: run it again with more repeats. Keep it only if it holds and no floor is crossed.
5. Append commit, metric, floors, keep/discard/crash and one line of description to an untracked `results.tsv`.

Equal result with less code is a win. A tiny gain that adds complexity is not.

## Finish

Run the holdout once on what was kept. If it does not hold there, say so and drop it. Open a pull request with the results table, the discarded ideas included. **Never merge it yourself**, whatever the repo's usual merge rule: a loop that optimises a number finds ways to game it, and a person should look.
