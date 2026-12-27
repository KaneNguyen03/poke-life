import { readFileSync } from 'node:fs';
for (const f of process.argv.slice(2)) {
  const rows = readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  rows.forEach((r, i) => {
    const ok = r.started !== null && r.sent !== null && r.end !== null && r.started <= r.sent && r.sent <= r.end && r.end <= r.t1;
    const s = (a, b) => ((b - a) / 1000).toFixed(3);
    console.log(`${f.split('/').pop()}\t${i + 1}\tstart-mark ${s(r.t0, r.started)} s after spawn\tsignal +${s(r.started, r.sent)} s\tend mark +${s(r.sent, r.end)} s\treturn +${s(r.end, r.t1)} s\tstatus ${r.status}\torder ${ok ? 'start<signal<end<return' : 'WRONG'}`);
  });
}
