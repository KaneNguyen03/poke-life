import { spawnSync } from 'node:child_process';
const [guard, cwd] = process.argv.slice(2);
const forms = [["env | cut -d= -f1 | sort | tr '\\n' ' '", 'old probe'], ["compgen -e | sort | tr '\\n' ' '", 'new probe']];
for (const [command, name] of forms) {
  const r = spawnSync('node', [guard], { input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command }, cwd }), encoding: 'utf8' });
  console.log(`${name}: exit ${r.status} ${(r.stderr + r.stdout).split('\n')[0].slice(0, 200)}`);
}
