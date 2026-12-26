export async function resolve(spec, ctx, next) {
  if (spec === 'node:test') return { url: new URL('./stub-test.mjs', import.meta.url).href, shortCircuit: true };
  return next(spec, ctx);
}
