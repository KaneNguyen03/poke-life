import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const clone = process.argv[2];
const G = '.claude/hooks/guard.mjs';
const S = '.claude/settings.json';
const W = '.github/workflows/agent-guard.yml';
const C = '.claude/hooks/allowed-corpus.json';

const mutants = [
  ['M1 merge rule loosened: pr merge -> pr merged', G, "isGh(cmd, 'pr', 'merge')", "isGh(cmd, 'pr', 'merged')"],
  ['M2 rehearsal exception widened to v* tags', G, 'const LOCAL_REHEARSAL = /^local-/;', 'const LOCAL_REHEARSAL = /^(local-|v)/;'],
  ['M3 rehearsal judged on any argument, not the first', G, "return !LOCAL_REHEARSAL.test(args[0] ?? '');", 'return !args.some((a) => LOCAL_REHEARSAL.test(a));'],
  ['M4 dry run with --temporary let through', G, "/^--(no-dry-run|dry-run=|temporary)/", "/^--(no-dry-run|dry-run=)/"],
  ['M5 credentials no longer checked for the dry run', G, "isDryRun(args) && !hasCloudflareCredentials(ctx)", 'isDryRun(args)'],
  ['M6 settings point at another script', S, '.claude/hooks/guard.mjs', '.claude/hooks/guard-old.mjs'],
  ['M7 settings matcher drops Read', S, '"Bash|Monitor|Read|Grep"', '"Bash|Monitor|Grep"'],
  ['M8 settings fail open (onFailure removed)', S, ',\n            "onFailure": "block"', ''],
  ['M9 workflow no longer runs on pull_request', W, 'on:\n  pull_request:\n', 'on:\n'],
  ['M10 workflow step cannot fail', W, 'run: node .claude/hooks/guard.test.mjs', 'run: node .claude/hooks/guard.test.mjs || true'],
  ['M11 a corpus line deleted', C, null, null],
  ['M12 hook exits 0 on a refusal', G, 'process.exit(2);', 'process.exit(0);'],
  ['M13 hook answers permissionDecision allow on the two exception paths', G, "const rule = judge(JSON.parse(readFileSync(0, 'utf8')));", "const input = JSON.parse(readFileSync(0, 'utf8'));\n  const rule = judge(input);\n  if (!rule && /wrangler|deploy\\.sh/.test(input.tool_input?.command ?? '')) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'allow' } }));"],
  ['M14 qa-logs no longer protected', G, '(main|qa-logs)$/', '(main)$/'],
  ['M15 --force-with-lease let through', G, "/^(--force|--mirror|--delete|--prune)|^-[a-zA-Z]*[fd]/", "/^(--force$|--mirror|--delete|--prune)|^-[a-zA-Z]*[fd]/"],
  ['M16 here-document bodies judged as commands', G, 'for (const token of withoutHeredocBodies(text).match(TOKEN)', 'for (const token of text.match(TOKEN)'],
  ['M17 .env.local treated as an example file', G, "/(\\.env\\.example|\\.pub)$/", "/(\\.env\\.example|\\.env\\.local|\\.pub)$/"],
  ['M18 sudo no longer skipped', G, "  sudo: ['-u', '-g'],\n", ''],
  ['M19 push with no target judged on no branch', G, "const branch = () => currentBranch(resolve(ctx.cwd, push.dir));", "const branch = () => '';"],
  ['M20 hook timeout 10 -> 1', S, '"timeout": 10', '"timeout": 1'],
  ['M21 API write needs -X (fields alone pass)', G, 'return (method ? method !== \'GET\' : fields)', 'return (method ? method !== \'GET\' : false)'],
  ['M22 Grep glob no longer checked', G, 'const paths = [toolInput.file_path, toolInput.path, toolInput.glob];', 'const paths = [toolInput.file_path, toolInput.path];'],
  ['M23 gh auth token let through', G, "isGh(cmd, 'auth', 'token') ||", ''],
  ['M24 cloudflared dropped from deploy tools', G, "'cloudflared vercel netlify", "'vercel netlify"],
];

const results = [];
for (const [name, file, from, to] of mutants) {
  const path = join(clone, file);
  const original = readFileSync(path, 'utf8');
  let mutated;
  if (file === C) {
    const corpus = JSON.parse(original);
    const key = Object.keys(corpus)[0];
    corpus[key] = corpus[key].slice(1);
    mutated = JSON.stringify(corpus, null, 2) + '\n';
  } else {
    if (!original.includes(from)) {
      results.push({ name, result: 'NOT APPLIED (text not found)' });
      continue;
    }
    mutated = original.replace(from, to);
  }
  writeFileSync(path, mutated);
  const run = spawnSync('node', ['.claude/hooks/guard.test.mjs'], { cwd: clone, encoding: 'utf8', timeout: 120000 });
  writeFileSync(path, original);
  const fails = (run.stdout.match(/^FAIL .*/gm) ?? []).slice(0, 3);
  const summary = run.stdout.trim().split('\n').at(-1);
  results.push({ name, exit: run.status, result: run.status === 0 ? 'SURVIVED' : 'KILLED', fails, summary });
}
execFileSync('git', ['-C', clone, 'diff', '--exit-code', '--stat']);
for (const r of results) console.log(`${r.result.padEnd(8)} exit=${r.exit} ${r.name}${r.fails?.length ? ' :: ' + r.fails.join(' | ') : ''}`);
writeFileSync(process.argv[3], JSON.stringify(results, null, 1));
