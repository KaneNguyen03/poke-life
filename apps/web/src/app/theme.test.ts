import { isUtf8 } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./theme.css', import.meta.url), 'utf8');

const COLOR_TOKENS = [
  'canvas',
  'surface',
  'surface-muted',
  'line',
  'line-strong',
  'ink',
  'muted',
  'brand',
  'brand-strong',
  'on-brand',
  'brand-soft',
  'accent',
  'on-accent',
  'accent-soft',
  'accent-strong',
  'highlight',
  'danger',
  'danger-soft',
  'focus',
];

const TEXT = 4.5;
const NON_TEXT = 3;
const PAIRS: [foreground: string, background: string, minimum: number][] = [
  ['ink', 'canvas', TEXT],
  ['ink', 'surface', TEXT],
  ['ink', 'surface-muted', TEXT],
  ['muted', 'canvas', TEXT],
  ['muted', 'surface', TEXT],
  ['muted', 'surface-muted', TEXT],
  ['brand-strong', 'canvas', TEXT],
  ['brand-strong', 'surface', TEXT],
  ['brand-strong', 'surface-muted', TEXT],
  ['brand-strong', 'highlight', TEXT],
  ['on-brand', 'brand', TEXT],
  ['on-brand', 'brand-strong', TEXT],
  ['ink', 'brand-soft', TEXT],
  ['muted', 'brand-soft', TEXT],
  ['brand-strong', 'brand-soft', TEXT],
  ['on-accent', 'accent', TEXT],
  ['ink', 'accent-soft', TEXT],
  ['accent-strong', 'accent-soft', TEXT],
  ['accent-strong', 'surface', TEXT],
  ['ink', 'highlight', TEXT],
  ['muted', 'highlight', TEXT],
  ['danger', 'canvas', TEXT],
  ['danger', 'surface', TEXT],
  ['danger', 'danger-soft', TEXT],
  ['line-strong', 'canvas', NON_TEXT],
  ['line-strong', 'surface', NON_TEXT],
  ['line-strong', 'surface-muted', NON_TEXT],
  ['line-strong', 'brand-soft', NON_TEXT],
  ['brand', 'canvas', NON_TEXT],
  ['brand', 'surface', NON_TEXT],
  ['brand', 'brand-soft', NON_TEXT],
  ['brand', 'surface-muted', NON_TEXT],
  ['brand', 'highlight', NON_TEXT],
  ['on-brand', 'danger', NON_TEXT],
  ['danger', 'highlight', NON_TEXT],
  ['focus', 'canvas', NON_TEXT],
  ['focus', 'surface', NON_TEXT],
  ['focus', 'surface-muted', NON_TEXT],
  ['focus', 'brand-soft', NON_TEXT],
  ['focus', 'highlight', NON_TEXT],
];

type Scheme = 'light' | 'dark';
const MARK_PAIRS: [foreground: [Scheme, string], background: [Scheme, string]][] = [
  [
    ['light', 'brand'],
    ['dark', 'canvas'],
  ],
  [
    ['light', 'brand'],
    ['dark', 'surface'],
  ],
  [
    ['light', 'food-outline'],
    ['light', 'canvas'],
  ],
  [
    ['light', 'food-outline'],
    ['light', 'surface'],
  ],
  [
    ['dark', 'food-salmon'],
    ['dark', 'canvas'],
  ],
  [
    ['dark', 'food-salmon'],
    ['dark', 'surface'],
  ],
  [
    ['dark', 'food-greens-light'],
    ['dark', 'canvas'],
  ],
  [
    ['dark', 'food-greens-light'],
    ['dark', 'surface'],
  ],
];

const FONT_FILES = [
  'be-vietnam-pro-latin-400.woff2',
  'be-vietnam-pro-latin-500.woff2',
  'be-vietnam-pro-latin-600.woff2',
  'be-vietnam-pro-latin-700.woff2',
  'be-vietnam-pro-vietnamese-400.woff2',
  'be-vietnam-pro-vietnamese-500.woff2',
  'be-vietnam-pro-vietnamese-600.woff2',
  'be-vietnam-pro-vietnamese-700.woff2',
  'fraunces-latin-100_900.woff2',
  'fraunces-vietnamese-100_900.woff2',
];

