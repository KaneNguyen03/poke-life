import type { IngredientSnapshot, Selection } from '@poke-life/domain';

type Portionable = Pick<IngredientSnapshot, 'id' | 'maxPortions'>;

export type DraftAction =
  | { type: 'add'; ingredient: Portionable }
  | { type: 'increment'; ingredient: Portionable }
  | { type: 'decrement'; ingredientId: string }
  | { type: 'remove'; ingredientId: string }
  | { type: 'load'; selection: readonly Selection[] };

export type Draft = readonly Selection[];

function setPortions(draft: Draft, ingredientId: string, portions: number): Draft {
  return draft.map((item) =>
    item.ingredientId === ingredientId ? { ingredientId, portions } : item,
  );
}

export function draftReducer(draft: Draft, action: DraftAction): Draft {
  switch (action.type) {
    case 'add':
    case 'increment': {
      const { id, maxPortions } = action.ingredient;
      const current = draft.find((item) => item.ingredientId === id);
      if (!current) return [...draft, { ingredientId: id, portions: 1 }];
      return current.portions < maxPortions ? setPortions(draft, id, current.portions + 1) : draft;
    }
    case 'decrement': {
      const current = draft.find((item) => item.ingredientId === action.ingredientId);
      return current && current.portions > 1
        ? setPortions(draft, action.ingredientId, current.portions - 1)
        : draft;
    }
    case 'remove':
      return draft.filter((item) => item.ingredientId !== action.ingredientId);
    case 'load':
      return action.selection.map(({ ingredientId, portions }) => ({ ingredientId, portions }));
  }
}
