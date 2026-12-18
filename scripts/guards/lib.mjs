// Shared helpers for the PR guards in scripts/guards/. No dependencies.
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Where this copy of the guards and its data live. In CI that is the base branch's copy,
// extracted to a temporary directory, so a PR is never judged by guard code it can edit.
export const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
// The repository whose change is judged: GUARDS_REPO in CI, else this checkout.
export const repo = process.env.GUARDS_REPO ?? root;

// True when the module is run as a script, also through a symlink or from a path with a space.
export const isMain = (meta) =>
  Boolean(process.argv[1]) && meta.url === pathToFileURL(realpathSync(process.argv[1])).href;

const literal = (s) => s.replace(/[.+^${}()|[\]\\]/g, '\\$&');

const translate = (glob) => {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      i++;
      if (glob[i + 1] === '/') {
        re += '(?:.*/)?';
        i++;
      } else re += '.*';
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += literal(c);
  }
  return re;
};

// `{a,b}` expands first, as in a shell; an unbalanced, nested or comma-less brace throws. Then
// `**` crosses directories and `**/` takes whole folders only; `*` and `?` do not cross. Anchored
// at both ends.
export function globToRegExp(glob) {
  const refuse = (why) => {
    throw new Error(`glob "${glob}": ${why}`);
  };
  const expand = (part) => {
    const [open, close] = [part.indexOf('{'), part.indexOf('}')];
    if (open < 0 && close < 0) return [part];
    if (open < 0 || close < open) refuse('unbalanced braces');
    const inside = part.slice(open + 1, close);
    if (inside.includes('{')) refuse('nested braces');
    if (!inside.includes(',')) refuse('a brace without a comma');
    const [before, after] = [part.slice(0, open), part.slice(close + 1)];
    return inside.split(',').flatMap((alt) => expand(before + alt + after));
  };
  return new RegExp(`^(?:${expand(glob).map(translate).join('|')})$`);
}

export const matchesAny = (path, globs) => globs.some((g) => globToRegExp(g).test(path));

// Changed paths between the merge base and `head`, as GitHub's "Files changed" lists them:
// three dots (only the PR's own changes), renames as a delete plus an add (both paths are
// judged), and names unquoted and NUL-separated, so non-ASCII and spaced names come through.
export function changedFiles(base, head = 'HEAD', cwd = repo) {
  const out = execFileSync(
    'git',
    [
      '-c',
      'core.quotePath=false',
      'diff',
      '--name-only',
      '--no-renames',
      '-z',
      `${base}...${head}`,
    ],
    { cwd, encoding: 'utf8' },
  );
  return out.split('\0').filter(Boolean);
}

// Title, body and number of the PR under test: from the Actions event, else from flags.
export function prContext(argv = process.argv.slice(2)) {
  const flag = (name) => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  let title = flag('title') ?? process.env.PR_TITLE ?? '';
  let body = flag('body-file')
    ? readFileSync(flag('body-file'), 'utf8')
    : (process.env.PR_BODY ?? '');
  let number = flag('pr') ?? process.env.PR_NUMBER ?? '';
  let head = flag('head') ?? process.env.HEAD_SHA ?? 'HEAD';
  if (flag('pr') && !flag('title')) {
    const pr = JSON.parse(
      execFileSync('gh', ['pr', 'view', flag('pr'), '--json', 'title,body,number'], {
        cwd: repo,
        encoding: 'utf8',
      }),
    );
    ({ title, body } = pr);
    number = String(pr.number);
    execFileSync('git', ['fetch', '-q', 'origin', `pull/${number}/head`], { cwd: repo });
    head = 'FETCH_HEAD';
  }
  return { title, body, number, head, base: flag('base') ?? process.env.BASE_SHA ?? 'origin/main' };
}
