import { readFileSync, writeFileSync } from 'node:fs';
const [file] = process.argv.slice(2);
let t = readFileSync(file, 'utf8');
const swap = (from, to) => {
  if (t.split(from).length !== 2) throw new Error(`not exactly once: ${from}`);
  t = t.replace(from, to);
};
swap('kill -TERM "$STUB_RUNNER";', 'kill -TERM "$STUB_RUNNER"; date +%s%N > "$STUB_MARK.sent";');
swap('  const r = spawnSync(\n    \'sh\',', '  const t0 = Date.now();\n  const r = spawnSync(\n    \'sh\',');
swap(
  '  const out = `status',
  `  {
    const fs = process.getBuiltinModule('node:fs');
    const m = (f) => (fs.existsSync(f) ? fs.statSync(f).mtimeMs : null);
    const sent = fs.existsSync(\`\${mark}.sent\`) ? Number(BigInt(fs.readFileSync(\`\${mark}.sent\`, 'utf8').trim()) / 1000n) / 1000 : null;
    fs.appendFileSync(process.env.VERIFY_LOG, JSON.stringify({ t0, started: m(\`\${mark}.started\`), sent, end: m(mark), t1: Date.now(), status: r.status, signal: r.signal }) + '\\n');
  }
  const out = \`status`,
);
writeFileSync(file, t);
