// Shared by run.mjs, add-case.mjs and run.test.mjs: reading cases, a disposable worktree to run
// them in, and applying a defect to code that has moved since the case was written.
import { execFileSync, spawn } from 'node:child_process';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative, resolve } from 'node:path';

export const git = (cwd, ...args) =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 64 << 20,
  });
const tryGit = (cwd, ...args) => {
  try {
    return { ok: true, out: git(cwd, ...args) };
  } catch (e) {
    return { ok: false, out: `${e.stdout ?? ''}${e.stderr ?? e.message}`.trim() };
  }
};

// --- cases ----------------------------------------------------------------------------------

// What a case is: where it came from, what the defect does, which check must catch it how, and
// (optional) the v1 defect it proves gone (`v1`: an id of docs/v1-inventory.md §5, read by
// scripts/guards/defect-register.mjs). Only defect.patch (where the defect applies) may differ
// between a PR and its base. A missing optional field counts as null, so adding one to this list
// leaves every case without it unchanged.
export const DEFINITION = ['source', 'defect', 'check', 'tier', 'v1'];
export const definitionOf = (c) =>
  JSON.stringify(Object.fromEntries(DEFINITION.map((k) => [k, c[k] ?? null])));

export function readCases(dir) {
  if (!existsSync(dir)) return new Map();
  const out = new Map();
  for (const id of readdirSync(dir).sort()) {
    const file = join(dir, id, 'case.json');
    if (!existsSync(file)) continue;
    const c = JSON.parse(readFileSync(file, 'utf8'));
    const patch = join(dir, id, 'defect.patch');
    out.set(id, {
      ...c,
      id,
      patchFile: patch,
      patch: existsSync(patch) ? readFileSync(patch, 'utf8') : '',
    });
  }
  return out;
}

// --- a unified diff, and its defect lines -----------------------------------------------------

