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
  { id: 'M33', what: 'theme.css --color-food-salmon #f07f4f -> #000000', file: F.theme, fn: once('--color-food-salmon: #f07f4f;', '--color-food-salmon: #000000;'), run: THEME_T },
  { id: 'M34', what: 'unicode-range swapped between Be Vietnam Pro 400 latin and vietnamese', file: F.theme, fn: swapFaceRanges, run: THEME_T },
  { id: 'M35', what: 'font-display: swap -> block on the first @font-face', file: F.theme, fn: first('font-display: swap;', 'font-display: block;'), run: THEME_T },
  { id: 'Q1', what: 'srcset drops the 768 width', file: F.photo, fn: once("const WIDTHS = ['192', '384', '768', '1024'];", "const WIDTHS = ['192', '384', '1024'];"), run: PHOTO_T },
  { id: 'Q2', what: 'sizes media query 64rem -> 48rem', file: F.photo, fn: once('(min-width: 64rem)', '(min-width: 48rem)'), run: PHOTO_T },
  { id: 'Q3', what: 'sizes ignores the bowl ratio (diameter x 1.03 only)', file: F.photo, fn: once('px((diameter * 1.03) / (source?.ratio ?? 1))', 'px(diameter * 1.03)'), run: PHOTO_T },
  { id: 'Q4', what: 'gyoza bowl ratio 0.64 -> 0.46', file: F.photo, fn: once('gyoza: 0.64,', 'gyoza: 0.46,'), run: PHOTO_T },
  { id: 'Q5', what: 'no-URL fallback renders <img src="" alt=""> instead of the bowl mark', file: F.photo, fn: once('<BowlMark className="size-1/2" />', '<img src="" alt="" className="size-1/2" />'), run: PHOTO_T },
  { id: 'Q6', what: 'Vietnamese alt text uses the English name', file: F.photo, fn: once("const name = locale === 'vi' ? product.nameVi : product.nameEn;", 'const name = product.nameEn;'), run: PHOTO_T },
  { id: 'Q7', what: 'salmon and tuna drawings swapped between their slugs', file: F.draw, fn: swap('\n  salmon: {', '\n  tuna: {'), run: DRAW_T },
  { id: 'Q8', what: 'footer moved inside main', file: F.shell, fn: once("        <Outlet />\n      </main>\n      <footer className=\"mx-auto w-full max-w-page px-gutter py-6 text-xs text-muted md:px-gutter-lg\">\n        {t('footer.photos')}\n      </footer>", "        <Outlet />\n        <footer className=\"mx-auto w-full max-w-page px-gutter py-6 text-xs text-muted md:px-gutter-lg\">\n          {t('footer.photos')}\n        </footer>\n      </main>"), run: WEB_ALL },
  { id: 'Q9', what: 'seed photoUrl uses the 768 file', file: F.seed, fn: once('-1024.webp`;', '-768.webp`;'), run: SEED_INT },
  { id: 'Q10', what: 'decoding async -> sync', file: F.photo, fn: once('decoding="async"', 'decoding="sync"'), run: PHOTO_T },
  { id: 'Q11', what: 'bowl-card loads eagerly', file: F.photo, fn: once("'bowl-card': { phone: 232, wide: 240, eager: false }", "'bowl-card': { phone: 232, wide: 240, eager: true }"), run: PHOTO_T },
  { id: 'Q12', what: 'crop scale 1.03/--bowl -> 1/--bowl', file: F.photo, fn: once('[transform:scale(calc(1.03/var(--bowl)))]', '[transform:scale(calc(1/var(--bowl)))]'), run: PHOTO_T },
  { id: 'Q13', what: 'crop scale removed', file: F.photo, fn: once(' [transform:scale(calc(1.03/var(--bowl)))]', ''), run: PHOTO_T },
  { id: 'Q14', what: 'circle keeps the phone diameter from 1024 px (lg:size-(--size-wide) removed)', file: F.photo, fn: once(' lg:size-(--size-wide)', ''), run: WEB_ALL },
  { id: 'Q15', what: 'IngredientDrawing aria-hidden removed', file: F.draw, fn: once('      aria-hidden="true"\n      className={`relative grid', '      className={`relative grid'), run: DRAW_T },
  { id: 'Q16', what: 'tofu tinted with its own colour instead of surface-muted', file: F.draw, fn: once("  tofu: {\n    tint: NEAR_WHITE,", "  tofu: {\n    tint: 'var(--color-food-tofu)',"), run: DRAW_T },
  { id: 'Q17', what: 'IngredientDrawing own-property check removed (CodeRabbit fix reverted)', file: F.draw, fn: once('(Object.hasOwn(DRAWINGS, slug) ? DRAWINGS[slug] : undefined)', 'DRAWINGS[slug]'), run: DRAW_T },
  { id: 'Q18', what: 'ProductPhoto own-property check removed', file: F.photo, fn: once('Object.hasOwn(BOWL_RATIOS, photo) ? BOWL_RATIOS[photo] : undefined', 'BOWL_RATIOS[photo]'), run: PHOTO_T },
  { id: 'Q19', what: 'a side gets the bowl alt phrasing', file: F.photo, fn: once("product.kind === 'SIGNATURE_BOWL' ? 'photo.bowl' : 'photo.side'", "'photo.bowl'"), run: PHOTO_T },
  { id: 'Q20', what: 'decorative ignored (alt always the name)', file: F.photo, fn: (s) => { const r = s.replace(/decorative\n(\s*)\? ''/, "false\n$1? ''"); if (r === s) throw new Error('no match'); return r; }, run: PHOTO_T },
  { id: 'Q21', what: 'footer text-xs -> text-sm', file: F.shell, fn: once('py-6 text-xs text-muted', 'py-6 text-sm text-muted'), run: WEB_ALL },
  { id: 'Q22', what: 'Vietnamese footer line changed', file: F.vi, fn: once('"footer.photos": "Ảnh món ăn được tạo bằng AI."', '"footer.photos": "Ảnh minh họa."'), run: WEB_ALL },
  { id: 'Q23', what: 'English footer line changed', file: F.en, fn: once('"footer.photos": "Dish photos are AI-generated."', '"footer.photos": "Photos for illustration."'), run: WEB_ALL },
  { id: 'Q24', what: 'ProductCard: a side card uses the bowl-card place', file: F.card, fn: once("place={product.kind === 'SIGNATURE_BOWL' ? 'bowl-card' : 'side-card'}", 'place="bowl-card"'), run: WEB_ALL },
  { id: 'Q25', what: 'ProductCard: photo not placed', file: F.card, fn: (s) => { const r = s.replace(/      <div className="flex justify-center">\n[\s\S]*?\n      <\/div>\n/, ''); if (r === s) throw new Error('no match'); return r; }, run: WEB_ALL },
  { id: 'Q26', what: 'Builder: drawing keyed by the English name (every row the fallback)', file: F.build, fn: once('<IngredientDrawing slug={ingredient.slug} tinted />', '<IngredientDrawing slug={ingredient.nameEn} tinted />'), run: WEB_ALL },
  { id: 'Q27', what: 'Builder: drawing not tinted', file: F.build, fn: once('<IngredientDrawing slug={ingredient.slug} tinted />', '<IngredientDrawing slug={ingredient.slug} />'), run: WEB_ALL },
  { id: 'Q28', what: 'sizes rounds with Math.round instead of Math.ceil', file: F.photo, fn: once('Math.ceil(value)', 'Math.round(value)'), run: PHOTO_T },
  { id: 'Q29', what: 'img width 1024 -> 768', file: F.photo, fn: once('width={1024}', 'width={768}'), run: PHOTO_T },
  { id: 'Q30', what: 'hero loses fetchpriority', file: F.photo, fn: once("fetchPriority={place === 'hero' ? 'high' : undefined}", 'fetchPriority={undefined}'), run: PHOTO_T },
  { id: 'Q31', what: 'dark --color-food-plate removed', file: F.theme, fn: once('    --color-food-plate: #f4eadb;\n', ''), run: THEME_T },
  { id: 'Q32', what: 'bare transition-transform added to the photo img', file: F.photo, fn: once('className="size-full object-cover', 'className="size-full object-cover transition-transform'), run: WEB_ALL },
  { id: 'Q33', what: 'drawing svg loses its food-outline colour (text-food-outline removed)', file: F.draw, fn: once('className="relative size-10 text-food-outline"', 'className="relative size-10"'), run: DRAW_T },
  { id: 'Q34', what: 'plate disc colour bg-food-plate -> bg-surface', file: F.draw, fn: once('rounded-full bg-food-plate ${className}', 'rounded-full bg-surface ${className}'), run: DRAW_T },
  { id: 'Q35', what: 'photo circle loses rounded-full', file: F.photo, fn: once('overflow-hidden rounded-full bg-surface-muted', 'overflow-hidden bg-surface-muted'), run: WEB_ALL },
  { id: 'Q36', what: 'photo circle loses shadow-photo', file: F.photo, fn: once(' shadow-photo', ''), run: WEB_ALL },
  { id: 'Q37', what: 'seed: miso-soup imageUrl kept null (sides without photoUrl)', file: F.seed, fn: once("const data = { ...side, kind: 'SIDE' as const, imageUrl: photoUrl(side.slug) };", "const data = { ...side, kind: 'SIDE' as const, imageUrl: side.slug === 'miso-soup' ? null : photoUrl(side.slug) };"), run: SEED_INT },
  { id: 'B-lint', what: 'unused variable in ProductPhoto.tsx', file: F.photo, fn: once("const WIDTHS = ['192', '384', '768', '1024'];", "const WIDTHS = ['192', '384', '768', '1024'];\nconst unusedQa = 1;"), run: { cwd: '.', cmd: 'npm run lint -w @poke-life/web' } },
  { id: 'B-typecheck', what: 'type error in ProductPhoto.tsx', file: F.photo, fn: once("const WIDTHS = ['192', '384', '768', '1024'];", "const WIDTHS: number[] = ['192', '384', '768', '1024'];"), run: { cwd: '.', cmd: 'npm run typecheck -w @poke-life/web' } },
  { id: 'B-build', what: 'broken import in IngredientDrawing.tsx', file: F.draw, fn: once("import type { ReactNode } from 'react';", "import type { ReactNode } from 'react';\nimport './missing-qa.js';"), run: { cwd: '.', cmd: 'npm run build -w @poke-life/web' } },
];

const BIN = [
  { id: 'Q38', what: 'classic-salmon-1024.webp replaced by the 768 px file (wrong pixel width, right name)', run: PHOTO_T, apply: () => { const p = join(clone, 'apps/web/public/images/products/classic-salmon-1024.webp'); const keep = readFileSync(p); writeFileSync(p, readFileSync(join(clone, 'apps/web/public/images/products/classic-salmon-768.webp'))); return () => writeFileSync(p, keep); } },
  { id: 'Q39', what: 'a PNG original added beside the WebP files', run: PHOTO_T, apply: () => { const p = join(clone, 'apps/web/public/images/products/classic-salmon.png'); writeFileSync(p, Buffer.from('89504e470d0a1a0a', 'hex')); return () => unlinkSync(p); } },
];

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
