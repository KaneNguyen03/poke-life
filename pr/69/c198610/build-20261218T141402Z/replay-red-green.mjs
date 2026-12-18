import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
const [repo, out] = process.argv.slice(2);
const source = readFileSync(join(repo, '.claude/hooks/guard.mjs'), 'utf8');
const ids = [...source.matchAll(/^    id: '([\w-]+)',$/gm)].map((m) => m[1]);
const run = (name, text) => {
  const dir = join(out, name);
  mkdirSync(join(dir, '.claude'), { recursive: true });
  cpSync(join(repo, '.claude/hooks'), join(dir, '.claude/hooks'), { recursive: true });
  cpSync(join(repo, '.claude/settings.json'), join(dir, '.claude/settings.json'));
  writeFileSync(join(dir, '.claude/hooks/guard.mjs'), text);
  const r = spawnSync('node', [join(dir, '.claude/hooks/guard.test.mjs')], { encoding: 'utf8' });
  const failing = r.stdout.split('\n').filter((l) => l.startsWith('FAIL')).map((l) => l.slice(5, 60));
  console.log(`${name.padEnd(28)} exit=${r.status}  ${failing.join(' | ') || r.stdout.trim().split('\n').at(-1)}`);
};
run('unchanged', source);
for (const id of ids) {
  const mutated = source.replace(new RegExp(`\\n  \\{\\n    id: '${id}',[\\s\\S]*?\\n  \\},`), '');
  if (mutated === source) throw new Error(`could not remove ${id}`);
  run(`without-${id}`, mutated);
}
