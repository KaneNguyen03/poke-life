import { spawnSync } from 'node:child_process';

const [, , headDir, baseDir, home] = process.argv;
for (const command of ['> a 2>&1', '2>&1', '<', '>', '2>', '> a', '< /dev/null', '>>', '<<<', '>&2', 'env >', '0<', '<>'])
  for (const [name, dir] of [['head', headDir], ['0461caf', baseDir]]) {
    const r = spawnSync('sh', ['-c', 'node "${CLAUDE_PROJECT_DIR}/.claude/hooks/guard.mjs"'], {
      input: JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd: headDir }),
      env: { PATH: process.env.PATH, HOME: home, CLAUDE_PROJECT_DIR: dir },
      timeout: 10000,
      encoding: 'utf8',
    });
    const err = r.stderr.trimEnd();
    const stack = /\n\s+at /.test(err) ? ' STACK' : '';
    console.log(`${name.padEnd(8)} exit ${r.status}${stack} ${JSON.stringify(command)}${err ? ` [${err.slice(0, 40)}]` : ''}`);
  }
