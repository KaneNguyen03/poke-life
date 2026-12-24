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
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';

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

export const REDEFINABLE = (path) => path.startsWith('evals/planted/') || path.endsWith('.md');

export const TIERS = ['pr', 'db', 'v1', 'e2e'];
export const TIER_VALUES = {
  db: ['DATABASE_URL'],
  e2e: ['DATABASE_URL', 'PORT', 'POKE_WEB_PORT', 'WEB_ORIGINS'],
};

export const DEFINITION = ['source', 'defect', 'check', 'tier', 'v1'];
export const definitionOf = (c) =>
  JSON.stringify(Object.fromEntries(DEFINITION.map((k) => [k, c[k] ?? null])));
export const changedFields = (a, b) =>
  DEFINITION.filter((k) => JSON.stringify(a[k] ?? null) !== JSON.stringify(b[k] ?? null));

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
    else if (!hunk) {
      file.header.push(line);
      if (line.startsWith('new file mode')) file.newFile = true;
      if (line.startsWith('deleted file mode')) file.deleted = true;
    }
  }
  return files;
}

const squash = (line) => line.replace(/\s+/g, '');

export const patchPaths = (text) =>
  parsePatch(text).map((f) => (f.to === '/dev/null' ? f.from : f.to));

export function defectSignature(text, place = (path) => path) {
  const byFile = new Map();
  for (const f of parsePatch(text)) {
    const path = place(f.to === '/dev/null' ? f.from : f.to);
    const entry = byFile.get(path) ?? { removed: [], added: [] };
    for (const h of f.hunks)
      for (const l of h.lines) {
        const s = squash(l.slice(1));
        if (!s) continue;
        if (l[0] === '-') entry.removed.push(s);
        if (l[0] === '+') entry.added.push(s);
      }
    byFile.set(path, entry);
  }
  return JSON.stringify(
    [...byFile.entries()]
      .filter(([, e]) => e.removed.length || e.added.length)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([path, e]) => [path, e.removed.sort(), e.added.sort()]),
  );
}

export function sameDefect(root, patch, basePatch) {
  const gone = patchPaths(basePatch).filter((p) => !existsSync(join(root, p)));
  const goneNames = new Set(gone.map((p) => basename(p)));
  const moved = (p) => `moved:${basename(p)}`;
  return (
    defectSignature(patch, (p) => (goneNames.has(basename(p)) ? moved(p) : p)) ===
    defectSignature(basePatch, (p) => (gone.includes(p) ? moved(p) : p))
  );
}

export function describeSignature(text) {
  return JSON.parse(defectSignature(text))
    .map(([path, removed, added]) =>
      [`  ${path}`, ...removed.map((l) => `    - ${l}`), ...added.map((l) => `    + ${l}`)].join(
        '\n',
      ),
    )
    .join('\n');
}

const indentOf = (line) => /^\s*/.exec(line)[0];

function findAll(hay, needle, eq) {
  const at = [];
  if (!needle.length) return at;
  for (let i = 0; i + needle.length <= hay.length; i++)
    if (needle.every((l, j) => eq(hay[i + j], l))) at.push(i);
  return at;
}

export function applyHunk(content, hunk) {
  const body = hunk.lines;
  const first = body.findIndex((l) => l[0] !== ' ');
  if (first < 0) return null;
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
  const exact = (x, y) => x === y;
  const loose = (x, y) => squash(x) === squash(y);
  for (const [eq, ignoringWhitespace] of [
    [exact, false],
    [loose, true],
  ])
    for (const [b, a] of tries) {
      if (b > before.length || a > after.length) continue;
      const pre = b ? before.slice(-b) : [];
      const post = after.slice(0, a);
      const old = [...pre, ...oldCore, ...post];
      const at = findAll(content, old, eq);
      if (at.length !== 1) continue;
      const start = at[0];
      const patchAnchor = oldCore.length ? oldCore[0] : (pre.at(-1) ?? post[0]);
      const fileAnchor = oldCore.length
        ? content[start + b]
        : b
          ? content[start + b - 1]
          : content[start];
      const from = indentOf(patchAnchor);
      const to = indentOf(fileAnchor);
      const reindent = (l) =>
        ignoringWhitespace && from !== to && l.startsWith(from) ? to + l.slice(from.length) : l;
      return {
        content: [
          ...content.slice(0, start + b),
          ...newCore.map(reindent),
          ...content.slice(start + b + oldCore.length),
        ],
        context: b + a,
        ignoringWhitespace,
      };
    }
  return null;
}

export function applyByLines(dir, text) {
  const files = parsePatch(text);
  if (!files.length) return { error: 'no file in the patch' };
  const writes = [];
  let context = Infinity;
  let ignoringWhitespace = false;
  for (const f of files) {
    if (f.from !== f.to && !f.newFile && !f.deleted) return { error: `${f.to}: a rename` };
    if (f.header.some((h) => h.startsWith('GIT binary patch') || h.startsWith('Binary files')))
      return { error: `${f.to}: binary` };
    if (f.deleted) return { error: `${f.from}: a deletion` };
    const path = join(dir, f.to);
    if (f.newFile) {
      if (existsSync(path)) return { error: `${f.to}: exists, the patch creates it` };
      const lines = f.hunks.flatMap((h) => h.lines.map((l) => l.slice(1)));
      writes.push([path, `${lines.join('\n')}\n`]);
      continue;
    }
    if (!existsSync(path)) return { error: `${f.to}: no such file` };
    let content = readFileSync(path, 'utf8').split('\n');
    for (const [i, h] of f.hunks.entries()) {
      const next = applyHunk(content, h);
      if (!next) return { error: `${f.to}: hunk ${i + 1} (its lines are gone, or not unique)` };
      content = next.content;
      context = Math.min(context, next.context);
      ignoringWhitespace ||= next.ignoringWhitespace;
    }
    writes.push([path, content.join('\n')]);
  }
  for (const [path, content] of writes) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
  const ctx = Number.isFinite(context) ? context : 0;
  return {
    method: `by its lines, ${ctx} context line${ctx === 1 ? '' : 's'}${ignoringWhitespace ? ', whitespace ignored' : ''}`,
  };
}

