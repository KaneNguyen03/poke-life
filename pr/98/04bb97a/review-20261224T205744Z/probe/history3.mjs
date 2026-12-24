import { createReadStream, readdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { join } from 'node:path';
const [, , headPath, oldPath, mainPath, home, root] = process.argv;
const [head, old, main] = await Promise.all([import(headPath), import(oldPath), import(mainPath)]);
const rule = head.RULES.find((r) => r.id === 'env-dump');
const dirs = readdirSync(root).filter((d) => d.includes('poke')).map((d) => join(root, d));
const seen = new Set();
let files = 0, calls = 0, headRef = 0, newVsOld = [], newVsMain = 0, lostVsOld = [];
for (const d of dirs) for (const f of readdirSync(d).filter((x) => x.endsWith('.jsonl'))) {
  files++;
  const rl = createInterface({ input: createReadStream(join(d, f)), crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line.includes('"tool_use"') || !line.includes('"command"')) continue;
    let e; try { e = JSON.parse(line); } catch { continue; }
    if (e.type !== 'assistant') continue;
    for (const p of e.message?.content ?? []) {
      if (p?.type !== 'tool_use' || !/Bash$|Monitor$/.test(p.name)) continue;
      const c = p.input?.command; if (typeof c !== 'string') continue; calls++;
      if (seen.has(c)) continue; seen.add(c);
      const input = { tool_name: 'Bash', tool_input: { command: c }, cwd: '/nonexistent-cwd' };
      const h = head.judge(input, { env: {}, home })?.id ?? null;
      const o = old.judge(input, { env: {}, home })?.id ?? null;
      const m = main.judge(input, { env: {}, home })?.id ?? null;
      if (h) headRef++;
      if (h !== m) newVsMain++;
      if (h !== o) {
        const trig = head.commandsOf(c).filter((raw) => rule.refuses({ raw }, {})).map((raw) => raw.join(' ').replace(/\x1f/g, ' ').slice(0, 140));
        (h ? newVsOld : lostVsOld).push({ day: (e.timestamp ?? '').slice(0, 10), h, o, trig });
      }
    }
  }
}
console.log(`files ${files}; calls ${calls}; distinct ${seen.size}; refused by head (any rule) ${headRef}; head differs from main ${newVsMain}; newly refused vs 0461caf ${newVsOld.length}; newly let through vs 0461caf ${lostVsOld.length}`);
for (const x of [...newVsOld, ...lostVsOld]) console.log(JSON.stringify(x));
