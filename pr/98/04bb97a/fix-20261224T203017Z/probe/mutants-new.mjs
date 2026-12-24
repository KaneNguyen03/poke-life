import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const file = '.claude/hooks/guard.mjs';
const orig = readFileSync(file, 'utf8');
const M = [
  ['M1 LISTS_VARIABLES without typeset', '/^(printenv|export|declare|typeset)$/', '/^(printenv|export|declare)$/'],
  ['M2 LISTS_VARIABLES without declare', '/^(printenv|export|declare|typeset)$/', '/^(printenv|export|typeset)$/'],
  ['M3 ENVIRON_FILE without (\\d*<)?', '/^(\\d*<)?\\/proc\\/[^/]+\\/environ$/', '/^\\/proc\\/[^/]+\\/environ$/'],
  ['M18 redirections kept', 'withoutRedirections(raw).map', 'raw.map'],
  ['M19 a bare operator keeps its target', '/^\\d*[<>]+-?$/', '/^$^/'],
  ['M20 only output redirections dropped', 'const REDIRECTION = /^\\d*[<>]/;', 'const REDIRECTION = /^\\d*>/;'],
  ['M4 ENVIRON_FILE pid digits only', '/^<?\\/proc\\/[^/]+\\/environ$/', '/^<?\\/proc\\/\\d+\\/environ$/'],
  ['M5 env -i no longer lets env alone through', '/^(-i|--ignore-environment|-)$/', '/^(--ignore-environment|-)$/'],
  ['M6 options count as names (args.length === 0)', "args.every((w) => w.startsWith('-'))", 'args.length === 0'],
  ['M7 set with any argument', "(name === 'set' && args.length === 0)", "(name === 'set')"],
  ['M8 no bash -c recursion', 'script !== undefined &&', 'false &&'],
  ['M9 only a bare -c starts a script', "/^-[a-zA-Z]*c/.test(w)", "/^-c$/.test(w)"],
  ['M10 -o takes no value', "i += /^[-+][a-zA-Z]*o$/.test(args[i]) ? 2 : 1;", 'i += 1;'],
  ['M11 /usr/bin/env not named env', "basename(w) === 'env' ? 'env' : w", "w === 'env' ? 'env' : w"],
  ['M12 prefixes not skipped', 'withoutPrefixes(named);', 'named;'],
  ['M13 quoted spaces kept in a bash -c string', "commandsOf(script.replaceAll(QUOTED_SPACE, ' '))", 'commandsOf(script)'],
  ['M14 judge hands words, not raw', 'const cmd = { words, line: words.join(\' \'), raw };', 'const cmd = { words, line: words.join(\' \'), raw: words };'],
  ['M15 env alone refused even with -i', "return at >= 0 && !named.slice(at).some((w) => /^(-i|--ignore-environment|-)$/.test(w));", 'return at >= 0;'],
  ['M16 every word counts (some instead of every)', "args.every((w) => w.startsWith('-'))", "args.some((w) => w.startsWith('-'))"],
  ['M17 zsh not a shell', "new Set(['sh', 'bash', 'zsh', 'source', '.'])", "new Set(['sh', 'bash', 'source', '.'])"],
];
for (const [name, from, to] of M) {
  if (!orig.includes(from)) { console.log(`${name}: PATTERN NOT FOUND`); continue; }
  writeFileSync(file, orig.replace(from, to));
  const r = spawnSync('node', ['.claude/hooks/guard.test.mjs'], { encoding: 'utf8', timeout: 120000 });
  const fails = (r.stdout + r.stderr).split('\n').filter((l) => l.startsWith('FAIL')).map((l) => l.slice(5, 60));
  const why = (r.stdout + r.stderr).split('\n').find((l) => /^(not refused|refused by|let through|null !==|'env-dump' !==)/.test(l)) ?? '';
  console.log(`${name}: exit ${r.status} ${r.status === 0 ? 'SURVIVED' : 'killed'}${fails.length ? ' | ' + fails.join('; ') : ''}${why ? ' | ' + why.slice(0, 90) : ''}`);
}
writeFileSync(file, orig);
