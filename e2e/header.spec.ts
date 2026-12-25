import { createHash } from 'node:crypto';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const LANGUAGES = ['en', 'vi'];

const LONGEST_NAME = 'Nguyễn Thị Minh Khai'.repeat(5);

const CELLS = [
  { width: 320, textSize: '100%' },
  { width: 360, textSize: '100%' },
  { width: 390, textSize: '200%' },
];

const NO_PROBLEMS = Object.fromEntries(
  LANGUAGES.flatMap((language) =>
    CELLS.map(({ width, textSize }) => [`${language} ${String(width)} px ${textSize}`, []]),
  ),
);

function headerProblems(page: Page) {
  return page
    .getByRole('banner')
    .locator('a, button, span')
    .evaluateAll((elements: HTMLElement[]) => {
      const textBox = (element: Element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return range.getBoundingClientRect();
      };
      const truncatedBy = (element: Element) => {
        for (
          let parent = element.parentElement;
          parent && parent.tagName !== 'HEADER';
          parent = parent.parentElement
        )
          if (getComputedStyle(parent).textOverflow === 'ellipsis')
            return parent.getBoundingClientRect();
        return null;
      };
      const drawnBox = (element: Element) => {
        const box = element.getBoundingClientRect();
        const clip = truncatedBy(element);
        if (!clip) return box;
        const [left, top] = [Math.max(box.left, clip.left), Math.max(box.top, clip.top)];
        const [right, bottom] = [
          Math.min(box.right, clip.right),
          Math.min(box.bottom, clip.bottom),
        ];
        return { left, top, right, bottom, width: right - left, height: bottom - top };
      };
      const { clientWidth, clientHeight } = document.documentElement;
      const describe = (element: Element) =>
        element.textContent.trim() || element.tagName.toLowerCase();
      const notDrawnWhole = (element: HTMLElement) => {
        const box = element.getBoundingClientRect();
        if (box.width <= 1 || box.height <= 1) return null;
        if (!element.checkVisibility({ visibilityProperty: true })) return null;
        const { style } = element;
        const inline = [
          style.getPropertyValue('pointer-events'),
          style.getPropertyPriority('pointer-events'),
        ] as const;
        style.setProperty('pointer-events', 'auto', 'important');
        const missed = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]
          .flatMap((across) =>
            [0.3, 0.5, 0.7].map((down) => ({
              x: box.left + box.width * across,
              y: box.top + box.height * down,
            })),
          )
          .concat([
            { x: box.left + 1, y: box.top + box.height / 2 },
            { x: box.right - 1, y: box.top + box.height / 2 },
            { x: box.left + box.width / 2, y: box.top + 1 },
            { x: box.left + box.width / 2, y: box.bottom - 1 },
          ])
          .filter(({ x, y }) => x >= 0 && x < clientWidth && y >= 0 && y < clientHeight)
          .map(({ x, y }) => document.elementFromPoint(x, y))
          .filter((onTop) => !onTop || !element.contains(onTop));
        style.setProperty('pointer-events', ...inline);
        if (missed.some((onTop) => !onTop || onTop.contains(element))) return 'cut off';
        const cover = missed[0];
        return cover ? `covered by ${describe(cover)}` : null;
      };
      const measured = elements.map((element) => ({
        element,
        name: element.textContent.trim(),
        box: drawnBox(element),
      }));
      const notWhole = measured.flatMap(({ element, name }) => {
        const problem = element.matches('a, button') ? notDrawnWhole(element) : null;
        return problem ? [`${name} ${problem}`] : [];
      });
      const shown = measured.filter(({ box }) => box.width > 1 && box.height > 1);
      const pastTheEdge = shown
        .filter(({ box }) => box.left < -1 || box.right > window.innerWidth + 1)
        .map(({ name }) => `${name} past the edge`);
      type Shown = (typeof shown)[number];
      const measuredAgainst = (x: Shown, y: Shown) =>
        x.element.matches('a[href="/"]') && getComputedStyle(y.element).pointerEvents === 'none'
          ? textBox(x.element)
          : x.box;
      const overlaps = shown.flatMap((a, index) =>
        shown
          .slice(index + 1)
          .filter((b) => {
            if (a.element.contains(b.element) || b.element.contains(a.element)) return false;
            const x = measuredAgainst(a, b);
            const y = measuredAgainst(b, a);
            return (
              Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 &&
              Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1
            );
          })
          .map((b) => `${a.name} / ${b.name}`),
      );
      return [...overlaps, ...pastTheEdge, ...notWhole];
    });
}

