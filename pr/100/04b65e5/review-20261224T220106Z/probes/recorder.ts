import type { BrowserContext, Page } from '@playwright/test';

export interface Frame {
  n: number;
  t: number;
  lang: string;
  h1: string;
  pressed: string;
  viCount: number;
  text: string;
  cartPos: string | null;
  cartBox: number[] | null;
  badgeBox: number[] | null;
  badgeText: string | null;
  h1Font: string | null;
  bodyFont: string | null;
  h1Box: number[] | null;
}

export interface Recording {
  url: string;
  frames: Frame[];
  events: { t: number; type: string; text: string }[];
  fcp: number | null;
}

function recorder() {
  const w = window as unknown as { __rec?: Recording };
  if (w.__rec) return;
  const VI =
    /[àáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ]/giu;
  const rec: Recording = { url: location.href, frames: [], events: [], fcp: null };
  w.__rec = rec;
  let n = 0;
  let last = '';
  const box = (el: Element | null | undefined) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10);
  };
  const sample = () => {
    n += 1;
    const root = document.getElementById('root');
    const text = root ? root.innerText : '';
    const h1el = document.querySelector('h1');
    const header = document.querySelector('header');
    const cart = header?.querySelector('a[href="/cart"]');
    const badge = header?.querySelector('.pointer-events-none');
    const state = {
      lang: document.documentElement.lang,
      h1: h1el?.textContent ?? '',
      pressed: [...document.querySelectorAll('header [aria-pressed="true"]')]
        .map((b) => b.textContent ?? '')
        .join('|'),
      viCount: (text.match(VI) ?? []).length,
      text: text.slice(0, 6000),
      cartPos: cart ? getComputedStyle(cart).position : null,
      cartBox: box(cart),
      badgeBox: box(badge),
      badgeText: badge?.textContent ?? null,
      h1Font: h1el ? getComputedStyle(h1el).fontFamily : null,
      bodyFont: getComputedStyle(document.body ?? document.documentElement).fontFamily,
      h1Box: box(h1el),
    };
    const key = JSON.stringify(state);
    if (key !== last) {
      rec.frames.push({ n, t: Math.round(performance.now()), ...state });
      last = key;
    }
    if (n < 4000) requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
  const label = (e: Event) =>
    ((e.target as Element | null)?.closest?.('button,a,input')?.textContent ?? '').slice(0, 80);
  addEventListener('click', (e) => rec.events.push({ t: Math.round(performance.now()), type: 'click', text: label(e) }), true);
  addEventListener(
    'keydown',
    (e) =>
      rec.events.push({
        t: Math.round(performance.now()),
        type: `key:${e.key}`,
        text: (document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent ?? '').slice(0, 80),
      }),
    true,
  );
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries())
      if (entry.name === 'first-contentful-paint') rec.fcp = Math.round(entry.startTime);
  }).observe({ type: 'paint', buffered: true });
}

const SCRIPT = `<script>(${recorder.toString()})()</script>`;

export async function injectRecorder(context: BrowserContext) {
  await context.route(
    (url) => !url.pathname.startsWith('/api') && !/\.[a-z0-9]+$/i.test(url.pathname),
    async (route) => {
      if (route.request().resourceType() !== 'document') return route.fallback();
      const response = await route.fetch();
      const body = (await response.text()).replace('<head>', `<head>${SCRIPT}`);
      return route.fulfill({ response, body });
    },
  );
}

export async function initRecorder(context: BrowserContext) {
  await context.addInitScript(recorder);
}

export async function collect(page: Page): Promise<Recording | null> {
  return page.evaluate(() => (window as unknown as { __rec?: Recording }).__rec ?? null);
}
