import { appendFileSync } from 'node:fs';
import type { BowlSuggestion } from '@poke-life/contracts';
import { renderToStaticMarkup } from 'react-dom/server';
import { it } from 'vitest';
import { I18nProvider } from '../../shared/i18n/i18n.js';
import type { Locale } from '../../shared/i18n/messages.js';
import { EDAMAME, INGREDIENTS, RICE, SALMON, SHOYU } from '../bowl-builder/test-catalog.js';
import { SuggestPanelView, type Answer, type PanelView } from './SuggestPanel.js';

const card = (name: string, items: BowlSuggestion['items']): BowlSuggestion => ({
  name,
  reason: 'r',
  items,
  kcal: 500,
  priceVnd: 100_000,
});
const CARDS = [
  card('A', [
    { ingredientId: SHOYU.id, portions: 1 },
    { ingredientId: RICE.id, portions: 2 },
  ]),
  card('B', [
    { ingredientId: SALMON.id, portions: 3 },
    { ingredientId: EDAMAME.id, portions: 1 },
  ]),
];
const answered = (locale: Locale): Answer => ({
  kind: 'answered',
  asked: { targetKcal: 700, diet: [], locale },
  source: 'fallback',
  suggestions: CARDS,
});
const noop = () => undefined;
const panel = (state: Partial<PanelView>, page: Locale) =>
  renderToStaticMarkup(
    <I18nProvider initialLocale={page}>
      <SuggestPanelView
        open
        targetKcal={700}
        diet={[]}
        answer={{ kind: 'none' }}
        building={false}
        ingredients={INGREDIENTS}
        onToggle={noop}
        onTarget={noop}
        onDiet={noop}
        onAsk={noop}
        onUse={noop}
        {...state}
      />
    </I18nProvider>,
  );
const rows = (html: string) =>
  html
    .split('data-testid="suggestion"')
    .slice(1)
    .map((one) =>
      [...one.matchAll(/<li data-slug="[^"]+"[^>]*>.*?<\/svg><\/span>(.*?)<\/li>/gs)]
        .map(([, text]) => text?.replaceAll('<!-- -->', ''))
        .join(', '),
    );

it('probe', () => {
  const closed = (answer: Answer) => {
    const html = panel({ open: false, answer }, 'en');
    return {
      body: /<div id="[^"]+" class="([^"]*)"/.exec(html)?.[1],
      status: /<p role="status" data-answer="\w+" class="([^"]*)">([^<]*)</.exec(html)?.slice(1),
      formHidden: /<form hidden=""/.test(html),
      cards: html.split('data-testid="suggestion"').length - 1,
    };
  };
  const result = {
    enAskedEn: rows(panel({ answer: answered('en') }, 'en')),
    viAskedVi: rows(panel({ answer: answered('vi') }, 'vi')),
    enAskedVi: rows(panel({ answer: answered('vi') }, 'en')),
    viAskedEn: rows(panel({ answer: answered('en') }, 'vi')),
    closedFresh: closed({ kind: 'none' }),
    closedAnswered: closed(answered('en')),
  };
  appendFileSync(process.env.PROBE_OUT ?? '/dev/null', `${JSON.stringify(result)}\n`);
});
