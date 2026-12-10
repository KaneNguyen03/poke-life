import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative } from 'node:path';

const clone = process.argv[2];
const require = createRequire(join(clone, 'apps/web/package.json'));
const { compile } = await import(require.resolve('@tailwindcss/node'));
const { Scanner } = await import(require.resolve('@tailwindcss/oxide'));

const srcDir = join(clone, 'apps/web/src');
const headCss = readFileSync(join(srcDir, 'app/theme.css'), 'utf8');
const mainCss = execFileSync('git', ['-C', clone, 'show', 'origin/main:apps/web/src/app/theme.css'], { encoding: 'utf8' });

const files = [];
(function walk(d) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(tsx?|html)$/.test(f) && !/\.test\./.test(f)) files.push(p);
  }
})(srcDir);
files.push(join(clone, 'apps/web/index.html'));

const scanner = new Scanner({});
const byCandidate = new Map();
for (const file of files) {
  const ext = file.split('.').pop();
  for (const c of scanner.scanFiles([{ content: readFileSync(file, "utf8"), extension: ext }])) {
    if (!byCandidate.has(c)) byCandidate.set(c, new Set());
  }
}
for (const file of files) {
  const ext = file.split('.').pop();
  const s = new Scanner({});
  for (const c of s.scanFiles([{ content: readFileSync(file, "utf8"), extension: ext }])) byCandidate.get(c)?.add(relative(srcDir, file));
}

async function compiler(css) {
  return compile(css, { base: join(srcDir, 'app'), from: join(srcDir, 'app/theme.css'), onDependency() {} });
}
const head = await compiler(headCss);
const main = await compiler(mainCss);

function vars(out) {
  const m = new Map();
  for (const [, k, v] of out.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)) if (!m.has(k)) m.set(k, v.trim());
  return m;
}
const headVars = vars(head.build([...byCandidate.keys()]));
const mainVars = vars(main.build([...byCandidate.keys()]));

async function utilityRule(cssText, candidate) {
  const out = (await compiler(cssText)).build([candidate]);
  const i = out.indexOf('@layer utilities');
  if (i < 0) return '';
  let depth = 0, start = out.indexOf('{', i), j = start;
  for (; j < out.length; j++) {
    if (out[j] === '{') depth++;
    else if (out[j] === '}' && --depth === 0) break;
  }
  const body = out.slice(start + 1, j).replace(/\s+/g, ' ').trim();
  const esc = candidate.replace(/[^a-zA-Z0-9_-]/g, (ch) => '\\' + ch);
  return body.includes('.' + esc) ? body : '';
}
function resolve(rule, vmap) {
  let r = rule;
  for (let k = 0; k < 4; k++) r = r.replace(/var\((--[a-z0-9-]+)(?:,\s*([^()]*))?\)/g, (all, name, fb) => (name.startsWith('--tw-') ? fb : vmap.get(name)) ?? fb ?? `UNDEF(${name})`);
  return r;
}
const base = (c) => c.split(':').pop();
const rows = { gone: [], changed: [], same: 0, newOnly: [] };
for (const [c, where] of [...byCandidate].sort()) {
  const h = await utilityRule(headCss, c);
  const m = await utilityRule(mainCss, c);
  if (!h && !m) continue;
  const fileList = [...where].filter((f) => f.startsWith('features/') || f === 'app/pages.tsx' || f === 'app/App.tsx').join(',');
  if (!fileList) continue;
  if (m && !h) rows.gone.push(`${c}\t${fileList}\tmain: ${m.slice(0, 120)}`);
  else if (h && !m) rows.newOnly.push(`${c}\t${fileList}`);
  else {
    const hr = resolve(h, headVars), mr = resolve(m, mainVars);
    if (hr !== mr && !/--color-|color-mix|oklch|#/.test(hr + mr)) rows.changed.push(`${c}\t${fileList}\n    main: ${mr.slice(0, 200)}\n    head: ${hr.slice(0, 200)}`);
    else rows.same++;
  }
}
console.log(`candidates in web sources: ${byCandidate.size}`);
console.log(`\n== utilities used by feature files that main generates and this head does not (${rows.gone.length})`);
console.log(rows.gone.join('\n'));
console.log(`\n== utilities used by feature files whose non-colour value changed (${rows.changed.length})`);
console.log(rows.changed.join('\n'));
console.log(`\n== utilities only at head, used by feature files (${rows.newOnly.length})`);
console.log(rows.newOnly.join('\n'));
console.log(`\nunchanged or colour-only: ${rows.same}`);