async function problemsByCell(page: Page) {
  const banner = page.getByRole('banner');
  const found: Record<string, string[]> = {};
  for (const language of LANGUAGES) {
    await banner.getByRole('button', { name: language, exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', language);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    for (const { width, textSize } of CELLS) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate((size) => {
        document.documentElement.style.fontSize = size;
      }, textSize);
      found[`${language} ${String(width)} px ${textSize}`] = await headerProblems(page);
    }
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '';
    });
  }
  await banner.getByRole('button', { name: 'en', exact: true }).click();
  return found;
}

const BUILDER_HEADING = { en: 'Build your bowl', vi: 'Tự làm bát poke của bạn' };

function recordFirstHeading() {
  const now = () => ({
    lang: document.documentElement.lang,
    heading: document.querySelector('h1')?.textContent ?? '',
  });
  const committed: { lang: string; heading: string }[] = [];
  const observer = new MutationObserver(() => {
    const seen = now();
    if (seen.heading === '') return;
    committed.push(seen);
    observer.disconnect();
  });
  observer.observe(document, { childList: true, subtree: true });
  const painted: { lang: string; heading: string }[] = [];
  const onFrame = () => {
    const seen = now();
    if (seen.heading !== '') painted.push(seen);
    if (painted.length < 3) requestAnimationFrame(onFrame);
  };
  requestAnimationFrame(onFrame);
  Object.assign(window, { committed, painted });
}