export function parsePatch(text) {
  const files = [];
  let file = null;
  let hunk = null;
  for (const line of text.split('\n')) {
    if (line.startsWith('diff --git ')) {
      file = { header: [line], from: null, to: null, hunks: [], newFile: false, deleted: false };
      files.push(file);
      hunk = null;
    } else if (!file) continue;
    else if (!hunk && line.startsWith('--- ')) file.from = line.slice(4).replace(/^a\//, '');
    else if (!hunk && line.startsWith('+++ ')) file.to = line.slice(4).replace(/^b\//, '');
    else if (line.startsWith('@@ ')) {
      hunk = { lines: [] };
      file.hunks.push(hunk);
    } else if (hunk && /^[ +-]/.test(line)) hunk.lines.push(line);
    else if (hunk && line.startsWith('\\'))
      continue; // "\ No newline at end of file"
    else if (!hunk) {
      file.header.push(line);
      if (line.startsWith('new file mode')) file.newFile = true;
      if (line.startsWith('deleted file mode')) file.deleted = true;
    }
  }
  return files;
}

// The defect itself: per file, the lines it removes and adds, without context or line numbers.
// Two patches with the same defect lines make the same change, wherever they anchor it.
export const defectLines = (text) =>
  JSON.stringify(
    parsePatch(text).map((f) => [
      f.to === '/dev/null' ? f.from : f.to,
      f.hunks.flatMap((h) => h.lines.filter((l) => l[0] !== ' ')),
    ]),
  );

const countAt = (hay, needle) => {
  const at = [];
  if (!needle.length) return at;
  for (let i = 0; i + needle.length <= hay.length; i++)
    if (needle.every((l, j) => hay[i + j] === l)) at.push(i);
  return at;
};

// Applies one hunk by its lines: the removed lines, with as much surrounding context as still
// matches, must occur exactly once. A pure addition needs at least one context line to anchor it.
function applyHunk(content, hunk) {
  const body = hunk.lines;
  const first = body.findIndex((l) => l[0] !== ' ');
  let last = body.length - 1;
  while (body[last][0] === ' ') last--;
  const before = body.slice(0, first).map((l) => l.slice(1));
  const after = body.slice(last + 1).map((l) => l.slice(1));
  const core = body.slice(first, last + 1);
  const oldCore = core.filter((l) => l[0] !== '+').map((l) => l.slice(1));
  const newCore = core.filter((l) => l[0] !== '-').map((l) => l.slice(1));
  const tries = [];
  for (let k = Math.max(before.length, after.length); k >= 1; k--)
    tries.push([k, k], [k, 0], [0, k]);
  if (oldCore.length) tries.push([0, 0]);
  for (const [b, a] of tries) {
    if (b > before.length || a > after.length) continue;
    const pre = b ? before.slice(-b) : [];
    const post = after.slice(0, a);
    const old = [...pre, ...oldCore, ...post];
    const at = countAt(content, old);
    if (at.length === 1)
      return [
        ...content.slice(0, at[0]),
        ...pre,
        ...newCore,
        ...post,
        ...content.slice(at[0] + old.length),
      ];
  }
  return null;
}

// Applies a patch to the files under `dir` by its defect lines, or explains why it cannot.
export function applyByLines(dir, text) {
  const files = parsePatch(text);
  if (!files.length) return 'no file in the patch';
  const writes = [];
  for (const f of files) {
    if (f.from !== f.to && !f.newFile && !f.deleted) return `${f.to}: a rename`;
    if (f.header.some((h) => h.startsWith('GIT binary patch') || h.startsWith('Binary files')))
      return `${f.to}: binary`;
    if (f.deleted) return `${f.from}: a deletion`;
    const path = join(dir, f.to);
    if (f.newFile) {
      if (existsSync(path)) return `${f.to}: exists, the patch creates it`;
      const lines = f.hunks.flatMap((h) => h.lines.map((l) => l.slice(1)));
      writes.push([path, `${lines.join('\n')}\n`]);
      continue;
    }
    if (!existsSync(path)) return `${f.to}: no such file`;
    let content = readFileSync(path, 'utf8').split('\n');
    for (const [i, h] of f.hunks.entries()) {
      const next = applyHunk(content, h);
      if (!next) return `${f.to}: hunk ${i + 1} (its lines are gone, or not unique)`;
      content = next;
    }
    writes.push([path, content.join('\n')]);
  }
  for (const [path, content] of writes) {
    mkdirSync(resolve(path, '..'), { recursive: true });
    writeFileSync(path, content);
  }
  return null;
}

// Applies a defect to the worktree `wt`: first as a 3-way merge from the blobs the patch names
// (so edits next to the defect's lines merge in), then by its lines. Returns {method} or {error}.
export function applyDefect(wt, text, scratch) {
  const file = join(scratch, 'defect.patch');
  writeFileSync(file, text);
  const three = tryGit(wt, 'apply', '--3way', '--whitespace=nowarn', file);
  if (three.ok && !git(wt, 'diff', '--name-only', '--diff-filter=U').trim())
    return { method: '3-way' };
  resetTree(wt);
  const err = applyByLines(wt, text);
  if (!err) return { method: 'by its lines' };
  resetTree(wt);
  return { error: `3-way: ${three.out.split('\n').slice(-2).join(' ')}; by its lines: ${err}` };
}

// The patch for what is now changed in `wt` (new files included), with full blob ids so that a
// later 3-way apply can find the code it was made against.
export function diffOf(wt) {
  git(wt, 'add', '-A');
  const out = git(wt, 'diff', '--cached', '--full-index', '--no-color', '--no-ext-diff');
  git(wt, 'reset', '-q');
  return out;
}

// Back to the commit, and nothing the checks built (dist/, coverage/) except node_modules.
export function resetTree(wt) {
  git(wt, 'reset', '-q', '--hard');
  git(wt, 'clean', '-fdxq', '-e', 'node_modules');
}

// --- a disposable worktree ------------------------------------------------------------------

// A detached worktree of `root` at its working tree as it is now (uncommitted changes to tracked
// files included, via `git stash create`, which touches nothing), so a run never edits the
// checkout it was started from.
export function makeWorktree(root, { rev: at } = {}) {
  const scratch = mkdtempSync(join(tmpdir(), 'planted-'));
  const wt = join(scratch, 'tree');
  const rev = at
    ? git(root, 'rev-parse', at).trim()
    : git(root, 'stash', 'create').trim() || git(root, 'rev-parse', 'HEAD').trim();
  git(root, 'worktree', 'add', '-q', '--detach', wt, rev);
  linkNodeModules(root, wt);
  return { scratch, wt, rev };
}

export function removeWorktree(root, w) {
  if (!w) return;
  try {
    git(root, 'worktree', 'remove', '--force', w.wt);
  } catch {
    rmSync(w.wt, { recursive: true, force: true });
    try {
      git(root, 'worktree', 'prune');
    } catch {
      /* nothing to prune */
    }
  }
  rmSync(w.scratch, { recursive: true, force: true });
}

// The installed dependencies, shared by symlink, without `npm ci`. Workspace links (relative
// symlinks into the repository, such as node_modules/@poke-life/domain -> ../../packages/domain)
// are recreated as they are, so they point at the worktree's packages, where the defect is.
// Tool caches (dot directories) are not shared, so a run writes none into the checkout.
const SHARED_DOT = new Set(['.bin', '.prisma', '.package-lock.json']);
function linkNodeModules(root, wt) {
  const dirs = ['node_modules'];
  for (const base of ['apps', 'packages'])
    if (existsSync(join(root, base)))
      for (const d of readdirSync(join(root, base)))
        if (existsSync(join(root, base, d, 'node_modules')))
          dirs.push(join(base, d, 'node_modules'));
  for (const d of dirs) farm(join(root, d), join(wt, d), root);
}
function farm(from, to, root) {
  if (!existsSync(from)) return;
  mkdirSync(to, { recursive: true });
  for (const name of readdirSync(from)) {
    if (name.startsWith('.') && !SHARED_DOT.has(name)) continue;
    const src = join(from, name);
    const st = lstatSync(src);
    if (st.isSymbolicLink() && intoRepo(src, root)) symlinkSync(readlinkSync(src), join(to, name));
    else if (name.startsWith('@') && st.isDirectory() && hasRepoLink(src, root))
      farm(src, join(to, name), root);
    else symlinkSync(src, join(to, name));
  }
}
const intoRepo = (link, root) => {
  const target = readlinkSync(link);
  if (isAbsolute(target)) return false;
  const rel = relative(root, resolve(link, '..', target));
  return !rel.startsWith('..') && !rel.split('/').includes('node_modules');
};
const hasRepoLink = (dir, root) =>
  readdirSync(dir).some((n) => {
    const p = join(dir, n);
    return lstatSync(p).isSymbolicLink() && intoRepo(p, root);
  });

// --- running a check ------------------------------------------------------------------------

// Runs a check in its own process group, so a timeout or an interrupt stops all of it.
export function runCheck(command, cwd, { timeout = 240_000, onChild = () => {} } = {}) {
  return new Promise((done) => {
    const t = Date.now();
    const child = spawn('bash', ['-c', command], {
      cwd,
      detached: true,
      env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1', CI: '1' },
    });
    onChild(child);
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    const timer = setTimeout(() => killGroup(child), timeout);
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      onChild(null);
      done({ status: code ?? (signal ? 124 : 1), output, seconds: (Date.now() - t) / 1000 });
    });
  });
}
export const killGroup = (child) => {
  try {
    process.kill(-child.pid, 'SIGKILL');
  } catch {
    /* gone */
  }
};
