import { createReadStream, readdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { join } from 'node:path';
const root = process.argv[2];
const dirs = readdirSync(root).filter((d) => d.includes('poke')).map((d) => join(root, d));
const seen = new Set(); let redir = 0, npmEnv = 0, dumpRedir = 0, setsid = 0, builtin = 0;
const ex = [];
for (const d of dirs) for (const f of readdirSync(d).filter((x) => x.endsWith('.jsonl'))) {
  const rl = createInterface({ input: createReadStream(join(d, f)), crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line.includes('"tool_use"') || !line.includes('"command"')) continue;
    let e; try { e = JSON.parse(line); } catch { continue; }
    if (e.type !== 'assistant') continue;
    for (const p of e.message?.content ?? []) {
      if (p?.type !== 'tool_use' || !/Bash$|Monitor$/.test(p.name)) continue;
      const c = p.input?.command; if (typeof c !== 'string' || seen.has(c)) continue; seen.add(c);
      if (/2>&1/.test(c)) redir++;
      if (/\b(npm|pnpm|yarn) (run|run-script) (-s )?env\b(?!:)/.test(c)) { npmEnv++; ex.push(c.slice(0, 100)); }
      if (/(^|[;&|(\n]\s*)(env|printenv|export( -[a-z]+)*|set|declare( -[a-z]+)*|typeset( -[a-z]+)*)\s+(\d?>|&>|>|<)/.test(c)) { dumpRedir++; ex.push('R ' + c.slice(0, 100)); }
      if (/(^|[;&|(]\s*)builtin (export|declare|set|typeset)\b/.test(c)) builtin++;
    }
  }
}
console.log(`distinct ${seen.size}; with 2>&1: ${redir} (${(100 * redir / seen.size).toFixed(0)}%); npm run env: ${npmEnv}; dump word then redirect: ${dumpRedir}; builtin export/declare/set: ${builtin}`);
console.log(ex.join('\n'));