test.describe(
  'header',
  { annotation: { type: 'allure.label.feature', description: 'Web shell and i18n' } },
  () => {
    test('no header item, the slot badge and the signed-in name included, overlaps another or passes the edge, and no link or button is cut off or covered, in English and Vietnamese, at 320 and 360 px and at 390 px with 200 % text, signed out and signed in', async ({
      page,
      shop,
    }) => {
      await page.goto('/');
      await expect(page.getByRole('banner').locator('a[href="/login"]')).toBeVisible();
      const signedOut = await problemsByCell(page);
      await page.setViewportSize({ width: 1280, height: 720 });
      await shop.startDemo();
      await expect(page.getByTestId('current-user')).toBeVisible();
      const signedIn = await problemsByCell(page);
      expect({ signedOut, signedIn }).toEqual({ signedOut: NO_PROBLEMS, signedIn: NO_PROBLEMS });
    });

    test('the longest name the contract allows, 100 characters, is cut, and no header item overlaps another or passes the edge and no link or button is cut off or covered, in English and Vietnamese, at 320 and 360 px and at 390 px with 200 % text', async ({
      page,
      shop,
    }) => {
      await page.route(
        (url) => /^\/api\/v1\/(demo\/sandboxes|auth\/refresh)$/.test(url.pathname),
        async (route) => {
          const response = await route.fetch();
          const session = (await response.json()) as { user: { name: string } };
          await route.fulfill({
            response,
            json: { ...session, user: { ...session.user, name: LONGEST_NAME } },
          });
        },
      );
      await page.goto('/');
      await page.setViewportSize({ width: 1280, height: 720 });
      await shop.startDemo();
      await expect(page.getByTestId('current-user')).toContainText(LONGEST_NAME);
      expect(await problemsByCell(page)).toEqual(NO_PROBLEMS);
    });

    test('the Poke Life mark sits right before the Poke Life link, 36 px square at 1440 and 32 px at 390, its letter in that scheme’s brand and its food outlined in light only, in light and in dark; the head names each icon, and each answers 200 with image/png', async ({
      page,
    }) => {
      const seen: Record<string, unknown> = {};
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        for (const width of [1440, 390]) {
          await page.setViewportSize({ width, height: 800 });
          await page.goto('/');
          const link = page
            .getByRole('banner')
            .getByRole('link', { name: 'Poke Life', exact: true });
          await expect(link).toBeVisible();
          seen[`${colorScheme} ${String(width)}`] = await link.evaluate((element) => {
            const mark = element.previousElementSibling;
            if (mark?.tagName.toLowerCase() !== 'svg') return mark?.tagName ?? 'nothing';
            const box = mark.getBoundingClientRect();
            const letter = mark.querySelector('path');
            const salmon = mark.querySelector('rect');
            return {
              hidden: mark.getAttribute('aria-hidden'),
              size: [Math.round(box.width), Math.round(box.height)],
              letter: letter ? getComputedStyle(letter).fill : null,
              salmonOutline: salmon ? getComputedStyle(salmon).stroke : null,
            };
          });
        }
      }
      const light = {
        hidden: 'true',
        letter: 'rgb(196, 71, 31)',
        salmonOutline: 'rgb(90, 58, 40)',
      };
      const dark = { hidden: 'true', letter: 'rgb(242, 128, 92)', salmonOutline: 'none' };
      expect(seen).toEqual({
        'light 1440': { ...light, size: [36, 36] },
        'light 390': { ...light, size: [32, 32] },
        'dark 1440': { ...dark, size: [36, 36] },
        'dark 390': { ...dark, size: [32, 32] },
      });

      const icons = await page
        .locator('head link[rel="icon"], head link[rel="apple-touch-icon"]')
        .evaluateAll((links) =>
          links.map((link) => ({
            rel: link.getAttribute('rel') ?? '',
            sizes: link.getAttribute('sizes') ?? '',
            href: link.getAttribute('href') ?? '',
          })),
        );
      expect(icons.map(({ rel, sizes }) => `${rel} ${sizes}`.trim())).toEqual([
        'icon 16x16',
        'icon 32x32',
        'icon 48x48',
        'apple-touch-icon',
      ]);
      const answers = [];
      for (const { href } of icons) {
        const response = await page.request.get(href);
        answers.push([href, response.status(), response.headers()['content-type']?.split(';')[0]]);
      }
      expect(answers).toEqual(icons.map(({ href }) => [href, 200, 'image/png']));
    });

    test('the head names the share image and its description with exactly their values, and the path of og:image answers 200 image/png with the share image Kane chose, byte for byte', async ({
      page,
    }) => {
      await page.goto('/');
      const tags = await page
        .locator(
          'head meta[name="description"], head meta[property^="og:"], head meta[name="twitter:card"]',
        )
        .evaluateAll((metas) =>
          metas.map((meta) => [
            meta.getAttribute('name') ?? meta.getAttribute('property'),
            meta.getAttribute('content'),
          ]),
        );
      expect(tags).toEqual([
        ['description', 'Build your own poke bowl. Dish photos are AI-generated.'],
        ['og:type', 'website'],
        ['og:title', 'Poke Life'],
        ['og:description', 'Build your own poke bowl. Dish photos are AI-generated.'],
        ['og:url', 'https://poke.kanenguyen.com/'],
        ['og:image', 'https://poke.kanenguyen.com/share.png'],
        ['og:image:width', '1200'],
        ['og:image:height', '630'],
        ['og:image:alt', 'Salmon poke bowl, from above, with the Poke Life mark and name'],
        ['twitter:card', 'summary_large_image'],
      ]);

      const image = new URL(String(tags.find(([name]) => name === 'og:image')?.[1]));
      const response = await page.request.get(image.pathname);
      expect([
        image.pathname,
        response.status(),
        response.headers()['content-type']?.split(';')[0],
        createHash('sha256')
          .update(await response.body())
          .digest('hex'),
      ]).toEqual([
        '/share.png',
        200,
        'image/png',
        '67c71f462b8d2a02b6bdb2e286807df52411134b501c7bf00a066c2aac1038ef',
      ]);
    });

    for (const [chosen, browserLocale] of [
      ['vi', 'en-US'],
      ['en', 'vi-VN'],
    ] as const)
      test.describe(() => {
        test.use({ locale: browserLocale });
        test(`a cold load of the builder commits its heading, and paints its first three frames, in the language chosen, the heading and the page's lang: ${chosen} chosen in a ${browserLocale} browser`, async ({
          page,
        }) => {
          await page.goto('/build');
          await page.getByRole('banner').getByRole('button', { name: chosen, exact: true }).click();
          await expect(page.locator('html')).toHaveAttribute('lang', chosen);
          await page.addInitScript(recordFirstHeading);
          await page.goto('/build');
          const recorded = () =>
            page.evaluate(() => {
              const { committed, painted } = window as unknown as {
                committed: unknown[];
                painted: unknown[];
              };
              return { committed, painted };
            });
          await expect.poll(async () => (await recorded()).painted.length).toBe(3);
          const expected = { lang: chosen, heading: BUILDER_HEADING[chosen] };
          const { committed, painted } = await recorded();
          expect({ committed, painted }).toEqual({
            committed: [expected],
            painted: Array(3).fill(expected),
          });
        });
      });
  },
);
