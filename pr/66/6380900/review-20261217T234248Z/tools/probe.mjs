export const PROBE = `
window.__probe = (() => {
  const parse = (c) => {
    if (!c || c === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
    const m = c.match(/rgba?\\(([^)]+)\\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 };
  };
  const over = (top, under) => ({
    r: top.r * top.a + under.r * (1 - top.a),
    g: top.g * top.a + under.g * (1 - top.a),
    b: top.b * top.a + under.b * (1 - top.a),
    a: 1,
  });
  const bgOf = (el) => {
    const chain = [];
    for (let e = el; e; e = e.parentElement) chain.unshift(e);
    let c = { r: 255, g: 255, b: 255, a: 1 };
    for (const e of chain) {
      const b = parse(getComputedStyle(e).backgroundColor);
      if (b && b.a > 0) c = over(b, c);
    }
    return c;
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => {
      v /= 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratioOf = (fg, bg) => {
    const f = fg.a < 1 ? over(fg, bg) : fg;
    const a = lum(f), b = lum(bg);
    return Math.floor(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100;
  };
  const hex = ({ r, g, b }) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const contrast = (el, label) => {
    if (!el) return { label, missing: true };
    const cs = getComputedStyle(el);
    const bg = bgOf(el);
    const fg = parse(cs.color);
    return { label, text: el.textContent.trim().slice(0, 40), fg: hex(fg), bg: hex(bg), ratio: ratioOf(fg, bg), opacity: cs.opacity };
  };
  const shadow = (el, label) => (el ? { label, boxShadow: getComputedStyle(el).boxShadow, bg: getComputedStyle(el).backgroundColor, radius: getComputedStyle(el).borderRadius } : { label, missing: true });
  const solid = () => [...document.querySelectorAll('main a, main button')].filter((e) => e.classList.contains('bg-brand') && e.offsetParent !== null).map((e) => e.textContent.trim());
  const small = () =>
    [...document.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])')]
      .filter((e) => e.offsetParent !== null || e.getClientRects().length)
      .map((e) => {
        const r = e.getBoundingClientRect();
        const target = e.type === 'radio' ? e.closest('label') ?? e : e;
        const tr = target.getBoundingClientRect();
        const p = e.closest('p, li, dd, span');
        const inSentence = e.tagName === 'A' && !!e.parentElement && e.parentElement.textContent.trim().length > e.textContent.trim().length + 3 && getComputedStyle(e).display === 'inline';
        return { tag: e.tagName.toLowerCase(), type: e.type || null, name: (e.getAttribute('aria-label') || e.textContent || e.name || '').trim().slice(0, 40), w: Math.round(tr.width * 10) / 10, h: Math.round(tr.height * 10) / 10, inSentence, inHeader: !!e.closest('header'), display: getComputedStyle(e).display };
      })
      .filter((x) => x.w < 44 || x.h < 44);
  return { parse, bgOf, ratioOf, contrast, shadow, solid, small, hex };
})();
`;
