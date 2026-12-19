import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const [listFile, outFile, projectDir, featureCwd, mainCwd] = process.argv.slice(2);
const items = JSON.parse(readFileSync(listFile, 'utf8'));
const list = Array.isArray(items) ? items : items.items;

function toolInput(item) {
  if (item.tool === 'Read') return { file_path: item.input };
  if (item.tool === 'Grep') {
    const [pattern, path, glob] = item.input.split('\t');
    return { pattern, ...(path ? { path } : {}), ...(glob ? { glob } : {}) };
  }
  if (item.tool === 'Monitor') return { command: item.input, description: 'watch' };
  return { command: item.input, description: 'run' };
}

const results = list.map((item, index) => {
  const cwd = item.cwd === 'main' ? mainCwd : featureCwd;
  const payload = {
    session_id: 'qa',
    transcript_path: '/dev/null',
    cwd,
    permission_mode: 'bypassPermissions',
    hook_event_name: 'PreToolUse',
    tool_name: item.tool,
    tool_input: toolInput(item),
    tool_use_id: `t${index}`,
  };
  const started = process.hrtime.bigint();
  const run = spawnSync('/bin/sh', ['-c', 'node "${CLAUDE_PROJECT_DIR}/.claude/hooks/guard.mjs"'], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
    cwd,
    env: { ...process.env, CLAUDE_PROJECT_DIR: projectDir },
    timeout: 10000,
  });
  const ms = Number(process.hrtime.bigint() - started) / 1e6;
  const rule = run.stderr.match(/agent guard refused \(([^)]+)\)/)?.[1] ?? null;
  return { ...item, exit: run.status, rule, ms: Math.round(ms), stderr: run.stderr.trim().slice(0, 300) };
});
writeFileSync(outFile, JSON.stringify(results, null, 1));
const refused = results.filter((r) => r.exit === 2).length;
const other = results.filter((r) => r.exit !== 0 && r.exit !== 2).length;
console.log(`${results.length} run: ${refused} refused, ${results.length - refused - other} let through, ${other} other exits`);
