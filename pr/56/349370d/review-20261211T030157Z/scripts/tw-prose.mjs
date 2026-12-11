import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
const [clone, themeFile] = process.argv.slice(2);
const require = createRequire(join(clone, 'apps/web/package.json'));
const { compile } = await import(require.resolve('@tailwindcss/node'));
for (const c of ['max-w-prose', 'max-w-page', 'max-w-summary', 'w-prose', 'max-w-(--container-prose)', 'px-gutter', 'rounded', 'shadow', 'rounded-2xl', 'shadow-xl', 'bg-white', 'text-5xl', 'xl:flex-nowrap']) {
  const comp = await compile(readFileSync(themeFile, 'utf8'), { base: join(clone, 'apps/web/src/app'), onDependency() {} });
  const out = comp.build([c]);
  const i = out.indexOf('@layer utilities {');
  const body = i < 0 ? '' : out.slice(i + 18, out.indexOf('\n}', i)).replace(/\s+/g, ' ').trim();
  console.log(`${c}: ${body.includes('.') ? body.slice(0, 160) : '(no rule)'}`);
}
