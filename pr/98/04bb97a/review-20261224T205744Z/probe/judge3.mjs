import { readFileSync } from 'node:fs';
const [, , headPath, oldPath, mainPath, listPath, home] = process.argv;
const [head, old, main] = await Promise.all([import(headPath), import(oldPath), import(mainPath)]);
const lines = readFileSync(listPath, 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('##'));
const count = { head: 0, old: 0 };
const changed = [];
for (const line of lines) {
  const command = JSON.parse(line);
  const input = { tool_name: 'Bash', tool_input: { command }, cwd: '/nonexistent-cwd' };
  const h = head.judge(input, { env: {}, home })?.id ?? 'pass';
  const o = old.judge(input, { env: {}, home })?.id ?? 'pass';
  const m = main.judge(input, { env: {}, home })?.id ?? 'pass';
  if (h !== 'pass') count.head++;
  if (o !== 'pass') count.old++;
  if (h !== o) changed.push(`${o} -> ${h}`);
  console.log(`${h.padEnd(9)} 0461caf:${o.padEnd(9)} main:${m.padEnd(9)} ${JSON.stringify(command)}`);
}
console.log(`## ${lines.length} forms; refused at head ${count.head}, pass ${lines.length - count.head}; refused at 0461caf ${count.old}, pass ${lines.length - count.old}; answers changed ${changed.length}`);
