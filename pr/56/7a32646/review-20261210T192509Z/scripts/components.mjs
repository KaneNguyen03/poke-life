import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const [clone, WEB, OUT] = process.argv.slice(2);
const require = createRequire(join(clone, 'package.json'));
const { chromium } = require('playwright');
const browser = await chromium.launch();
const page = await browser.newPage();
const out = {};
for (const scheme of ['light', 'dark']) for (const width of [390, 1440]) {
  await page.setViewportSize({ width, height: 900 });
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'no-preference' });
  await page.goto(`${WEB}/no-such-page`);
  await page.waitForLoadState('networkidle');
  out[`${scheme}-${width}`] = await page.evaluate(async () => {
    const ui = await import('/src/shared/ui/classes.ts');
    const field = await import('/src/shared/ui/Field.tsx');
    const host = document.createElement('div');
    host.style.cssText = 'position:absolute;top:0;left:0;padding:20px;background:var(--color-canvas)';
    document.body.append(host);
    const make = (tag, cls, text = 'Label', attrs = {}) => {
      const e = document.createElement(tag);
      e.className = cls;
      if (text) e.textContent = text;
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
      host.append(e);
      return e;
    };
    const read = (e, pseudo) => {
      const s = getComputedStyle(e, pseudo);
      return { bg: s.backgroundColor, color: s.color, border: `${s.borderTopWidth} ${s.borderTopStyle} ${s.borderTopColor}`, radius: s.borderTopLeftRadius, minH: s.minHeight, h: Math.round(e.getBoundingClientRect().height * 10) / 10, font: `${s.fontFamily.split(',')[0]} ${s.fontSize}/${s.lineHeight} w${s.fontWeight}`, pad: `${s.paddingTop} ${s.paddingRight} ${s.paddingBottom} ${s.paddingLeft}`, shadow: s.boxShadow === 'none' ? 'none' : 'set', num: s.fontVariantNumeric, opacity: s.opacity, cursor: s.cursor, transition: s.transitionDuration, icon: getComputedStyle(e, '::before').maskImage?.slice(0, 40) ?? getComputedStyle(e, '::before').webkitMaskImage?.slice(0, 40), iconSize: `${getComputedStyle(e, '::before').width}x${getComputedStyle(e, '::before').height}`, iconColor: getComputedStyle(e, '::before').backgroundColor };
    };
    const r = {};
    r.h1 = read(make('h1', '', 'Heading one'));
    r.h2 = read(make('h2', '', 'Heading two'));
    r.strong = read(make('strong', '', 'Strong'));
    for (const v of ['primary', 'quiet', 'brand-quiet', 'danger-quiet', 'text']) r[`button ${v}`] = read(make('button', field.buttonClass(v)));
    r['button primary disabled'] = read(make('button', field.buttonClass('primary'), 'Off', { disabled: '' }));
    r['input'] = read(make('input', field.inputClass, ''));
    r['input invalid'] = read(make('input', field.inputClass, '', { 'aria-invalid': 'true' }));
    r['input disabled'] = read(make('input', field.inputClass, '', { disabled: '' }));
    r['card'] = read(make('div', ui.cardClass()));
    r['card bowl'] = read(make('div', ui.cardClass('bowl')));
    r['card side'] = read(make('div', ui.cardClass('side')));
    r['panel'] = read(make('div', ui.panelClass));
    r['price'] = read(make('span', ui.priceClass(), '159,000 ₫'));
    r['price lg'] = read(make('span', ui.priceClass('lg'), '159,000 ₫'));
    r['kcal pill'] = read(make('span', ui.kcalPillClass, '525 kcal'));
    r['max pill'] = read(make('span', ui.maxPillClass, 'Max 3'));
    r['slot badge'] = read(make('span', ui.slotBadgeClass, 'Customer view'));
    for (const t of ['vegan', 'vegetarian', 'seafood', 'meat']) r[`diet ${t}`] = read(make('span', ui.dietTagClass(t), t));
    for (const s of ['AWAITING_PAYMENT', 'PLACED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED']) r[`status ${s}`] = read(make('span', ui.statusBadgeClass(s), s));
    const label = make('label', ui.choiceCardClass, '');
    label.innerHTML = '<input type="radio" name="x" checked> Cash';
    r['choice checked'] = read(label);
    const label2 = make('label', ui.choiceCardClass, '');
    label2.innerHTML = '<input type="radio" name="y"> Card';
    r['choice unchecked'] = read(label2);
    return r;
  });
}
writeFileSync(join(OUT, 'components.json'), JSON.stringify(out, null, 1));
for (const [k, v] of Object.entries(out)) {
  console.log(`== ${k}`);
  for (const [n, x] of Object.entries(v)) console.log(`  ${n}: bg ${x.bg} color ${x.color} border ${x.border} r ${x.radius} minH ${x.minH} h ${x.h} ${x.font} pad ${x.pad} shadow ${x.shadow} num ${x.num} op ${x.opacity} cursor ${x.cursor} tr ${x.transition} icon ${x.iconSize} ${x.iconColor}`);
}
await browser.close();
