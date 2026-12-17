import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
const root = process.argv[2];
const tw = await import(join(root, 'node_modules/tailwindcss/dist/lib.mjs'));
const twDir = join(root, 'node_modules/tailwindcss');
const loadStylesheet = async (id, base) => {
  const path = id === 'tailwindcss' ? join(twDir, 'index.css') : join(twDir, id.replace(/^tailwindcss\//, ''));
  return { path, base: dirname(path), content: readFileSync(path, 'utf8') };
};
const LIGHT = '0 1px 3px rgb(92 52 24 / 0.07)';
const cases = {
  default: `@theme { --shadow-*: initial; --shadow-md: ${LIGHT}; }`,
  inline: `@theme inline { --shadow-*: initial; --shadow-md: ${LIGHT}; }`,
  static: `@theme static { --shadow-*: initial; --shadow-md: ${LIGHT}; }`,
  varValued: `@theme { --shadow-*: initial; --shadow-md: var(--elevation-md); }`,
};
for (const [name, theme] of Object.entries(cases)) {
  const c = await tw.compile(`@import 'tailwindcss/theme.css' layer(theme);\n@import 'tailwindcss/utilities.css' layer(utilities);\n${theme}\n@tailwind utilities;`, { base: root, loadStylesheet });
  const out = c.build(['shadow-md', 'shadow-(--shadow-md)']);
  const rules = [...out.matchAll(/(\.shadow-[^{]+)\{([^}]*)\}/g)].map(([, sel, body]) => `${sel.trim()} => ${body.match(/--tw-shadow:[^;]+/)?.[0]}`);
  console.log(`[${name}]`, rules.join('\n  '));
}
