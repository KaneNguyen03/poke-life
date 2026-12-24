import { readFileSync } from 'node:fs';
const [, , headPath, mainPath, listPath, home] = process.argv;
const head = await import(headPath);
const main = await import(mainPath);
const lines = readFileSync(listPath, 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('##'));
const opts = { env: {}, home, rules: undefined };
for (const line of lines) {
  const command = JSON.parse(line);
  const input = { tool_name: 'Bash', tool_input: { command }, cwd: '/nonexistent-cwd' };
  const h = head.judge(input, { env: {}, home })?.id ?? 'pass';
  const m = main.judge(input, { env: {}, home })?.id ?? 'pass';
  console.log(`${h.padEnd(10)} main:${m.padEnd(10)} ${JSON.stringify(command)}`);
}
