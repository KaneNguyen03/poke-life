import { readFileSync, writeFileSync, unlinkSync, existsSync, appendFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const clone = process.argv[2];
const log = process.argv[3];
const only = process.argv[4] ? new Set(process.argv[4].split(',')) : null;
const sha = (b) => createHash('sha256').update(b).digest('hex');

const WEB = (files) => ({ cwd: 'apps/web', cmd: `npx --no-install vitest run ${files}` });
const WEB_ALL = { cwd: 'apps/web', cmd: 'npx --no-install vitest run' };
const SEED_INT = { cwd: 'apps/api', cmd: 'node ../../scripts/dev-env.mjs npx --no-install vitest run --project int prisma/seed/seed.int.test.ts' };
const PHOTO_T = WEB('src/shared/ui/ProductPhoto.test.tsx');
const DRAW_T = WEB('src/shared/ui/IngredientDrawing.test.tsx');
const THEME_T = WEB('src/app/theme.test.ts');

const once = (from, to) => (s) => {
  const n = s.split(from).length - 1;
  if (n !== 1) throw new Error(`expected one match, found ${n}: ${from.slice(0, 60)}`);
  return s.replace(from, to);
};
const first = (from, to) => (s) => {
  if (!s.includes(from)) throw new Error(`no match: ${from}`);
  return s.replace(from, to);
};
const swap = (a, b) => (s) => {
  if (s.split(a).length !== 2 || s.split(b).length !== 2) throw new Error('swap needs one of each');
  return s.replace(a, '\u0000A').replace(b, a).replace('\u0000A', b);
};

const F = {
  theme: 'apps/web/src/app/theme.css',
  photo: 'apps/web/src/shared/ui/ProductPhoto.tsx',
  draw: 'apps/web/src/shared/ui/IngredientDrawing.tsx',
  shell: 'apps/web/src/app/Shell.tsx',
  card: 'apps/web/src/features/menu/ProductCard.tsx',
  build: 'apps/web/src/features/bowl-builder/BowlBuilderPage.tsx',
  seed: 'apps/api/prisma/seed/seed.ts',
  vi: 'apps/web/src/shared/i18n/locales/vi.json',
  en: 'apps/web/src/shared/i18n/locales/en.json',
};

function swapFaceRanges(s) {
  const face = (file) => {
    const i = s.indexOf(`url('/fonts/${file}')`);
    const start = s.indexOf('unicode-range:', i);
    const end = s.indexOf(';', start);
    return [start, end];
  };
  const [va, vb] = face('be-vietnam-pro-vietnamese-400.woff2');
  const [la, lb] = face('be-vietnam-pro-latin-400.woff2');
  const v = s.slice(va, vb), l = s.slice(la, lb);
  if (va > la) throw new Error('order');
  return s.slice(0, va) + l + s.slice(vb, la) + v + s.slice(lb);
}

const MUTANTS = [
  { id: 'Q8', what: 'footer moved inside main', file: F.shell, fn: once("        <Outlet />\n      </main>\n      <footer className=\"mx-auto w-full max-w-page px-gutter py-6 text-xs text-muted md:px-gutter-lg\">\n        {t('footer.photos')}\n      </footer>", "        <Outlet />\n        <footer className=\"mx-auto w-full max-w-page px-gutter py-6 text-xs text-muted md:px-gutter-lg\">\n          {t('footer.photos')}\n        </footer>\n      </main>"), run: WEB_ALL },
  { id: 'Q12', what: 'crop scale 1.03/--bowl -> 1/--bowl', file: F.photo, fn: once('[transform:scale(calc(1.03/var(--bowl)))]', '[transform:scale(calc(1/var(--bowl)))]'), run: WEB_ALL },
  { id: 'Q13', what: 'crop scale removed', file: F.photo, fn: once(' [transform:scale(calc(1.03/var(--bowl)))]', ''), run: WEB_ALL },
  { id: 'Q14', what: 'lg:size-(--size-wide) removed', file: F.photo, fn: once(' lg:size-(--size-wide)', ''), run: WEB_ALL },
  { id: 'Q21', what: 'footer text-xs -> text-sm', file: F.shell, fn: once('py-6 text-xs text-muted', 'py-6 text-sm text-muted'), run: WEB_ALL },
  { id: 'Q22', what: 'Vietnamese footer line changed', file: F.vi, fn: once('"footer.photos": "Ảnh món ăn được tạo bằng AI."', '"footer.photos": "Ảnh minh họa."'), run: WEB_ALL },
  { id: 'Q23', what: 'English footer line changed', file: F.en, fn: once('"footer.photos": "Dish photos are AI-generated."', '"footer.photos": "Photos for illustration."'), run: WEB_ALL },
  { id: 'Q24', what: 'ProductCard: a side card uses the bowl-card place', file: F.card, fn: once("place={product.kind === 'SIGNATURE_BOWL' ? 'bowl-card' : 'side-card'}", 'place="bowl-card"'), run: WEB_ALL },
  { id: 'Q25', what: 'ProductCard: photo not placed', file: F.card, fn: (s) => { const r = s.replace(/      <div className="flex justify-center">\n[\s\S]*?\n      <\/div>\n/, ''); if (r === s) throw new Error('no match'); return r; }, run: WEB_ALL },
  { id: 'Q26', what: 'Builder: drawing keyed by the English name', file: F.build, fn: once('<IngredientDrawing slug={ingredient.slug} tinted />', '<IngredientDrawing slug={ingredient.nameEn} tinted />'), run: WEB_ALL },
  { id: 'Q27', what: 'Builder: drawing not tinted', file: F.build, fn: once('<IngredientDrawing slug={ingredient.slug} tinted />', '<IngredientDrawing slug={ingredient.slug} />'), run: WEB_ALL },
  { id: 'Q33', what: 'drawing svg loses text-food-outline', file: F.draw, fn: once('className="relative size-10 text-food-outline"', 'className="relative size-10"'), run: WEB_ALL },
  { id: 'Q34', what: 'plate disc bg-food-plate -> bg-surface', file: F.draw, fn: once('rounded-full bg-food-plate ${className}', 'rounded-full bg-surface ${className}'), run: WEB_ALL },
  { id: 'Q35', what: 'photo circle loses rounded-full', file: F.photo, fn: once('overflow-hidden rounded-full bg-surface-muted', 'overflow-hidden bg-surface-muted'), run: WEB_ALL },
  { id: 'Q36', what: 'photo circle loses its shadow (shadow-(--shadow-photo) removed)', file: F.photo, fn: once(' shadow-(--shadow-photo)', ''), run: WEB_ALL },
  { id: 'R-B1a', what: 'B1 reverted: shadow-(--shadow-photo) -> shadow-photo', file: F.photo, fn: once('shadow-(--shadow-photo)', 'shadow-photo'), run: WEB_ALL },
  { id: 'R-B1b', what: 'wrong token: shadow-(--shadow-photo) -> shadow-(--shadow-md)', file: F.photo, fn: once('shadow-(--shadow-photo)', 'shadow-(--shadow-md)'), run: WEB_ALL },
  { id: 'R-B1c', what: 'dark --shadow-photo loses its 1px line ring (theme.css)', file: F.theme, fn: once('      0 0 0 1px var(--color-line), 0 4px 8px -2px rgb(8 5 3 / 0.5),', '      0 4px 8px -2px rgb(8 5 3 / 0.5),'), run: WEB_ALL },
  { id: 'R-N4a', what: 'N4 reverted: float sizes formula', file: F.photo, fn: once('px((diameter * 103) / Math.round((source?.ratio ?? 1) * 100))', 'px((diameter * 1.03) / (source?.ratio ?? 1))'), run: WEB_ALL },
  { id: 'R-N4b', what: 'Math.round(ratio*100) -> Math.floor(ratio*100)', file: F.photo, fn: once('Math.round((source?.ratio ?? 1) * 100)', 'Math.floor((source?.ratio ?? 1) * 100)'), run: WEB_ALL },
  { id: 'R-N4c', what: 'sizes factor 103 -> 100', file: F.photo, fn: once('(diameter * 103)', '(diameter * 100)'), run: WEB_ALL },
  { id: 'R-S3a', what: 'S3 reverted: flex-wrap removed from the drawing-and-name span', file: F.build, fn: once('<span className="flex flex-wrap items-center gap-3">', '<span className="flex items-center gap-3">'), run: WEB_ALL },
  { id: 'R-S3b', what: 'drawing-and-name span stacked always (flex-col)', file: F.build, fn: once('<span className="flex flex-wrap items-center gap-3">', '<span className="flex flex-col items-start gap-3">'), run: WEB_ALL },
  { id: 'R-S2a', what: 'footer placed before main', file: F.shell, fn: (s) => { const f = s.match(/      <footer[\s\S]*?<\/footer>\n/)[0]; const r = s.replace(f, '').replace('      <main', f + '      <main'); if (r === s) throw new Error('no match'); return r; }, run: WEB_ALL },
  { id: 'R-S2b', what: 'footer text-muted -> text-ink', file: F.shell, fn: once('py-6 text-xs text-muted', 'py-6 text-xs text-ink'), run: WEB_ALL },
  { id: 'R-S2c', what: 'ProductCard marks its photo decorative', file: F.card, fn: once("place={product.kind === 'SIGNATURE_BOWL' ? 'bowl-card' : 'side-card'}", "place={product.kind === 'SIGNATURE_BOWL' ? 'bowl-card' : 'side-card'}\n          decorative"), run: WEB_ALL },
  { id: 'R-S2d', what: 'Builder: drawing rendered twice per row', file: F.build, fn: once('<IngredientDrawing slug={ingredient.slug} tinted />', '<IngredientDrawing slug={ingredient.slug} tinted />\n          <IngredientDrawing slug={ingredient.slug} tinted />'), run: WEB_ALL },
  { id: 'R-S1a', what: 'drawing strokeLinejoin round -> miter', file: F.draw, fn: once('strokeLinejoin="round"', 'strokeLinejoin="miter"'), run: WEB_ALL },
  { id: 'R-S1b', what: 'photo circle loses overflow-hidden', file: F.photo, fn: once('place-items-center overflow-hidden rounded-full', 'place-items-center rounded-full'), run: WEB_ALL },
];
const BIN = [];

function run(m, restore) {
  const t0 = Date.now();
  const r = spawnSync('bash', ['-lc', m.run.cmd], { cwd: join(clone, m.run.cwd), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: { ...process.env, CI: '1', FORCE_COLOR: '0', NO_COLOR: '1' } });
  restore();
  const out = (r.stdout ?? '') + (r.stderr ?? '');
  const lines = out.split('\n');
  const catchLine = lines.find((l) => /^\s*(×|✗|FAIL|❯ .*\(\d+ tests? \| \d+ failed)|AssertionError|error TS|Error: |✖|Could not resolve|failed to resolve|no-unused-vars/.test(l)) ?? '';
  const summary = lines.filter((l) => /Tests\s+\d+|Test Files\s+\d+/.test(l)).join(' | ');
  const status = r.status === 0 ? 'SURVIVED' : 'killed';
  const rec = `${m.id}\t${status}\texit ${r.status}\t${m.what}\tcmd: (cd ${m.run.cwd} && ${m.run.cmd})\t${summary.replace(/\s+/g, ' ').trim()}\tcatch: ${catchLine.trim().slice(0, 220)}\t${Math.round((Date.now() - t0) / 1000)}s`;
  appendFileSync(log, rec + '\n');
  console.log(rec);
  writeFileSync(join(log + '.d', `${m.id}.txt`), out);
}

import { mkdirSync } from 'node:fs';
mkdirSync(log + '.d', { recursive: true });
for (const m of MUTANTS) {
  if (only && !only.has(m.id)) continue;
  const p = join(clone, m.file);
  const orig = readFileSync(p);
  const before = sha(orig);
  let mutated;
  try { mutated = m.fn(orig.toString('utf8')); } catch (e) { appendFileSync(log, `${m.id}\tNOT-APPLIED\t${e.message}\n`); console.log(m.id, 'NOT APPLIED', e.message); continue; }
  if (process.env.DRY) { console.log(m.id, 'applies', mutated !== orig.toString('utf8')); continue; }
  writeFileSync(p, mutated);
  run(m, () => writeFileSync(p, orig));
  if (sha(readFileSync(p)) !== before) { console.error('RESTORE FAILED', p); process.exit(9); }
}
for (const m of BIN) {
  if (only && !only.has(m.id)) continue;
  const restore = m.apply();
  run(m, restore);
}
const st = spawnSync('git', ['status', '--porcelain'], { cwd: clone, encoding: 'utf8' }).stdout;
appendFileSync(log, `git status after: ${st.trim() === '' ? 'clean' : st}\n`);
console.log('git status after:', st.trim() === '' ? 'clean' : st);
