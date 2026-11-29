// Shared helpers for the PR guards in scripts/guards/. No dependencies.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

// `**` crosses directories, `*` does not. Anchored at both ends.
export function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      re += '.*';
      i++;
      if (glob[i + 1] === '/') i++;
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

export const matchesAny = (path, globs) => globs.some((g) => globToRegExp(g).test(path));

// Changed paths between the merge base and HEAD, as GitHub's "Files changed" shows them.
export function changedFiles(base, head = 'HEAD') {
  const out = execFileSync('git', ['diff', '--name-only', '--no-renames', `${base}...${head}`], {
    cwd: root,
    encoding: 'utf8',
  });
  return out.split('\n').filter(Boolean);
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
  let head = flag('head') ?? 'HEAD';
  if (flag('pr') && !flag('title')) {
    const pr = JSON.parse(
      execFileSync('gh', ['pr', 'view', flag('pr'), '--json', 'title,body,number'], {
        encoding: 'utf8',
      }),
    );
    ({ title, body } = pr);
    number = String(pr.number);
    execFileSync('git', ['fetch', '-q', 'origin', `pull/${number}/head`], { cwd: root });
    head = 'FETCH_HEAD';
  }
  return { title, body, number, head, base: flag('base') ?? process.env.BASE_SHA ?? 'origin/main' };
}
