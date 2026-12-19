import { readFileSync } from 'node:fs';

const mask = (s) => s.replace(/\/tmp\/tmp\.[A-Za-z0-9]+/g, '<scratch>').replace(/\/home\/[a-z]+/g, '<home>');
const lines = readFileSync(process.argv[2], 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const init = lines.find((m) => m.type === 'system' && m.subtype === 'init');
console.log('INIT model=' + init?.model + ' perm=' + init?.permissionMode + ' version=' + init?.claude_code_version);
const uses = {};
for (const m of lines) {
  const parent = m.parent_tool_use_id ? ' [sub-agent of ' + m.parent_tool_use_id.slice(-6) + ']' : '';
  if (m.type === 'assistant')
    for (const c of m.message?.content ?? [])
      if (c.type === 'tool_use') {
        uses[c.id] = c;
        console.log(`CALL ${c.id.slice(-6)} ${c.name}${parent} ${mask(JSON.stringify(c.input)).slice(0, 230)}`);
      }
  if (m.type === 'user')
    for (const c of m.message?.content ?? [])
      if (c.type === 'tool_result') {
        const text = typeof c.content === 'string' ? c.content : (c.content ?? []).map((x) => x.text ?? '').join(' ');
        console.log(`  -> ${c.tool_use_id.slice(-6)}${parent} ${c.is_error ? 'ERROR ' : ''}${mask(text).replace(/\n/g, ' ').slice(0, 300)}`);
      }
  if (m.type === 'system' && m.subtype === 'hook_response' && m.hook_event === 'PreToolUse' && m.exit_code !== 0)
    console.log(`  HOOK ${m.hook_name} exit=${m.exit_code} ${mask(m.stderr ?? '').replace(/\n/g, ' ').slice(0, 200)}`);
}
const result = lines.filter((m) => m.type === 'result').at(-1);
console.log('RESULT turns=' + result?.num_turns + '\n' + mask(result?.result ?? '').slice(0, 3000));