function blockAfter(source: string, opening: string): string {
  const start = source.indexOf(opening);
  if (start < 0) throw new Error(`theme.css has no ${opening}`);
  let depth = 0;
  for (let index = source.indexOf('{', start); index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    if (source[index] === '}' && --depth === 0)
      return source.slice(source.indexOf('{', start) + 1, index);
  }
  throw new Error(`${opening} is not closed`);
}

function colors(block: string): Map<string, string> {
  return new Map(
    [...block.matchAll(/--color-([a-z-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map(([, name, hex]) => [
      name ?? '',
      hex ?? '',
    ]),
  );
}

const themeBlock = blockAfter(css, '@theme');
const darkMediaBlock = blockAfter(css, '@media (prefers-color-scheme: dark)');
const darkBlock = blockAfter(darkMediaBlock, ':root');

const schemes = { light: colors(themeBlock), dark: colors(darkBlock) };

const reference = readFileSync(
  new URL('../../../../docs/design/market-table/tokens.css', import.meta.url),
  'utf8',
);

const WEB_ROOT = fileURLToPath(new URL('../../', import.meta.url));

const ONE_ROW_HEADER_FROM = { '--breakpoint-xl': '75rem' };

function tokens(block: string): Record<string, string> {
  return Object.fromEntries(
    [...block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(
      ([, name = '', value = '']): [string, string] => [name, value.replace(/\s+/g, ' ').trim()],
    ),
  );
}

function fontFaces(source: string): string[] {
  return [...source.matchAll(/@font-face\s*{([^}]*)}/g)].map(([, body = '']) =>
    body.replace(/\s+/g, ' ').trim(),
  );
}

function withoutBlocks(source: string, opening: string): string {
  let rest = source;
  for (let start = rest.indexOf(opening); start >= 0; start = rest.indexOf(opening)) {
    const open = rest.indexOf('{', start);
    rest =
      rest.slice(0, start) + rest.slice(open + blockAfter(rest.slice(start), opening).length + 2);
  }
  return rest;
}

function topLevelRules(source: string): Map<string, string> {
  const rules = new Map<string, string>();
  let depth = 0;
  let start = 0;
  let open = 0;
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (character === ';' && depth === 0) start = index + 1;
    if (character === '{' && depth++ === 0) open = index;
    if (character === '}' && --depth === 0) {
      rules.set(
        source.slice(start, open).trim(),
        source
          .slice(open + 1, index)
          .replace(/\s+/g, ' ')
          .trim(),
      );
      start = index + 1;
    }
  }
  return rules;
}

function luminance(hex: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((at) => {
    const channel = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(foreground: string, background: string): number {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

describe('theme.css', () => {
  it('measures contrast with the WCAG 2.2 formula', () => {
    expect(
      [contrast('#ffffff', '#000000'), contrast('#8c7b6f', '#fbf5ec')].map(Math.floor),
    ).toEqual([21, 3]);
  });

  it.each(COLOR_TOKENS)('gives --color-%s a light and a dark value', (token) => {
    expect([schemes.light.has(token), schemes.dark.has(token)]).toEqual([true, true]);
  });

  it('declares colour tokens nowhere but @theme and the dark block', () => {
    const rest = css.replace(themeBlock, '').replace(darkMediaBlock, '');
    expect(rest.match(/--color-[\w-]+\s*:/g) ?? []).toEqual([]);
  });

  it('sets every token of @theme and of the dark block, the food colours of §7.4.8 included, to its value in the reference tokens.css, and the one-row header width of §7.4.5', () => {
    expect({ light: tokens(themeBlock), dark: tokens(darkBlock) }).toEqual({
      light: { ...tokens(blockAfter(reference, ':root')), ...ONE_ROW_HEADER_FROM },
      dark: tokens(
        blockAfter(blockAfter(reference, '@media (prefers-color-scheme: dark)'), ':root'),
      ),
    });
  });

  it('declares each @font-face as the reference tokens.css does, its fonts/ served from /fonts/', () => {
    expect(fontFaces(css)).toEqual(fontFaces(reference.replaceAll("url('fonts/", "url('/fonts/")));
  });

  it('gives each @font-face the family and weight its file is named for', () => {
    const faces = [...css.matchAll(/@font-face\s*{([^}]*)}/g)].map(([, body = '']) => {
      const family = /font-family:\s*'([^']+)'/.exec(body)?.[1];
      const weight = /font-weight:\s*([\d ]+);/.exec(body)?.[1];
      return `${/\/fonts\/([^']+)'/.exec(body)?.[1] ?? ''}: ${family ?? ''} ${weight ?? ''}`;
    });
    const named = FONT_FILES.map((file) => {
      const [, family = '', weight = ''] =
        /^(fraunces|be-vietnam-pro)-(?:latin|vietnamese)-([\d_]+)\.woff2$/.exec(file) ?? [];
      return `${file}: ${family === 'fraunces' ? 'Fraunces' : 'Be Vietnam Pro'} ${weight.replace('_', ' ')}`;
    });
    expect(faces.sort()).toEqual(named);
  });

  it('draws the focus ring outside any layer: 3 px solid focus colour, offset 3 px', () => {
    expect(topLevelRules(css).get(':focus-visible')).toBe(
      'outline: 3px solid var(--color-focus); outline-offset: 3px;',
    );
  });

  it('sets transition and transform only under prefers-reduced-motion: no-preference', () => {
    const unguarded = withoutBlocks(css, '@media (prefers-reduced-motion: no-preference)');
    expect(unguarded.match(/(?:^|[\s;{])(?:transition|transform)\s*:/g) ?? []).toEqual([]);
  });

  it('gives every colour token outside the food drawings a dark value', () => {
    const undarkened = [...schemes.light.keys()].filter(
      (token) => !token.startsWith('food-') && !schemes.dark.has(token),
    );
    expect(undarkened).toEqual([]);
  });

  it.each(
    PAIRS.flatMap(([foreground, background, minimum]) =>
      (['light', 'dark'] as const).map((scheme) => ({ foreground, background, minimum, scheme })),
    ),
  )(
    '$foreground on $background in $scheme meets $minimum:1',
    ({ foreground, background, minimum, scheme }) => {
      const palette = schemes[scheme];
      const ratio = contrast(palette.get(foreground) ?? '', palette.get(background) ?? '');
      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );

  it.each(
    MARK_PAIRS.map(([[fromScheme, foreground], [onScheme, background]]) => ({
      fromScheme,
      foreground,
      onScheme,
      background,
    })),
  )(
    'the mark (§7.4.3, §7.4.11): $fromScheme $foreground on $onScheme $background meets 3:1, a food colour keeping its light value in dark mode',
    ({ fromScheme, foreground, onScheme, background }) => {
      const valueOf = (scheme: Scheme, token: string) =>
        schemes[scheme].get(token) ??
        (token.startsWith('food-') ? schemes.light.get(token) : undefined);
      const ratio = contrast(
        valueOf(fromScheme, foreground) ?? '',
        valueOf(onScheme, background) ?? '',
      );
      expect(ratio).toBeGreaterThanOrEqual(NON_TEXT);
    },
  );

  it('reads every shadow token that has a dark value through var() where it is used, in every file under apps/web that Tailwind scans, since the bare utility inlines its light value', () => {
    const darkShadows = Object.keys(tokens(darkBlock))
      .filter((name) => name.startsWith('--shadow-'))
      .map((name) => name.slice('--'.length));
    const bare = new RegExp(`(?<![\\w-])(?:${darkShadows.join('|')})(?![\\w-])`, 'g');
    const found = execFileSync(
      'git',
      ['ls-files', '--cached', '--others', '--exclude-standard', '-z'],
      { cwd: WEB_ROOT, encoding: 'utf8' },
    )
      .split('\0')
      .filter((file) => file !== '' && existsSync(join(WEB_ROOT, file)))
      .map((file) => ({ file, bytes: readFileSync(join(WEB_ROOT, file)) }))
      .filter(({ bytes }) => isUtf8(bytes))
      .flatMap(({ file, bytes }) =>
        [...bytes.toString('utf8').matchAll(bare)].map(([utility]) => `${file}: ${utility}`),
      );
    expect(darkShadows).toEqual(
      expect.arrayContaining(['sm', 'md', 'lg'].map((depth) => `shadow-${depth}`)),
    );
    expect(found).toEqual([]);
  });

  it('loads nothing by url( but the app’s own /fonts/ and inline SVG icons', () => {
    const targets = [...css.matchAll(/url\(\s*['"]?([^'")]*)/gi)].map(([, target]) => target ?? '');
    expect(
      targets.filter(
        (target) => !target.startsWith('/fonts/') && !target.startsWith('data:image/svg+xml,'),
      ),
    ).toEqual([]);
    expect(
      targets
        .filter((target) => target.startsWith('/fonts/'))
        .map((target) => target.slice('/fonts/'.length))
        .sort(),
    ).toEqual(FONT_FILES);
  });
});
