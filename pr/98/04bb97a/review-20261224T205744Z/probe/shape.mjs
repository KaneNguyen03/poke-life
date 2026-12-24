import { createReadStream, readdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { join } from 'node:path';
const root = process.argv[2];
const seen = new Set(); let a = 0, b = 0, c = 0;
for (const d of readdirSync(root).filter((x) => x.includes('poke')).map((x) => join(root, x)))
  for (const f of readdirSync(d).filter((x) => x.endsWith('.jsonl'))) {
    for await (const line of createInterface({ input: createReadStream(join(d, f)), crlfDelay: Infinity })) {
      if (!line.includes('"tool_use"') || !line.includes('"command"')) continue;
      let e; try { e = JSON.parse(line); } catch { continue; }
      if (e.type !== 'assistant') continue;
      for (const p of e.message?.content ?? []) {
        const cmd = p?.input?.command; if (p?.type !== 'tool_use' || typeof cmd !== 'string' || seen.has(cmd)) continue; seen.add(cmd);
        if (/\b(ba|z|da)?sh\s+(-[a-zA-Z]+\s+)*-[a-zA-Z]*c\s+['"]\s*\d*[<>]/.test(cmd)) a++;
        if (/(^|[;&|(]\s*)(env|printenv|export|set|declare)\b[^;&|\n]*\s\d*>&\d\s+\S/.test(cmd) && !/\d*>&\d\s*($|[;|&)])/.test(cmd)) b++;
        if (/\benv\b[^;|\n]*\s2>&1\s+[a-z]/.test(cmd)) c++;
      }
    }
  }
console.log(`distinct ${seen.size}; a shell -c script that starts with a redirection: ${a}; env/printenv/export/set/declare with a >&N redirection followed by more words: ${b}; env … 2>&1 <word>: ${c}`);
