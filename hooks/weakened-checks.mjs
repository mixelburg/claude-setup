#!/usr/bin/env node
// PreToolUse(Bash): refuses a `git commit` that adds a linter/type suppression or a test skip with no reason, or `.only`.
// Looks only at lines the commit adds. A reason on the line (or, for a skip, the line above) lets it through.
// A repo with its own guard (scripts/weakenedChecks.check.ts) is left to it. Any error here lets the command run.
// Self-test: node weakened-checks.mjs --test
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const CODE = /\.([cm]?[jt]sx?|py|go|rs|rb|java|kt|swift|vue|svelte)$/;
const TEST = /(^|\/)(tests?|__tests__|e2e|spec)\/|[._-](test|spec)\.|(^|\/)test_/;
const SUPPRESS = [
  [/(?:\/\/|\/\*)\s*(@ts-(?:ignore|expect-error|nocheck))\b(.*)/, (r) => r.replace(/^[-:\s]+/, '')],
  [/(?:\/\/|\/\*)\s*((?:eslint|oxlint)-disable(?:-next-line|-line)?)\b(.*)/, (r) => r.split(/(?:^|\s)--\s/)[1] ?? ''],
  [/(?:\/\/|\/\*)\s*(biome-ignore)\b(.*)/, (r) => r.split(':').slice(1).join(':').replace('<explanation>', '')],
  [/#\s*(type:\s*ignore|noqa)\b(.*)/, (r) => r.split('#').slice(1).join('#')],
];
const JS_SKIP = /\b(?:test|it|describe)(?:\.describe)?\.(skip|fixme|only)\s*\((.*)/;
const PY_SKIP = /@(?:pytest\.mark\.|unittest\.)(skip)\b(.*)/;

// A directive inside a string literal is data (a fixture, an error message), not a directive.
const quoted = (before) => ['"', "'", '`'].some((q) => before.replace(/\\./g, '').split(q).length % 2 === 0);

/** @param {{file:string,line:number,text:string,prev:string}[]} added */
export function findings(added) {
  const out = [];
  for (const { file, line, text, prev } of added) {
    if (!CODE.test(file)) continue;
    for (const [re, reason] of SUPPRESS) {
      const m = re.exec(text);
      if (m && !quoted(text.slice(0, m.index)) && reason(m[2].replace(/\*\/.*$/, '')).trim().length < 5) out.push(`${file}:${line} \`${m[1]}\` with no reason`);
    }
    if (!TEST.test(file)) continue;
    const js = JS_SKIP.exec(text);
    if (js && quoted(text.slice(0, js.index))) continue;
    if (js?.[1] === 'only') out.push(`${file}:${line} \`.only\` silences the other tests`);
    // test.skip(cond, 'why') carries its reason; test.skip('title', fn) does not. An argument list that continues
    // on the next line can't be judged from here and passes.
    else if (js && /^\s*(['"`]|\))/.test(js[2]) && !/\/\/\s*\S.{4,}/.test(`${prev}\n${text}`))
      out.push(`${file}:${line} skipped test with no reason`);
    const py = PY_SKIP.exec(text);
    if (py && !/['"].{4,}['"]/.test(py[2])) out.push(`${file}:${line} skipped test with no reason`);
  }
  return out;
}

export function addedLines(diff) {
  const out = [];
  let file = '';
  let line = 0;
  let prev = '';
  let inHunk = false;
  for (const l of diff.split('\n')) {
    if (l.startsWith('diff --git')) inHunk = false;
    else if (!inHunk && l.startsWith('+++ ')) file = l.slice(4).replace(/^b\//, '').trim();
    else if (l.startsWith('@@')) {
      line = Number(/\+(\d+)/.exec(l)?.[1] ?? 1);
      prev = '';
      inHunk = true;
    } else if (inHunk && l.startsWith('+')) {
      out.push({ file, line: line++, text: l.slice(1), prev });
      prev = l.slice(1);
    } else if (inHunk && l.startsWith(' ')) {
      line++;
      prev = l.slice(1);
    }
  }
  return out;
}

function selfTest() {
  const n = (want, file, text, prev = '') => {
    const got = findings([{ file, line: 1, text, prev }]).length;
    if (got !== want) throw new Error(`${file}: ${text} -> ${got}, want ${want}`);
  };
  n(1, 'a.ts', '// @ts-ignore');
  n(0, 'a.ts', '// @ts-expect-error upstream types are wrong');
  n(1, 'a.ts', '// eslint-disable-next-line no-eval');
  n(0, 'a.ts', '// eslint-disable-next-line no-eval -- sandboxed input');
  n(1, 'a.ts', '// biome-ignore lint/x: <explanation>');
  n(1, 'a.py', 'x = 1  # type: ignore[attr]');
  n(1, 'a.py', 'x = 1  # noqa: E501');
  n(0, 'a.py', 'x = 1  # noqa: E501  # long url');
  n(0, 'a.ts', "check('// @ts-ignore');");
  n(1, 'a.ts', "f('x'); // @ts-ignore");
  n(0, 'README.md', '// @ts-ignore');
  n(1, 'a.test.ts', "test.skip('x', () => {");
  n(0, 'a.test.ts', "test.skip('x', () => {", '// blocked on the new API');
  n(0, 'a.test.ts', "test.skip(!ready, 'no server here');");
  n(1, 'a.test.ts', "it.only('x', () => {", '// whatever reason');
  n(0, 'a.ts', "it.only('x')");
  n(1, 'tests/test_a.py', '@pytest.mark.skip');
  n(0, 'tests/test_a.py', '@pytest.mark.skip(reason="needs a GPU")');
  const d = 'diff --git a/x.ts b/x.ts\n--- a/x.ts\n+++ b/x.ts\n@@ -1,2 +5,3 @@\n a\n+// @ts-ignore\n-old\n b\n';
  if (findings(addedLines(d))[0] !== 'x.ts:6 `@ts-ignore` with no reason') throw new Error('diff parsing');
  console.log('weakened-checks: ok');
}

function main() {
  if (process.argv[2] === '--test') return selfTest();
  try {
    const input = JSON.parse(readFileSync(0, 'utf8'));
    const cmd = input.tool_input?.command ?? '';
    const m = /\bgit\b((?:\s+-{1,2}[^\s]+(?:\s+(?!commit\b)[^\s-][^\s]*)?)*)\s+commit\b([^;&|]*)/.exec(cmd);
    if (!m) return;
    const dirs = [/\s-C\s+(?:"([^"]+)"|'([^']+)'|(\S+))/.exec(m[1]), /(?:^|[;&|]\s*)cd\s+(?:"([^"]+)"|'([^']+)'|([^\s;&|]+))/.exec(cmd)];
    const hit = dirs.find(Boolean);
    const dir = (hit?.slice(1).find(Boolean) ?? '.').replace(/^~(?=\/|$)/, process.env.HOME ?? '~');
    const git = (...a) =>
      execFileSync('git', a, { cwd: resolve(input.cwd ?? '.', dir), encoding: 'utf8', maxBuffer: 64e6, timeout: 4000, stdio: ['ignore', 'pipe', 'ignore'] });
    if (existsSync(join(git('rev-parse', '--show-toplevel').trim(), 'scripts/weakenedChecks.check.ts'))) return;
    // `git add` or `commit -a` in the same command has not run yet, so the index alone would miss it.
    const wide = /\bgit\b[^;&|]*\sadd\b/.test(cmd) || /\s(-[a-z]*a[a-z]*|--all)\b/.test(m[2]);
    const bad = findings(addedLines(git('diff', '--no-color', '--no-ext-diff', ...(wide ? ['HEAD'] : ['--cached']))));
    if (!bad.length) return;
    console.error(
      `This commit silences a check without saying why:\n  ${bad.slice(0, 10).join('\n  ')}\nFix the cause. If silencing it is right, put the reason in the comment and commit again.`,
    );
    process.exitCode = 2;
  } catch {
    // Not a repo, no HEAD yet, odd input: never stand in the way.
  }
}
main();
