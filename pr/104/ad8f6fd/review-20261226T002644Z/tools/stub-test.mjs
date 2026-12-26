const stack = [];
const out = [];
function rec(kind) {
  const f = (name, a, b) => {
    const fn = typeof a === 'function' ? a : b;
    const full = [...stack, name].join(' ');
    out.push({ kind, name, full, depth: stack.length });
    if (kind === 'describe' && typeof fn === 'function') { stack.push(name); try { fn({}); } finally { stack.pop(); } }
  };
  f.skip = f; f.only = f; f.todo = f;
  return f;
}
export const describe = rec('describe'), suite = describe, it = rec('test'), test = it;
const noop = () => {};
export const before = noop, after = noop, beforeEach = noop, afterEach = noop;
export const mock = new Proxy({}, { get: () => noop });
export default test;
process.on('beforeExit', () => { if (!globalThis.__printed) { globalThis.__printed = 1; console.log(JSON.stringify(out)); } });
