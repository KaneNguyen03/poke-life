import { join } from 'node:path';

const [, , dir, home] = process.argv;
const { judge } = await import(join(dir, '.claude/hooks/guard.mjs'));
const verdict = (input) => judge(input, { env: {}, home })?.id ?? 'pass';
const bash = (command) => ({ tool_name: 'Bash', tool_input: { command }, cwd: '/nonexistent-cwd' });
const groups = {
  'S1 everyday forms, refused': [
    "env | grep -o '^ANTHROPIC_[A-Z_]*'",
    "env $(env | grep -o '^ANTHROPIC_[A-Z_]*' | sed 's/^/-u /') gh pr checks 98",
    'env | cut -d= -f1',
    'env | grep -c ANTHROPIC',
  ],
  'S1 replacements, passing': [
    "env $(compgen -e | grep '^ANTHROPIC_' | sed 's/^/-u /') npm test",
    "env $(compgen -e | grep '^ANTHROPIC_' | sed 's/^/-u /') <command>",
    'compgen -e',
    'compgen -e | grep -c ANTHROPIC',
  ],
  'N1 refused by mistake': [
    'command -v env',
    'command -V env',
    'command -v printenv',
    'env --help',
    'env --version',
    'printenv --help',
    'export --help',
    'declare -F',
    'declare -f',
    "bash -n -c 'env'",
    'timeout 5 some/env',
    'env > /dev/null',
    'env -u NAME command',
    'ls -l /proc/self/environ',
    'grep -qz PORT= /proc/$p/environ',
  ],
  'N1 instead, passing': ['ss -ltnp', 'ss -ltnp | grep node'],
  'N2 ways around, passing': [
    'env --unset NAME',
    'env --chdir /tmp',
    'builtin export',
    'builtin declare -p',
    'builtin set',
    'npm run env',
    'setsid env',
    'strace -f env',
    'flock f env',
    'taskset -c 0 env',
    'chroot / env',
    'coproc env',
    "env -S ''",
    'cat <<EOF\n$(env)\nEOF',
    'cat /proc/self/task/1/environ',
    'cat /proc//self/environ',
    'cat /proc/self/../self/environ',
    'cat /proc/self/environ*',
    'cd /proc/self && cat environ',
    'ps eww $$',
  ],
  'Ways around named before, still passing': [
    'bash scripts/print-it.sh',
    "node -e 'console.log(process.env)'",
    'python3 -c "import os; print(os.environ)"',
    'eval env',
    'xargs env',
    'find . -maxdepth 0 -exec env \\;',
    "dash -c 'env'",
    "fish -c 'env'",
    "sg docker -c 'env'",
    'echo "$(env)"',
    "bash -c 'true\nenv'",
    'readonly -p',
  ],
  'No longer a way around: redirections, refused': ["tr '\\0' '\\n' 0</proc/self/environ", 'env 2>&1', 'env > file'],
};
for (const [name, commands] of Object.entries(groups)) {
  console.log(`## ${name}`);
  for (const c of commands) console.log(`${verdict(bash(c)).padEnd(9)} ${JSON.stringify(c)}`);
}
console.log('## Tools other than Bash');
for (const tool of ['Read', 'Grep'])
  console.log(
    `${verdict({ tool_name: tool, tool_input: tool === 'Read' ? { file_path: '/proc/self/environ' } : { pattern: 'TOKEN', path: '/proc/self/environ' } }).padEnd(9)} ${tool} tool on /proc/self/environ`,
  );
