#!/usr/bin/env node
// PreToolUse(Bash): refuses a `git commit` that adds a linter/type suppression or a test skip with no reason, or `.only`.
// Looks only at lines the commit adds. A reason on the line (for a skip, `// skip: why` there or on the line above) lets it through.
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

// Blanks the inside of string literals, keeping every position: a directive in a string is data, not a directive.
const mask = (t) => t.replace(/(['"`])((?:\\.|(?!\1).)*)\1/g, (_, q, body) => q + ' '.repeat(body.length) + q);
const open = (before) => /['"`]/.test(before.replace(/(['"`])\s*\1/g, ''));

/** @param {{file:string,line:number,text:string,prev:string}[]} added */
export function findings(added) {
  const out = [];
  for (const { file, line, text, prev } of added) {
    if (!CODE.test(file)) continue;
    const code = mask(text);
    for (const [re, reason] of SUPPRESS) {
      const at = re.exec(code);
      if (!at || open(code.slice(0, at.index))) continue;
      const m = re.exec(text.slice(at.index));
      if (m && reason(m[2].replace(/\*\/.*$/, '')).trim().length < 5) out.push(`${file}:${line} \`${m[1]}\` with no reason`);
    }
    if (!TEST.test(file)) continue;
    const js = JS_SKIP.exec(code);
    if (js && !open(code.slice(0, js.index))) {
      if (js[1] === 'only') out.push(`${file}:${line} \`.only\` silences the other tests`);
      // test.skip(cond, 'why') carries its reason; test.skip('title', fn) does not. An argument list that
      // continues on the next line can't be judged from here and passes.
      else if (/^\s*(['"`]|\))/.test(js[2]) && ![code, prev].some((l) => /\/\/\s*skip:\s*\S.{2,}/.test(l)))
        out.push(`${file}:${line} skipped test with no \`// skip: why\``);
    }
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

/** Splits a command line into simple commands, each a list of unquoted words. Enough shell for git and cd. */
export function commands(line) {
  // Heredoc bodies are data: usually the commit message itself.
  const src = line.replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n[ \t]*\2(?=\n|\)|$)/g, '$3').replace(/\\\n/g, ' ');
  const out = [[]];
  let word = null;
  const end = () => {
    if (word !== null) out.at(-1).push(word);
    word = null;
  };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === "'" || c === '"') {
      word ??= '';
      for (i++; i < src.length && src[i] !== c; i++) {
        if (c === '"' && src[i] === '\\') i++;
        word += src[i] ?? '';
      }
    } else if (c === '\\') word = (word ?? '') + (src[++i] ?? '');
    else if (/[;&|\n()]/.test(c)) {
      end();
      if (out.at(-1).length) out.push([]);
    } else if (/\s/.test(c)) end();
    else word = (word ?? '') + c;
  }
  end();
  return out.filter((w) => w.length);
}

/** The commits in a command: where each runs, and what it will contain beyond the index. */
export function commits(line, cwd, env = process.env) {
  const vars = { ...env };
  const expand = (w) => w.replace(/^~(?=\/|$)/, vars.HOME ?? '~').replace(/\$(?:\{(\w+)\}|(\w+))/g, (m, a, b) => vars[a ?? b] ?? m);
  const out = [];
  const added = new Map(); // directory -> paths staged earlier in this same command
  let dir = cwd;
  for (const raw of commands(line)) {
    const w = raw.map(expand);
    while (w.length && (/^(rtk|proxy|command|env|time|sudo|export|then|do|else|\{|!)$/.test(w[0]) || /^\w+=/.test(w[0]))) {
      const eq = /^(\w+)=(.*)$/s.exec(w[0]);
      if (eq) vars[eq[1]] = eq[2];
      w.shift();
    }
    if (w[0] === 'cd' && w[1]) dir = resolve(dir, w[1]);
    if (!/(^|\/)git$/.test(w[0] ?? '')) continue;
    let at = dir;
    let i = 1;
    for (; w[i]?.startsWith('-'); i++) {
      if (w[i] === '-C') at = resolve(at, w[++i] ?? '.');
      else if (w[i] === '-c') i++;
    }
    const args = w.slice(i + 1);
    if (w[i] === 'add') {
      const paths = args.filter((x) => !x.startsWith('-'));
      if (paths.length || args.some((x) => /^(-A|--all|-u|--update)$/.test(x)))
        added.set(at, [...(added.get(at) ?? []), ...(paths.length ? paths : [':/'])]);
    } else if (w[i] === 'commit') {
      let all = false;
      const paths = [];
      for (let j = 0; j < args.length; j++) {
        const x = args[j];
        if (x === '--') {
          paths.push(...args.slice(j + 1));
          break;
        }
        if (/^--(message|file|author|date|template|reuse-message|reedit-message|fixup|squash|trailer|cleanup)$/.test(x)) j++;
        else if (x === '--all') all = true;
        else if (/^-[a-zA-Z]/.test(x)) {
          const flags = /^-([a-zA-Z]*?)([mFCct])(.*)$/.exec(x); // the rest of a cluster after -m is its value
          if ((flags ? flags[1] : x).includes('a')) all = true;
          if (flags && !flags[3]) j++;
        } else if (!x.startsWith('-') && !/^\d*[<>]/.test(x)) paths.push(x);
        else if (/^\d*[<>]+$/.test(x)) j++;
      }
      out.push({ dir: at, all, paths, added: added.get(at) ?? [] });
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
  n(1, 'a.ts', 'foo("don\'t"); // @ts-ignore');
  n(1, 'a.test.ts', "test.skip('opens https://example.com', () => {");
  n(1, 'a.test.ts', "test.skip('x', () => {", '// Arrange the fixtures');
  n(0, 'README.md', '// @ts-ignore');
  n(1, 'a.test.ts', "test.skip('x', () => {");
  n(0, 'a.test.ts', "test.skip('x', () => {", '// skip: blocked on the new API');
  n(0, 'a.test.ts', "test.skip(!ready, 'no server here');");
  n(1, 'a.test.ts', "it.only('x', () => {", '// whatever reason');
  n(0, 'a.ts', "it.only('x')");
  n(1, 'tests/test_a.py', '@pytest.mark.skip');
  n(0, 'tests/test_a.py', '@pytest.mark.skip(reason="needs a GPU")');
  const d = 'diff --git a/x.ts b/x.ts\n--- a/x.ts\n+++ b/x.ts\n@@ -1,2 +5,3 @@\n a\n+// @ts-ignore\n-old\n b\n';
  if (findings(addedLines(d))[0] !== 'x.ts:6 `@ts-ignore` with no reason') throw new Error('diff parsing');
  const c = (line, want) => {
    const got = JSON.stringify(commits(line, '/w', { HOME: '/h', WT: '/t' }).map((x) => [x.dir, x.all, x.paths, x.added]));
    if (got !== JSON.stringify(want)) throw new Error(`${line}\n  -> ${got}`);
  };
  c('git commit -m x', [['/w', false, [], []]]);
  c('git commit -m "drop the -a flag"', [['/w', false, [], []]]);
  c('git commit -m "a; b" -a', [['/w', true, [], []]]);
  c('git commit -am x', [['/w', true, [], []]]);
  c('git commit t.test.ts -m x', [['/w', false, ['t.test.ts'], []]]);
  c('git add new.ts && git commit -m x', [['/w', false, [], ['new.ts']]]);
  c('rtk git add -A && rtk git commit -m x', [['/w', false, [], [':/']]]);
  c('cd "$WT" && git commit -m x', [['/t', false, [], []]]);
  c('D=/d; cd $D/e\ngit commit -m x', [['/d/e', false, [], []]]);
  c('set -e\ncd /tmp\ngit commit -m x', [['/tmp', false, [], []]]);
  c("git -C ~/r -c user.name=x commit -m 'a b'", [['/h/r', false, [], []]]);
  c("git commit -F - <<'E'\ncd /elsewhere\ngit commit -a\nE\ngit push", [['/w', false, [], []]]);
  c("git commit -m \"$(cat <<'EOF'\nit's done\nEOF\n)\"", [['/w', false, [], []]]);
  c('git log --grep commit', []);
  c(`git ${'--no-pager '.repeat(40)}log`, []);
  console.log('weakened-checks: ok');
}

function main() {
  if (process.argv[2] === '--test') return selfTest();
  try {
    const input = JSON.parse(readFileSync(0, 'utf8'));
    const line = input.tool_input?.command ?? '';
    if (!/\bcommit\b/.test(line)) return;
    const bad = new Set();
    for (const { dir, all, paths, added } of commits(line, input.cwd ?? '.')) {
      const run = (cwd, ...a) =>
        execFileSync('git', a, { cwd, encoding: 'utf8', maxBuffer: 64e6, timeout: 4000, stdio: ['ignore', 'pipe', 'ignore'] });
      let top;
      try {
        top = run(dir, 'rev-parse', '--show-toplevel').trim();
      } catch {
        continue; // not a repo
      }
      if (existsSync(join(top, 'scripts/weakenedChecks.check.ts'))) continue;
      const diff = (...a) => addedLines(run(dir, '-c', 'core.quotePath=false', 'diff', '--no-color', '--no-ext-diff', ...a));
      const lines = paths.length ? diff('HEAD', '--', ...paths) : diff('--cached');
      if (all) lines.push(...diff('HEAD'));
      if (added.length) {
        lines.push(...diff('HEAD', '--', ...added));
        // `git add` in this command has not run yet, so its new files are still untracked.
        const fresh = run(dir, 'ls-files', '-z', '--others', '--exclude-standard', '--full-name', '--', ...added);
        for (const file of fresh.split('\0').filter((f) => CODE.test(f)))
          readFileSync(join(top, file), 'utf8')
            .split('\n')
            .forEach((text, i, l) => lines.push({ file, line: i + 1, text, prev: l[i - 1] ?? '' }));
      }
      for (const f of findings(lines)) bad.add(f);
    }
    if (!bad.size) return;
    console.error(
      `This commit silences a check without saying why:\n  ${[...bad].slice(0, 10).join('\n  ')}\nFix the cause. If silencing it is right, put the reason in the comment ("-- why", or "// skip: why" for a test) and commit again.`,
    );
    process.exitCode = 2;
  } catch {
    // Not a repo, no HEAD yet, odd input: never stand in the way.
  }
}
main();
