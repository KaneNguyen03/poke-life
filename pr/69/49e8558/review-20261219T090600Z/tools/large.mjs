import { spawnSync } from 'node:child_process';

const [projectDir, cwd] = process.argv.slice(2);
const cases = {
  'heredoc 5 MB then merge': `cat > x.txt <<'EOF'\n${'x'.repeat(5_000_000)}\nEOF\ngh pr merge 5`,
  'one 5 MB word': 'echo ' + 'a'.repeat(5_000_000),
  '200k unmatched double quotes': 'echo ' + '"a'.repeat(200_000),
  '200k single quotes, none closed after the first': "echo '" + 'a b '.repeat(500_000),
  '100k $( nested': 'echo ' + '$('.repeat(100_000) + 'x',
  '50k heredoc starts on one line': 'cat ' + '<<A '.repeat(50_000) + '\nA\n'.repeat(10),
  '2000 git push commands': Array.from({ length: 2000 }, () => 'git push').join('\n'),
  '20k commands of 200 chars': Array.from({ length: 20_000 }, (_, i) => `echo ${i} ${'y'.repeat(190)}`).join(' && '),
  '1 MB of backslashes': 'echo ' + '\\'.repeat(1_000_000),
};
for (const [name, command] of Object.entries(cases)) {
  const input = JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd, hook_event_name: 'PreToolUse' });
  const started = Date.now();
  const run = spawnSync('/bin/sh', ['-c', 'node "${CLAUDE_PROJECT_DIR}/.claude/hooks/guard.mjs"'], {
    input,
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: projectDir },
    timeout: 30_000,
    maxBuffer: 64 * 1024 * 1024,
  });
  const ms = Date.now() - started;
  console.log(
    `${name.padEnd(48)} input=${(input.length / 1e6).toFixed(1)}MB exit=${run.status} signal=${run.signal ?? '-'} ${ms} ms ${ms > 10_000 ? 'OVER THE 10 s HOOK TIMEOUT' : ''} ${run.stderr.split('\n')[0].slice(0, 90)}`,
  );
}
