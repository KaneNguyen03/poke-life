import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
const [, , repo, headPath, mainPath, home] = process.argv;
const head = await import(headPath);
const main = await import(mainPath);
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const md = ['AGENTS.md', 'docs/quality/README.md', 'docs/runbook.md', 'docs/README.md', 'CLAUDE.md', '.claude/hooks/README.md', 'scripts/guards/README.md', 'evals/planted/README.md', 'docs/v2-plan.md', 'docs/architecture.md']
  .map((f) => join(repo, f)).concat(walk(join(repo, '.claude/skills')).filter((f) => f.endsWith('.md')));
const cmds = [];
for (const f of md) {
  let text; try { text = readFileSync(f, 'utf8'); } catch { continue; }
  const rel = relative(repo, f);
  const lines = text.split('\n');
  let inBlock = false, block = [], start = 0;
  lines.forEach((l, i) => {
    if (/^\s*```/.test(l)) {
      if (inBlock) { for (const [j, b] of block.entries()) if (b.trim()) cmds.push([`${rel}:${start + j + 2}`, b.replace(/^\s*\$ /, '')]); block = []; }
      inBlock = !inBlock; start = i; return;
    }
    if (inBlock) { block.push(l); return; }
    for (const m of l.matchAll(/`([^`]+)`/g)) cmds.push([`${rel}:${i + 1}`, m[1]]);
  });
}
for (const f of walk(join(repo, '.github/workflows')).filter((f) => /\.ya?ml$/.test(f))) {
  const rel = relative(repo, f);
  const lines = readFileSync(f, 'utf8').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(\s*)(?:- )?run:\s*(.*)$/);
    if (!m) continue;
    if (/^[|>]/.test(m[2])) {
      const ind = (lines[i + 1] ?? '').match(/^\s*/)[0].length;
      const body = [];
      let j = i + 1;
      for (; j < lines.length && (lines[j].trim() === '' || lines[j].match(/^\s*/)[0].length >= ind); j++) body.push(lines[j].slice(ind));
      cmds.push([`${rel}:${i + 1}`, body.join('\n')]);
      for (const [k, b] of body.entries()) if (b.trim()) cmds.push([`${rel}:${i + 2 + k}`, b]);
    } else cmds.push([`${rel}:${i + 1}`, m[2]]);
  }
}
let n = 0;
for (const [where, command] of cmds) {
  n++;
  const input = { tool_name: 'Bash', tool_input: { command }, cwd: '/nonexistent-cwd' };
  const h = head.judge(input, { env: {}, home })?.id ?? null;
  const m = main.judge(input, { env: {}, home })?.id ?? null;
  if (h !== m) console.log(`${h} (main ${m})\t${where}\t${JSON.stringify(command.slice(0, 200))}`);
}
console.log(`judged ${n} command strings from ${md.length} documents and the workflows`);
