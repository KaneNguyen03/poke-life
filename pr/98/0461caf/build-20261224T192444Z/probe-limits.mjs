import { join } from 'node:path';

const { judge } = await import(join(process.argv[2], '.claude/hooks/guard.mjs'));
const verdict = (command) =>
  judge({ tool_name: 'Bash', tool_input: { command }, cwd: '/nonexistent' }, { env: {}, home: '/nonexistent' })?.id ?? 'let through';
const read = (file_path) =>
  judge({ tool_name: 'Read', tool_input: { file_path } }, { env: {}, home: '/nonexistent' })?.id ?? 'let through';
for (const command of [
  'bash scripts/print-it.sh',
  'npm run some-script',
  "node -e 'console.log(process.env)'",
  'python3 -c "import os; print(os.environ)"',
  'xargs env < /dev/null',
  'find . -maxdepth 0 -exec env \\;',
  "sg docker -c 'env'",
  "dash -c 'env'",
  "fish -c 'env'",
  'echo "$(env)"',
  "bash -c 'true\nenv'",
  'eval env',
  'readonly -p',
  'command -v env',
  'env -i',
  'env -i SOME_NAME=1',
  'sudo env',
  'timeout 5 env',
  "sh -c 'export -p'",
  'env -S "node x.mjs"',
])
  console.log(`${verdict(command).padEnd(12)} ${JSON.stringify(command)}`);
console.log(`${read('/proc/self/environ').padEnd(12)} Read tool: /proc/self/environ`);
