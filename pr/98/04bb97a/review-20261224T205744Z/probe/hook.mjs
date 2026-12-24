import { spawnSync } from 'node:child_process';
const [, , headDir, mainDir, home] = process.argv;
const nest = (depth, inner) => {
  let s = inner;
  for (let i = 0; i < depth; i++) s = i === 0 ? `bash -c '${s}'` : `bash -c "${s.replace(/[\\"$`]/g, '\\$&')}"`;
  return s;
};
const bash = (command) => JSON.stringify({ session_id: 'probe', hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command }, cwd: headDir });
const cases = [
  ['empty command', bash('')],
  ['only spaces', bash('     ')],
  ['unterminated single quote', bash("echo 'abc")],
  ['unterminated quote after env', bash("env 'x")],
  ['unterminated double quote', bash('printenv "PATH')],
  ['unterminated $(', bash('echo $(env')],
  ['lone $(', bash('$(')],
  ['bash -c, no string', bash('bash -c')],
  ["bash -c ''", bash("bash -c ''")],
  ['bash -c as last word', bash('echo x | bash -c')],
  ["bash -c 'bash -c'", bash("bash -c 'bash -c'")],
  ['sh -c -- with no string', bash('sh -c --')],
  ['100k chars of words', bash('echo ' + 'a '.repeat(49997))],
  ['100k chars of env |', bash('env |'.repeat(20000))],
  ['100k chars of "', bash('"'.repeat(100000))],
  ["100k chars of '", bash("'".repeat(100000))],
  ['100k chars of $(', bash('$('.repeat(50000))],
  ['100k chars of (', bash('('.repeat(100000))],
  ['100k chars of bash -c ', bash('bash -c '.repeat(12500))],
  ['100k: bash -c "x" ; repeated', bash('bash -c "env -i x"; '.repeat(5000))],
  ['nested bash -c, 20 levels, env inside', bash(nest(20, 'env'))],
  ['nested bash -c, 20 levels, true inside', bash(nest(20, 'true'))],
  ['non-UTF-8 bytes in the command', Buffer.concat([Buffer.from('{"tool_name":"Bash","tool_input":{"command":"echo '), Buffer.from([0xff, 0xfe, 0xc3, 0x28]), Buffer.from(' env"},"cwd":"/"}')])],
  ['non-UTF-8 bytes then env', Buffer.concat([Buffer.from('{"tool_name":"Bash","tool_input":{"command":"'), Buffer.from([0xff, 0xfe]), Buffer.from(' ; env"},"cwd":"/"}')])],
  ['only |', bash('|')],
  ['only ;', bash(';')],
  ['only ;; and &&', bash(';; && || |&')],
  ['NUL in command', bash('env\u0000')],
  ['command is a number', JSON.stringify({ tool_name: 'Bash', tool_input: { command: 5 } })],
  ['no tool_input', JSON.stringify({ tool_name: 'Bash' })],
  ['Monitor tool with env', JSON.stringify({ tool_name: 'Monitor', tool_input: { command: 'env | grep X' } })],
  ['not JSON (expected: fail, exit 1)', 'not json'],
  ['empty stdin (expected: fail, exit 1)', ''],
];
for (const [name, input] of cases) {
  const row = [name, `${Buffer.byteLength(input)} B`];
  for (const dir of [headDir, mainDir]) {
    const t = process.hrtime.bigint();
    const r = spawnSync('sh', ['-c', 'node "${CLAUDE_PROJECT_DIR}/.claude/hooks/guard.mjs"'], { input, env: { PATH: process.env.PATH, HOME: home, CLAUDE_PROJECT_DIR: dir }, timeout: 10000, encoding: 'utf8' });
    const ms = Number(process.hrtime.bigint() - t) / 1e6;
    const err = (r.stderr ?? '').trimEnd();
    const lines = err === '' ? 0 : err.split('\n').length;
    const trace = /\n\s+at /.test(err) ? ' STACK' : '';
    const first = err.split('\n')[0].slice(0, 60);
    row.push(`exit ${r.status}${r.signal ? ' ' + r.signal : ''}, ${lines} line(s)${trace}, ${ms.toFixed(0)} ms${first ? ' [' + first + ']' : ''}${r.stdout ? ' stdout:' + r.stdout.length : ''}`);
  }
  console.log(`${row[0]} (${row[1]})\n  head: ${row[2]}\n  main: ${row[3]}`);
}
