import { quoteBowl } from '@poke-life/domain';
import { describe, expect, it } from 'vitest';
import { formatKcal, formatVnd } from '../../shared/i18n/format.js';
import { draftReducer, type Draft, type DraftAction } from './draft.js';
import { EDAMAME, INGREDIENTS, RICE, SALMON, SHOYU } from './test-catalog.js';

const add = (ingredient: typeof RICE): DraftAction => ({ type: 'add', ingredient });
const more = (ingredient: typeof RICE): DraftAction => ({ type: 'increment', ingredient });
const less = (ingredient: typeof RICE): DraftAction => ({
  type: 'decrement',
  ingredientId: ingredient.id,
});
const build = (...actions: DraftAction[]) => actions.reduce<Draft>(draftReducer, []);

describe('the draft bowl reducer', () => {
  it('adding salmon twice gives one entry with 2 portions', () => {
    expect(build(add(SALMON), add(SALMON))).toEqual([{ ingredientId: SALMON.id, portions: 2 }]);
  });

  it('+ on rice stops at 2 and − brings it back to 1', () => {
    const atMost = build(add(RICE), more(RICE), more(RICE), more(RICE));
    const back = draftReducer(atMost, less(RICE));

    expect(atMost).toEqual([{ ingredientId: RICE.id, portions: 2 }]);
    expect(back).toEqual([{ ingredientId: RICE.id, portions: 1 }]);
    expect(draftReducer(back, less(RICE))).toEqual([{ ingredientId: RICE.id, portions: 1 }]);
  });

  it('rice 1 + salmon 2 + edamame 1 + shoyu 1 then quotes 705 kcal and 145,000 ₫', () => {
    const bowl = build(add(RICE), add(SALMON), add(SALMON), add(EDAMAME), add(SHOYU));
    const quote = quoteBowl(INGREDIENTS, bowl);

    expect(quote.ok && [formatKcal(quote.kcal, 'en'), formatVnd(quote.priceVnd, 'en')]).toEqual([
      '705 kcal',
      '145,000 ₫',
    ]);
  });

  it('removes an ingredient, and load replaces the whole draft', () => {
    const bowl = build(add(RICE), add(SALMON), { type: 'remove', ingredientId: RICE.id });
    const loaded = draftReducer(bowl, {
      type: 'load',
      selection: [{ ingredientId: SHOYU.id, portions: 2 }],
    });

    expect(bowl).toEqual([{ ingredientId: SALMON.id, portions: 1 }]);
    expect(loaded).toEqual([{ ingredientId: SHOYU.id, portions: 2 }]);
  });
});
