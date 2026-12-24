import { createReadStream, readdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { join, basename } from 'node:path';
const [, , headPath, mainPath, home, root] = process.argv;
const head = await import(headPath);
const main = await import(mainPath);
const dirs = readdirSync(root).filter((d) => d.includes('poke')).map((d) => join(root, d));
const seen = new Set();
const cls = new Map();
const days = new Map();
const sessions = new Set();
const add = (k, ex, day, sess) => { const v = cls.get(k) ?? { n: 0, ex: new Set(), days: new Set(), s: new Set() }; v.n++; if (v.ex.size < 4) v.ex.add(ex); v.days.add(day); v.s.add(sess); cls.set(k, v); };
for (const d of dirs) for (const f of readdirSync(d).filter((x) => x.endsWith('.jsonl'))) {
  const rl = createInterface({ input: createReadStream(join(d, f)), crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line.includes('"tool_use"') || !line.includes('"command"')) continue;
    let e; try { e = JSON.parse(line); } catch { continue; }
    if (e.type !== 'assistant') continue;
    for (const p of e.message?.content ?? []) {
      if (p?.type !== 'tool_use' || !/Bash$|Monitor$/.test(p.name)) continue;
      const c = p.input?.command; if (typeof c !== 'string' || seen.has(c)) continue; seen.add(c);
      const input = { tool_name: 'Bash', tool_input: { command: c }, cwd: '/nonexistent-cwd' };
      if ((head.judge(input, { env: {}, home })?.id ?? null) !== 'env-dump') continue;
      if ((main.judge(input, { env: {}, home })?.id ?? null) !== null) continue;
      const day = (e.timestamp ?? '').slice(0, 10); const sess = f;
      const m = c.match(/\benv \| ([^;&)\n]*)/);
      const pipe = m ? m[1].replace(/\s+/g, ' ').slice(0, 90) : '';
      let k;
      if (/environ/.test(c) && !m) k = 'proc-environ';
      else if (/export -n(\s*$|\s*;)/.test(c) && !m) k = 'export -n bare';
      else if (/^grep -o -?E? ?'\^\(?[A-Z_|]+\)?\[A-Z0-9_\]\*'|^grep -o '\^[A-Z_]+\[A-Za-z0-9_\]\*'|^grep -o ["']?\^[A-Z_\\(|)]+\[A-Z_\]\*/.test(pipe) || /^grep -oE? ["']\^\(?[A-Z_|\\]+\)?\[A-Z0-9_\]\*/.test(pipe)) k = 'names: env | grep -o ^PREFIX[A-Z_]*';
      else if (/^cut -d= -f1/.test(pipe)) k = 'names: env | cut -d= -f1 ...';
      else if (/^grep -c /.test(pipe)) k = 'count: env | grep -c';
      else if (/^grep -oE? ["']\^.*=["']/.test(pipe) || /^grep -o -E ["']\^.*=["']/.test(pipe)) k = 'names: env | grep -o ^(A|B)= (name and =)';
      else if (/^grep -q/.test(pipe)) k = 'quiet: env | grep -q';
      else if (/^grep -o/.test(pipe)) k = 'other grep -o: ' + pipe.slice(0, 40);
      else if (pipe) k = 'VALUES? env | ' + pipe.slice(0, 60);
      else k = 'other';
      add(k, (pipe || c).slice(0, 110), day, sess);
    }
  }
}
for (const [k, v] of [...cls].sort((a, b) => b[1].n - a[1].n)) console.log(`${v.n}\t${v.s.size} sessions\t${[...v.days].sort().join(',')}\t${k}\n\t\t${[...v.ex].join('\n\t\t')}`);
