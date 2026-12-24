import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LetterMark } from './Icon.js';

const source = (name: string) =>
  readFileSync(new URL(`../../../../../docs/design/logo/${name}`, import.meta.url), 'utf8');

const LIGHT_TOKENS: Record<string, string> = {
  '#c4471f': 'brand',
  '#f07f4f': 'food-salmon',
  '#ffe1cf': 'food-salmon-fat',
  '#93c55e': 'food-greens-light',
  '#5a3a28': 'food-outline',
};
const DARK_TOKENS: Record<string, string> = {
  '#f2805c': 'brand',
  '#f07f4f': 'food-salmon',
  '#ffe1cf': 'food-salmon-fat',
  '#93c55e': 'food-greens-light',
  '#5a3a28': 'food-outline',
};

const SHAPES = new Set(['path', 'rect', 'circle', 'ellipse']);
const GEOMETRY = ['d', 'x', 'y', 'width', 'height', 'rx', 'cx', 'cy', 'r', 'fill-rule'];
const PAINT = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin'];

type Attributes = Record<string, string>;
type Paint = (attributes: Attributes) => Attributes;

const pick = (attributes: Attributes, names: string[]) =>
  Object.fromEntries(
    names.filter((name) => name in attributes).map((name) => [name, attributes[name] ?? '']),
  );

function shapesOf(markup: string, paintOf: Paint) {
  const shapes: Attributes[] = [];
  const stack = [
    { paint: { fill: 'black', stroke: 'none' } as Attributes, transform: [] as string[] },
  ];
  for (const [, closing = '', tag = '', rest = ''] of markup.matchAll(/<(\/?)([a-z]+)([^>]*)>/g)) {
    if (closing) {
      stack.pop();
      continue;
    }
    const attributes = Object.fromEntries(
      [...rest.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, name = '', value = '']) => [name, value]),
    );
    const parent = stack.at(-1) ?? { paint: {}, transform: [] };
    const paint = { ...parent.paint, ...paintOf(attributes) };
    const transform = attributes.transform
      ? [...parent.transform, attributes.transform]
      : parent.transform;
    if (SHAPES.has(tag))
      shapes.push({ tag, transform: transform.join(' '), ...pick(attributes, GEOMETRY), ...paint });
    if (!rest.trimEnd().endsWith('/')) stack.push({ paint, transform });
  }
  return shapes;
}

const byColour =
  (tokens: Record<string, string>): Paint =>
  (attributes) =>
    Object.fromEntries(
      Object.entries(pick(attributes, PAINT)).map(([name, value]) => [
        name,
        name === 'fill' || name === 'stroke'
          ? value === 'none'
            ? 'none'
            : (tokens[value.toLowerCase()] ?? `no token for ${value}`)
          : value,
      ]),
    );

const byClass =
  (scheme: 'light' | 'dark'): Paint =>
  (attributes) => {
    const paint = pick(attributes, PAINT);
    const classes = (attributes.class ?? '').split(/\s+/).filter(Boolean);
    const apply = (names: string[]) => {
      for (const name of names) {
        const match = /^(fill|stroke)-(.+)$/.exec(name);
        if (match?.[1] && match[2]) paint[match[1]] = match[2];
      }
    };
    apply(classes.filter((name) => !name.includes(':')));
    if (scheme === 'dark')
      apply(classes.filter((name) => name.startsWith('dark:')).map((name) => name.slice(5)));
    return paint;
  };

const html = renderToStaticMarkup(<LetterMark />);

describe('LetterMark, the Poke Life mark (design §7.4.11)', () => {
  it('opens its <svg> as BowlMark does: viewBox="0 0 40 40" aria-hidden="true"', () => {
    expect(html).toMatch(/^<svg viewBox="0 0 40 40" aria-hidden="true"/);
  });

  it('draws the shapes of docs/design/logo/mark.svg, one by one, each colour by its token class', () => {
    expect(shapesOf(html, byClass('light'))).toEqual(
      shapesOf(source('mark.svg'), byColour(LIGHT_TOKENS)),
    );
  });

  it('drops the food’s outline under dark:, and draws the shapes of docs/design/logo/mark-dark.svg in dark mode (decision 25)', () => {
    expect(shapesOf(html, byClass('dark'))).toEqual(
      shapesOf(source('mark-dark.svg'), byColour(DARK_TOKENS)),
    );
  });
});
