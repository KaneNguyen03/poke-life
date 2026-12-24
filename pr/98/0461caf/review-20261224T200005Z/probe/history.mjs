import { createReadStream, readdirSync, statSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { join } from 'node:path';
const [, , headPath, mainPath, home, root] = process.argv;
const head = await import(headPath);
const main = await import(mainPath);
const dirs = readdirSync(root).filter((d) => d.includes('poke')).map((d) => join(root, d));
const files = dirs.flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.jsonl')).map((f) => join(d, f)));
const seen = new Set();
let total = 0;
const refused = new Map();
for (const file of files) {
  const rl = createInterface({ input: createReadStream(file), crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line.includes('"tool_use"') || !line.includes('"command"')) continue;
    let entry;
    try { entry = JSON.parse(line); } catch { continue; }
    if (entry.type !== 'assistant') continue;
    for (const part of entry.message?.content ?? []) {
      if (part?.type !== 'tool_use' || !/Bash$|Monitor$/.test(part.name)) continue;
      const command = part.input?.command;
      if (typeof command !== 'string') continue;
      total += 1;
      if (seen.has(command)) continue;
      seen.add(command);
      const input = { tool_name: 'Bash', tool_input: { command }, cwd: '/nonexistent-cwd' };
      const h = head.judge(input, { env: {}, home })?.id ?? 'pass';
      const m = main.judge(input, { env: {}, home })?.id ?? 'pass';
      if (h !== m) {
        const key = `${h} main:${m}`;
        if (!refused.has(command)) refused.set(command, { key, n: 0 });
      }
    }
  }
}
console.log(`files ${files.length}, Bash/Monitor calls ${total}, distinct commands ${seen.size}, head differs from main on ${refused.size}`);
for (const [command, { key }] of refused) console.log(`${key}\t${JSON.stringify(command.length > 400 ? command.slice(0, 400) + '…' : command)}`);