export function applyDefect(wt, text, scratch) {
  const file = join(scratch, 'defect.patch');
  writeFileSync(file, text);
  const three = tryGit(wt, 'apply', '--3way', '--whitespace=nowarn', file);
  if (three.ok && !git(wt, 'diff', '--name-only', '--diff-filter=U').trim())
    return { method: '3-way' };
  resetTree(wt);
  const lines = applyByLines(wt, text);
  if (lines.method) return lines;
  resetTree(wt);
  return {
    error: `3-way: ${three.out.split('\n').slice(-2).join(' ')}; by its lines: ${lines.error}`,
  };
}

export function diffOf(wt) {
  git(wt, 'add', '-A');
  const out = git(wt, 'diff', '--cached', '--full-index', '--no-color', '--no-ext-diff');
  git(wt, 'reset', '-q');
  return out;
}

export function resetTree(wt) {
  git(wt, 'reset', '-q', '--hard');
  git(wt, 'clean', '-fdxq', '-e', 'node_modules');
}

const RUN_PREFIX = 'planted-run-';
const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
};

export function sweepAbandoned(root) {
  const removed = [];
  const list = tryGit(root, 'worktree', 'list', '--porcelain');
  if (!list.ok) return removed;
  for (const line of list.out.split('\n')) {
    if (!line.startsWith('worktree ')) continue;
    const wt = line.slice('worktree '.length);
    const parent = dirname(wt);
    if (basename(wt) !== 'tree' || !basename(parent).startsWith(RUN_PREFIX)) continue;
    const pidFile = join(parent, 'pid');
    const pid = existsSync(pidFile) ? Number(readFileSync(pidFile, 'utf8')) : NaN;
    if (Number.isInteger(pid) && alive(pid)) continue;
    if (!existsSync(pidFile) && existsSync(parent)) continue;
    tryGit(root, 'worktree', 'remove', '--force', wt);
    rmSync(parent, { recursive: true, force: true });
    removed.push(parent);
  }
  tryGit(root, 'worktree', 'prune');
  return removed;
}

export function makeRun(root, { rev: at } = {}) {
  const parent = mkdtempSync(join(tmpdir(), RUN_PREFIX));
  writeFileSync(join(parent, 'pid'), String(process.pid));
  const wt = join(parent, 'tree');
  try {
    if (!at) tryGit(root, 'update-index', '-q', '--refresh');
    const rev = at
      ? git(root, 'rev-parse', at).trim()
      : git(root, 'stash', 'create').trim() || git(root, 'rev-parse', 'HEAD').trim();
    git(root, 'worktree', 'add', '-q', '--detach', wt, rev);
    linkNodeModules(root, wt);
    return { parent, scratch: parent, wt, rev };
  } catch (e) {
    removeRun(root, { parent, wt });
    throw e;
  }
}

export function removeRun(root, w) {
  if (!w) return;
  if (!tryGit(root, 'worktree', 'remove', '--force', w.wt).ok) {
    rmSync(w.wt, { recursive: true, force: true });
    tryGit(root, 'worktree', 'prune');
  }
  rmSync(w.parent, { recursive: true, force: true });
}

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

export function checkoutValues(root, names) {
  const devEnv = join(root, 'scripts/dev-env.mjs');
  if (!existsSync(devEnv)) return {};
  const get = (name) =>
    execFileSync(process.execPath, [devEnv, '--get', name], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  return Object.fromEntries(names.map((name) => [name, get(name)]).filter(([, value]) => value));
}

export const GRACE_MS = 30_000;

const groupAlive = (pid) => {
  try {
    process.kill(-pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
};

export async function stopGroup(child, grace = GRACE_MS) {
  try {
    process.kill(-child.pid, 'SIGINT');
  } catch {
    return false;
  }
  const until = Date.now() + grace;
  while (groupAlive(child.pid) && Date.now() < until) await new Promise((r) => setTimeout(r, 100));
  if (!groupAlive(child.pid)) return false;
  try {
    process.kill(-child.pid, 'SIGKILL');
  } catch {
    return false;
  }
  return true;
}

const canListen = (port, host) =>
  new Promise((done) => {
    const server = createServer();
    server.once('error', () => done(false));
    server.listen({ port, host, exclusive: true }, () => server.close(() => done(true)));
  });
export const portFree = async (port) => (await canListen(port, '127.0.0.1')) && canListen(port);

export function runCheck(
  command,
  cwd,
  { timeout = 240_000, grace = GRACE_MS, onChild = () => {}, env = {} } = {},
) {
  return new Promise((done) => {
    const t = Date.now();
    const child = spawn('bash', ['-c', command], {
      cwd,
      detached: true,
      env: { ...process.env, ...env, FORCE_COLOR: '0', NO_COLOR: '1', CI: '1' },
    });
    onChild(child);
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    let stopping = null;
    const timer = setTimeout(() => {
      stopping = stopGroup(child, grace);
    }, timeout);
    child.on('close', async (code, signal) => {
      clearTimeout(timer);
      const killed = stopping ? await stopping : false;
      onChild(null);
      done({
        status: code ?? (signal ? 124 : 1),
        output,
        seconds: (Date.now() - t) / 1000,
        timedOut: stopping !== null,
        killed,
      });
    });
  });
}
