// usage: node matcher-diff.mjs <head clone> <main clone>
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [headDir, mainDir] = process.argv.slice(2);
const NEW = await import(pathToFileURL(join(headDir, 'scripts/guards/lib.mjs')));
const OLD = await import(pathToFileURL(join(mainDir, 'scripts/guards/lib.mjs')));
const { HARNESS } = await import(pathToFileURL(join(headDir, 'scripts/guards/harness-change.mjs')));
const ps = await import(pathToFileURL(join(headDir, 'scripts/guards/plan-scope.mjs')));
const scope = JSON.parse(readFileSync(join(headDir, 'docs/process/plan-scope.json'), 'utf8'));
const mainScope = readFileSync(join(mainDir, 'docs/process/plan-scope.json'), 'utf8');
const sameScope = mainScope === readFileSync(join(headDir, 'docs/process/plan-scope.json'), 'utf8');
const mainHarness = (await import(pathToFileURL(join(mainDir, 'scripts/guards/harness-change.mjs')))).HARNESS;

const sources = {
  HARNESS,
  PLANTED_APPLICATION: ps.PLANTED_APPLICATION,
  DEPS_PATHS: ps.DEPS_PATHS,
  always: scope.always ?? [],
  productPaths: scope.productPaths,
  aliases: Object.entries(scope.aliases)
    .filter(([k]) => k !== '$comment')
    .flatMap(([, v]) => (Array.isArray(v) ? v : [v])),
  sections: Object.values(scope.sections).flatMap((s) =>
    s.paths.flatMap((p) => (p.startsWith('@') ? scope.aliases[p.slice(1)] : [p])),
  ),
};
const globs = [...new Set(Object.values(sources).flat())].sort();

const tracked = new Set([
  ...execFileSync('git', ['-C', headDir, 'ls-files'], { encoding: 'utf8' }).split('\n'),
  ...execFileSync('git', ['-C', mainDir, 'ls-files'], { encoding: 'utf8' }).split('\n'),
]);
tracked.delete('');

function alternatives(glob) {
  const m = /\{([^{}]*)\}/.exec(glob);
  if (!m) return [glob];
  const [b, a] = [glob.slice(0, m.index), glob.slice(m.index + m[0].length)];
  return [...m[1].split(',').flatMap((x) => alternatives(b + x + a)), b + m[0] + a, b + a];
}
function edges(glob) {
  const out = new Set();
  for (const alt of alternatives(glob)) {
    const toks = alt.split(/(\*\*\/|\*\*|\*|\?)/).filter((t) => t !== '');
    let acc = [''];
    for (const t of toks) {
      const subs =
        t === '**/' ? ['', 'x/', 'x/y/', 'x', '.x/']
        : t === '**' ? ['', 'x', 'x/y', '.x']
        : t === '*' ? ['', 'x', 'x/y', '.x', 'xx']
        : t === '?' ? ['', 'x', '/', 'xy', '.']
        : [t];
      acc = acc.flatMap((p) => subs.map((s) => p + s)).slice(0, 400);
    }
    acc.forEach((p) => out.add(p));
    out.add(alt);
    out.add(`x${alt}`);
    out.add(`${alt}x`);
    out.add(`${alt}/x`);
  }
  return [...out];
}

const res = (lib, g) => {
  try {
    return lib.globToRegExp(g);
  } catch (e) {
    return e;
  }
};
let pairsTracked = 0;
let pairsEdge = 0;
const diffs = [];
const throwsNew = [];
const throwsOld = [];
for (const g of globs) {
  const n = res(NEW, g);
  const o = res(OLD, g);
  if (n instanceof Error) throwsNew.push(`${g}: ${n.message}`);
  if (o instanceof Error) throwsOld.push(`${g}: ${o.message}`);
  if (n instanceof Error || o instanceof Error) continue;
  for (const f of tracked) {
    pairsTracked++;
    if (n.test(f) !== o.test(f)) diffs.push(['tracked', g, f, o.test(f), n.test(f)]);
  }
  for (const f of edges(g)) {
    if (tracked.has(f)) continue;
    pairsEdge++;
    if (n.test(f) !== o.test(f)) diffs.push(['edge', g, f, o.test(f), n.test(f)]);
  }
}
const harnessSame = JSON.stringify(mainHarness) === JSON.stringify(HARNESS);
console.log(`globs: ${globs.length} distinct (${Object.entries(sources).map(([k, v]) => `${k} ${v.length}`).join(', ')})`);
console.log(`plan-scope.json same on main and head: ${sameScope}; HARNESS same: ${harnessSame}`);
console.log(`tracked files (head ∪ main): ${tracked.size}`);
console.log(`pairs: tracked ${pairsTracked}, edge ${pairsEdge}`);
console.log(`throws with the head's matcher: ${throwsNew.length ? throwsNew.join('; ') : 'none'}`);
console.log(`throws with main's matcher: ${throwsOld.length ? throwsOld.join('; ') : 'none'}`);
console.log(`differing pairs: ${diffs.length} (tracked ${diffs.filter((d) => d[0] === 'tracked').length}, edge ${diffs.filter((d) => d[0] === 'edge').length})`);
for (const d of diffs) console.log(`  ${d[0]}\t${d[1]}\t${d[2]}\tmain=${d[3]}\thead=${d[4]}`);
console.log('brace globs in the lists:', globs.filter((g) => /[{}]/.test(g)).join(', ') || 'none');
