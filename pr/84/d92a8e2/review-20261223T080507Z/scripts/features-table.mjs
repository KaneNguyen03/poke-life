import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
const [clone, mainMap, headMap] = process.argv.slice(2);
const files = execFileSync('git', ['-C', clone, 'ls-files'], { encoding: 'utf8' })
  .split('\n')
  .filter((f) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(f));
const a = await import(pathToFileURL(mainMap).href);
const b = await import(pathToFileURL(headMap).href);
const tally = (fn) => { const m = new Map(); for (const f of files) m.set(fn(f), (m.get(fn(f)) ?? 0) + 1); return m; };
const before = tally((f) => a.featureFor(f, a.FEATURES));
const after = tally((f) => b.featureFor(f, b.FEATURES));
console.log(`tracked test files: ${files.length}`);
const moved = files.filter((f) => a.featureFor(f, a.FEATURES) !== b.featureFor(f, b.FEATURES));
console.log(`moved: ${moved.length}`);
for (const f of moved) console.log(`  ${f}\t${a.featureFor(f, a.FEATURES)} -> ${b.featureFor(f, b.FEATURES)}`);
const names = [...new Set([...before.keys(), ...after.keys()])].sort();
console.log('feature\tmain\thead');
for (const n of names) console.log(`${n}\t${before.get(n) ?? 0}\t${after.get(n) ?? 0}`);
console.log(`total\t${[...before.values()].reduce((x, y) => x + y, 0)}\t${[...after.values()].reduce((x, y) => x + y, 0)}`);
console.log('--- every file, main -> head');
for (const f of files) console.log(`${f}\t${a.featureFor(f, a.FEATURES)}\t${b.featureFor(f, b.FEATURES)}`);
