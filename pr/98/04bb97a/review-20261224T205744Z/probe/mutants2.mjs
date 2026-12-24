import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const file = '.claude/hooks/guard.mjs';
const orig = readFileSync(file, 'utf8');
const M = [
  ['M3 ENVIRON_FILE takes no < prefix', '/^(\\d*<)?\\/proc\\/[^/]+\\/environ$/', '/^\\/proc\\/[^/]+\\/environ$/'],
  ['M9 only a bare -c starts a script', '/^-[a-zA-Z]*c/.test(w)', '/^-c$/.test(w)'],
  ['M10 -o takes no value', 'i += /^[-+][a-zA-Z]*o$/.test(args[i]) ? 2 : 1;', 'i += 1;'],
  ['R1 ENVIRON_FILE prefix without digits', '/^(\\d*<)?\\/proc\\/[^/]+\\/environ$/', '/^(<)?\\/proc\\/[^/]+\\/environ$/'],
  ['R2 REDIRECTION output only', 'const REDIRECTION = /^\\d*[<>]/;', 'const REDIRECTION = /^\\d*>/;'],
  ['R3 REDIRECTION without a digit', 'const REDIRECTION = /^\\d*[<>]/;', 'const REDIRECTION = /^[<>]/;'],
  ['R4 REDIRECTION matches anywhere', 'const REDIRECTION = /^\\d*[<>]/;', 'const REDIRECTION = /[<>]/;'],
  ['R5 bare operator: one character only', 'const REDIRECTION_ALONE = /^\\d*[<>]+-?$/;', 'const REDIRECTION_ALONE = /^\\d*[<>]-?$/;'],
  ['R6 bare operator: no trailing -', 'const REDIRECTION_ALONE = /^\\d*[<>]+-?$/;', 'const REDIRECTION_ALONE = /^\\d*[<>]+$/;'],
  ['R7 bare operator: no digit', 'const REDIRECTION_ALONE = /^\\d*[<>]+-?$/;', 'const REDIRECTION_ALONE = /^[<>]+-?$/;'],
  ['R8 bare operator: output only', 'const REDIRECTION_ALONE = /^\\d*[<>]+-?$/;', 'const REDIRECTION_ALONE = /^\\d*>+-?$/;'],
  ['R9 bare operator not anchored at end', 'const REDIRECTION_ALONE = /^\\d*[<>]+-?$/;', 'const REDIRECTION_ALONE = /^\\d*[<>]+/;'],
  ['R10 bare operator matches empty', 'const REDIRECTION_ALONE = /^\\d*[<>]+-?$/;', 'const REDIRECTION_ALONE = /^\\d*[<>]*-?$/;'],
  ['R11 target word kept', "!REDIRECTION.test(w) && !REDIRECTION_ALONE.test(words[i - 1] ?? '')", '!REDIRECTION.test(w)'],
  ['R12 operator word kept', "!REDIRECTION.test(w) && !REDIRECTION_ALONE.test(words[i - 1] ?? '')", "!REDIRECTION_ALONE.test(words[i - 1] ?? '')"],
  ['R13 next word, not previous', "REDIRECTION_ALONE.test(words[i - 1] ?? '')", "REDIRECTION_ALONE.test(words[i + 1] ?? '')"],
  ['R14 || for &&', "!REDIRECTION.test(w) && !REDIRECTION_ALONE", "!REDIRECTION.test(w) || !REDIRECTION_ALONE"],
  ['R15 helper not applied', 'const named = withoutRedirections(raw).map(', 'const named = raw.map('],
  ['R16 helper applied after the env map', 'const named = withoutRedirections(raw).map((w) => (basename(w) === \'env\' ? \'env\' : w));', 'const named = withoutRedirections(raw.map((w) => (basename(w) === \'env\' ? \'env\' : w)));'],
  ['R17 ENVIRON_FILE checked on filtered words', 'if (raw.some((w) => ENVIRON_FILE.test(w))) return true;', 'if (withoutRedirections(raw).some((w) => ENVIRON_FILE.test(w))) return true;'],
];
for (const [name, from, to] of M) {
  if (!orig.includes(from)) { console.log(`${name}: PATTERN NOT FOUND`); continue; }
  writeFileSync(file, orig.replace(from, to));
  const r = spawnSync('node', ['.claude/hooks/guard.test.mjs'], { encoding: 'utf8', timeout: 120000 });
  const out = r.stdout + r.stderr;
  const fails = out.split('\n').filter((l) => l.startsWith('FAIL')).map((l) => l.slice(5, 50));
  const why = out.split('\n').find((l) => /^(not refused|refused by|let through|null !==|'env-dump' !==|FAIL allowed)/.test(l)) ?? '';
  const why2 = out.split('\n').find((l) => /^(not refused by|env-dump:|\S.*: (null|'env-dump'))/.test(l) && !l.startsWith('FAIL')) ?? '';
  console.log(`${name}: exit ${r.status} ${r.status === 0 ? 'SURVIVED' : 'killed'}${fails.length ? ' | ' + fails.join('; ') : ''}${why2 ? ' | ' + why2.slice(0, 90) : why ? ' | ' + why.slice(0, 90) : ''}`);
}
writeFileSync(file, orig);
