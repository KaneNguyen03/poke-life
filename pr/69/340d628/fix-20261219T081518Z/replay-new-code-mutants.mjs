import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
const clone = process.argv[2];
const G = join(clone, '.claude/hooks/guard.mjs');
const mutants = [
  ['M19 (rewritten) push with no target judged on no branch', ': currentBranch(resolve(ctx.cwd, push.dir));', ": '';"],
  ['S1 checkout in the line ignored', 'if (checkout !== undefined) ctx.branch = checkout;', ''],
  ['S1 -b/-c value ignored', 'if (created >= 0) return args[created + 1];', ''],
  ['S1 --track ignored', "if (args.some((w) => /^(-t|--track)$/.test(w))) return named[0]?.replace(/^[^/]+\\//, '');", ''],
  ['S1 file checkout (--) taken as a branch', " || git.args.includes('--')", ''],
  ['S2 gh basename dropped', "if (basename(args[0] ?? '') !== 'gh'", "if ((args[0] ?? '') !== 'gh'"],
  ['S2 git basename dropped', "if (basename(words[0] ?? '') !== 'git') return null;", "if ((words[0] ?? '') !== 'git') return null;"],
  ['CR4 subshell scope not restored', 'if (raw === LEAVE) Object.assign(ctx, scopes.pop());', ''],
  ['CR2 quoted path not restored', "const pathOf = (word) => word.replaceAll(QUOTED_SPACE, ' ');", 'const pathOf = (word) => word;'],
  ['CR3 -e value judged as a file', '|-e|--regexp|--expression)$/', ')$/'],
  ['CR1 bare tag back to digits and dots', 'const RELEASE_TAG = /^refs\\/tags\\/v|^v\\d/;', 'const RELEASE_TAG = /^refs\\/tags\\/v|^v\\d+(\\.\\d+)*$/;'],
  ['N2 git credential fill dropped', "(gitCommand(cmd)?.verb === 'credential' && words.includes('fill'))", 'false'],
  ['N2 gh auth git-credential dropped', "(isGh(cmd, 'auth', 'git-credential') && args.includes('get')) ||", ''],
  ['N7 releases and deployments dropped', 'apiWrites(cmd, ctx, API.publish) ||', ''],
  ['cd branch reset dropped', 'ctx.branch = undefined;', ''],
];
const original = readFileSync(G, 'utf8');
let killed = 0;
for (const [name, from, to] of mutants) {
  if (!original.includes(from)) { console.log(`NOT APPLIED ${name}`); continue; }
  writeFileSync(G, original.replace(from, to));
  const run = spawnSync('node', ['.claude/hooks/guard.test.mjs'], { cwd: clone, encoding: 'utf8', timeout: 120000 });
  writeFileSync(G, original);
  if (run.status !== 0) killed += 1;
  console.log(`${run.status === 0 ? 'SURVIVED' : 'KILLED  '} ${name} :: ${(run.stdout.match(/^FAIL .*/m) ?? [''])[0].slice(0, 90)}`);
}
console.log(`${killed}/${mutants.length} killed`);
