import { createRequire } from 'node:module';

const [clone, ref] = process.argv.slice(2);
const { chromium } = createRequire(`${clone}/package.json`)('@playwright/test');

const probe = () => {
  const cs = (el, props) => {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return { w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, ...Object.fromEntries(props.map((p) => [p, s.getPropertyValue(p)])) };
  };
  const pick = (sel, props, all = false) => {
    const els = [...document.querySelectorAll(sel)];
    return (all ? els : els.slice(0, 1)).map((e) => ({ sel, text: e.textContent.trim().replace(/\s+/g, ' ').slice(0, 24), ...cs(e, props) }));
  };
  const P = ['border-radius', 'background-color', 'color', 'border-top-width', 'border-top-style', 'border-top-color', 'font-family', 'font-weight', 'font-size', 'box-shadow', 'opacity', 'transition-duration'];
  const out = [];
  for (const sel of ['.btn-primary', '.btn-quiet', '.btn-brand-quiet', '.btn-danger', '.btn-text', '.bowl-card', '.side-card', '.plate', '.plate img', '.step-btn', '.step-count, .step-btn + *', '.max-pill', '.tl-marker', '.tl-item.is-new', '.tl-item', '.site-header', '.nav-link', '.cart', '.cart-count', '.lang button', '.slot-badge', '.ing-card', '.ing-card.is-selected', '.kcal', '.tag', '.status', '.summary', '.panel', '.demo-card', '.chip-bowl', '.chip-bowl img'])
    out.push(...pick(sel, P));
  const small = [...document.querySelectorAll('a, button, input, select, textarea, [role="button"]')]
    .filter((e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && s.visibility !== 'hidden' && (r.width < 44 || r.height < 44) && !e.closest('p'); })
    .map((e) => { const r = e.getBoundingClientRect(); return `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]} "${e.textContent.trim().slice(0, 18)}" ${Math.round(r.width)}x${Math.round(r.height)}`; });
  return { out, small };
};

const browser = await chromium.launch();
for (const page of ['menu.html', 'builder.html', 'order.html'])
  for (const width of [390, 1440]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    const p = await ctx.newPage();
    await p.goto(`file://${ref}/${page}`);
    await p.waitForTimeout(300);
    const { out, small } = await p.evaluate(probe);
    console.log(`\n===== ${page} @${width}`);
    for (const o of out) console.log(JSON.stringify(o).replace(/"font-family":"[^"]*"/, (m) => m.slice(0, 40) + '"'));
    console.log(`controls under 44x44 (not in running text): ${small.length}`);
    for (const s of small) console.log(`  ${s}`);
    await ctx.close();
  }
const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, reducedMotion: 'reduce' });
const p = await ctx.newPage();
await p.goto(`file://${ref}/builder.html`);
console.log('\nreduced motion, builder: ', JSON.stringify(await p.evaluate(() => ['.btn-primary', '.step-btn', '.ing-card', '.plate img'].map((s) => { const e = document.querySelector(s); const c = e && getComputedStyle(e); return c && `${s} transition-duration=${c.transitionDuration} transform=${c.transform}`; }))));
await ctx.close();
await browser.close();
