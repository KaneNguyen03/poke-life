import type { IngredientView } from '@poke-life/contracts';
import type { Violation } from '@poke-life/domain';
import { useI18n } from '../../shared/i18n/i18n.js';
import type { Locale, MessageKey } from '../../shared/i18n/messages.js';

interface Message {
  key: MessageKey;
  values: Readonly<Record<string, string>>;
}

export function localName(item: { nameEn: string; nameVi: string }, locale: Locale): string {
  return locale === 'vi' ? item.nameVi : item.nameEn;
}

export function violationMessage(
  violation: Violation,
  nameOf: (ingredientId: string) => string,
): Message {
  switch (violation.code) {
    case 'TOO_FEW':
      return { key: `bowl.tooFew.${violation.category}`, values: { min: String(violation.min) } };
    case 'TOO_MANY':
      return {
        key: `bowl.tooMany.${violation.category}`,
        values: { max: String(violation.max), count: String(violation.count) },
      };
    case 'UNKNOWN_INGREDIENT':
      return { key: 'bowl.violation.UNKNOWN_INGREDIENT', values: {} };
    case 'UNAVAILABLE_INGREDIENT':
    case 'DUPLICATE_INGREDIENT':
      return {
        key: `bowl.violation.${violation.code}`,
        values: { name: nameOf(violation.ingredientId) },
      };
    case 'INVALID_PORTIONS':
      return {
        key: 'bowl.violation.INVALID_PORTIONS',
        values: { name: nameOf(violation.ingredientId), max: String(violation.maxPortions) },
      };
  }
}

export function useViolationText(ingredients: readonly IngredientView[]) {
  const { t, locale } = useI18n();
  const byId = new Map(ingredients.map((ingredient) => [ingredient.id, ingredient]));
  const nameOf = (id: string) => {
    const ingredient = byId.get(id);
    return ingredient ? localName(ingredient, locale) : t('bowl.unknownIngredient');
  };
  const say = (violation: Violation) => {
    const { key, values } = violationMessage(violation, nameOf);
    return t(key, values);
  };
  return { byId, nameOf, say };
}
