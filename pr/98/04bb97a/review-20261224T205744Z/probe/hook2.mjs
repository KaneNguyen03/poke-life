import { spawnSync } from 'node:child_process';
const [, , headDir, oldDir, home] = process.argv;
const bash = (command) => JSON.stringify({ session_id: 'probe', hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command }, cwd: headDir });
const cases = [
  ['> a 2>&1', bash('> a 2>&1')], ['2>&1', bash('2>&1')], ['<', bash('<')], ['>', bash('>')], ['2>', bash('2>')],
  ['>>', bash('>>')], ['<<<', bash('<<<')], ['<>', bash('<>')], ['0<', bash('0<')], ['> >(cat)', bash('> >(cat)')],
  ['<<EOF only', bash('<<EOF\nEOF')], ['env >', bash('env >')], ['> env', bash('> env')], ['2>&1 | env', bash('2>&1 | env')],
  ['100k of > ', bash('> '.repeat(50000))], ['100k of 2>&1 ', bash('2>&1 '.repeat(20000))], ['100k of <<<', bash('<<<'.repeat(33333))],
  ['100k: env then 50k redirections', bash('env' + ' > x'.repeat(25000))],
  ['non-UTF-8 bytes, no separator', Buffer.concat([Buffer.from('{"tool_name":"Bash","tool_input":{"command":"echo '), Buffer.from([0xff, 0xfe, 0x80, 0xc3]), Buffer.from(' env"},"cwd":"/"}')])],
];
for (const [name, input] of cases) {
  const row = [];
  for (const dir of [headDir, oldDir]) {
    const t = process.hrtime.bigint();
    const r = spawnSync('sh', ['-c', 'node "${CLAUDE_PROJECT_DIR}/.claude/hooks/guard.mjs"'], { input, env: { PATH: process.env.PATH, HOME: home, CLAUDE_PROJECT_DIR: dir }, timeout: 10000, encoding: 'utf8' });
    const ms = Number(process.hrtime.bigint() - t) / 1e6;
    const err = (r.stderr ?? '').trimEnd();
    row.push(`exit ${r.status}${r.signal ? ' ' + r.signal : ''}, ${err ? err.split('\n').length : 0} line(s)${/\n\s+at /.test(err) ? ' STACK' : ''}, ${ms.toFixed(0)} ms${err ? ' [' + err.slice(0, 40) + ']' : ''}`);
  }
  console.log(`${name} (${Buffer.byteLength(input)} B)\n  head:    ${row[0]}\n  0461caf: ${row[1]}`);
}
