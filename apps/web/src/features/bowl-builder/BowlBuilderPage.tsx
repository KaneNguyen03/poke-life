import {
  ingredientSchema,
  MAX_ORDER_LINES,
  type IngredientView,
  type ProductView,
} from '@poke-life/contracts';
import {
  INGREDIENT_CATEGORIES,
  quoteBowl,
  type BowlQuote,
  type IngredientCategory,
  type Violation,
} from '@poke-life/domain';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { useReducer } from 'react';
import { useNavigate } from 'react-router';
import { clientFor } from '../../shared/api/browser.js';
import type { ApiClient } from '../../shared/api/client.js';
import { formatKcal, formatVnd } from '../../shared/i18n/format.js';
import { useI18n } from '../../shared/i18n/i18n.js';
import { buttonClass } from '../../shared/ui/Field.js';
import { IngredientDrawing } from '../../shared/ui/IngredientDrawing.js';
import { bowlLine, hasRoomFor, useCart } from '../cart/cart-store.js';
import { menuQuery } from '../menu/MenuPage.js';
import { RemoveButton, Stepper } from './controls.js';
import { draftReducer, type Draft, type DraftAction } from './draft.js';
import { localName, useViolationText } from './violations.js';

export const ingredientsQuery = (client: Pick<ApiClient, 'publicGet'>) =>
  queryOptions({
    queryKey: ['ingredients'],
    queryFn: () => client.publicGet('/ingredients', ingredientSchema.array()),
  });

type Dispatch = (action: DraftAction) => void;
type Say = (violation: Violation) => string;

function categoryOf(violation: Violation): IngredientCategory | null {
  return violation.code === 'TOO_FEW' || violation.code === 'TOO_MANY' ? violation.category : null;
}

function ingredientOf(violation: Violation): string | null {
  return 'ingredientId' in violation ? violation.ingredientId : null;
}

function Notes({ notes, say }: { notes: readonly Violation[]; say: Say }) {
  return notes.map((violation, index) => (
    <p key={index} data-violation={violation.code} className="text-sm font-medium text-danger">
      {say(violation)}
    </p>
  ));
}

function IngredientRow({
  ingredient,
  portions,
  notes,
  say,
  dispatch,
}: {
  ingredient: IngredientView;
  portions: number | undefined;
  notes: readonly Violation[];
  say: Say;
  dispatch: Dispatch;
}) {
  const { t, locale } = useI18n();
  const name = localName(ingredient, locale);
  return (
    <li
      data-slug={ingredient.slug}
      data-available={ingredient.isAvailable}
      className="flex flex-col gap-1 rounded-xl border border-line bg-surface p-3 data-[available=false]:opacity-60"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-3">
          <IngredientDrawing slug={ingredient.slug} tinted />
          <span>
            <span data-field="name" className="font-semibold">
              {name}
            </span>
            <span className="block text-sm text-muted">
              {formatKcal(ingredient.kcalPerPortion, locale)} ·{' '}
              {formatVnd(ingredient.priceVnd, locale)}
            </span>
            {ingredient.isAvailable ? null : (
              <span data-field="unavailable" className="block text-sm font-semibold text-muted">
                {t('menu.unavailable')}
              </span>
            )}
          </span>
        </span>
        {portions === undefined ? (
          <button
            type="button"
            data-action="add"
            aria-label={t('bowl.addNamed', { name })}
            disabled={!ingredient.isAvailable}
            className={buttonClass('quiet')}
            onClick={() => {
              dispatch({ type: 'add', ingredient });
            }}
          >
            {t('bowl.add')}
          </button>
        ) : (
          <span className="flex items-center gap-2">
            <Stepper
              count={portions}
              max={ingredient.isAvailable ? ingredient.maxPortions : portions}
              field="portions"
              lessLabel={t('bowl.less', { name })}
              moreLabel={t('bowl.more', { name })}
              onLess={() => {
                dispatch({ type: 'decrement', ingredientId: ingredient.id });
              }}
              onMore={() => {
                dispatch({ type: 'increment', ingredient });
              }}
            />
            <RemoveButton
              label={t('bowl.remove')}
              accessibleName={t('bowl.removeNamed', { name })}
              onRemove={() => {
                dispatch({ type: 'remove', ingredientId: ingredient.id });
              }}
            />
          </span>
        )}
      </div>
      <Notes notes={notes} say={say} />
    </li>
  );
}

function BowlSummary({
  quote,
  say,
  selection,
  onAdded,
}: {
  quote: BowlQuote;
  say: Say;
  selection: Draft;
  onAdded: () => void;
}) {
  const { t, locale } = useI18n();
  const room = useCart((state) => hasRoomFor(state.lines, bowlLine(selection)));
  const addBowl = useCart((state) => state.addBowl);
  return (
    <aside
      data-testid="bowl-summary"
      data-ok={quote.ok}
      aria-live="polite"
      className="sticky bottom-0 flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 shadow-lg lg:top-4 lg:bottom-auto lg:shadow-none"
    >
      <h2 className="text-lg font-semibold">{t('bowl.summary')}</h2>
      {quote.ok ? (
        <p className="flex items-baseline justify-between gap-3">
          <span data-field="kcal" className="text-muted">
            {formatKcal(quote.kcal, locale)}
          </span>
          <span data-field="price" className="text-xl font-semibold">
            {formatVnd(quote.priceVnd, locale)}
          </span>
        </p>
      ) : (
        <ul data-field="violations" className="flex flex-col gap-1 text-sm text-danger">
          {quote.violations.map((violation, index) => (
            <li key={index}>{say(violation)}</li>
          ))}
        </ul>
      )}
      <button
        type="button"
        data-action="add-to-cart"
        disabled={!quote.ok || !room}
        className={buttonClass()}
        onClick={() => {
          addBowl(selection);
          onAdded();
        }}
      >
        {t('cart.add')}
      </button>
      {!room ? (
        <p data-field="cart-full" className="text-sm text-muted">
          {t('cart.full', { max: String(MAX_ORDER_LINES) })}
        </p>
      ) : null}
    </aside>
  );
}

export function BowlBuilder({
  ingredients,
  selection,
  dispatch,
  onAdded,
}: {
  ingredients: readonly IngredientView[];
  selection: Draft;
  dispatch: Dispatch;
  onAdded: () => void;
}) {
  const { t } = useI18n();
  const { say } = useViolationText(ingredients);
  const quote = quoteBowl(ingredients, selection);
  const violations = quote.ok ? [] : quote.violations;
  const portions = new Map(selection.map((item) => [item.ingredientId, item.portions]));
  const unknown = violations.filter((violation) => violation.code === 'UNKNOWN_INGREDIENT');

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_18rem]">
      <div className="flex flex-col gap-6">
        {unknown.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {unknown.map(({ ingredientId }) => (
              <li
                key={ingredientId}
                data-testid="unknown-ingredient"
                className="flex items-center justify-between gap-3 rounded-xl border border-danger bg-danger-soft p-3 text-sm"
              >
                {t('bowl.violation.UNKNOWN_INGREDIENT')}
                <RemoveButton
                  label={t('bowl.remove')}
                  accessibleName={t('bowl.removeNamed', { name: t('bowl.unknownIngredient') })}
                  onRemove={() => {
                    dispatch({ type: 'remove', ingredientId });
                  }}
                />
              </li>
            ))}
          </ul>
        ) : null}
        {INGREDIENT_CATEGORIES.map((category) => (
          <section key={category} data-category={category} className="flex flex-col gap-2">
            <h2 className="text-xl font-semibold">{t(`bowl.category.${category}`)}</h2>
            <Notes
              notes={violations.filter((violation) => categoryOf(violation) === category)}
              say={say}
            />
            <ul className="grid gap-2 sm:grid-cols-2">
              {ingredients
                .filter((ingredient) => ingredient.category === category)
                .map((ingredient) => (
                  <IngredientRow
                    key={ingredient.id}
                    ingredient={ingredient}
                    portions={portions.get(ingredient.id)}
                    notes={violations.filter(
                      (violation) => ingredientOf(violation) === ingredient.id,
                    )}
                    say={say}
                    dispatch={dispatch}
                  />
                ))}
            </ul>
          </section>
        ))}
      </div>
      <BowlSummary quote={quote} say={say} selection={selection} onAdded={onAdded} />
    </div>
  );
}

function SignatureStarts({
  products,
  dispatch,
}: {
  products: readonly ProductView[];
  dispatch: Dispatch;
}) {
  const { t, locale } = useI18n();
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">{t('bowl.startFrom')}</h2>
      <div className="flex flex-wrap gap-2">
        {products
          .filter((product) => product.kind === 'SIGNATURE_BOWL')
          .map((bowl) => (
            <button
              key={bowl.id}
              type="button"
              data-action="start-from"
              data-slug={bowl.slug}
              className={buttonClass('quiet')}
              onClick={() => {
                dispatch({ type: 'load', selection: bowl.recipe });
              }}
            >
              {localName(bowl, locale)}
            </button>
          ))}
      </div>
    </section>
  );
}

export function BowlBuilderPage() {
  const { t } = useI18n();
  const customer = clientFor('customer');
  const ingredients = useQuery(ingredientsQuery(customer));
  const products = useQuery(menuQuery(customer));
  const [selection, dispatch] = useReducer(draftReducer, []);
  const navigate = useNavigate();

  return (
    <>
      <section className="flex flex-col gap-2">
        <h1 className="text-4xl font-semibold tracking-tight">{t('bowl.title')}</h1>
        <p className="max-w-prose text-muted">{t('bowl.intro')}</p>
      </section>
      {products.data ? (
        <SignatureStarts products={products.data} dispatch={dispatch} />
      ) : products.isError ? (
        <p role="alert" className="text-muted">
          {t('errors.generic')}
        </p>
      ) : null}
      {ingredients.data ? (
        <BowlBuilder
          ingredients={ingredients.data}
          selection={selection}
          dispatch={dispatch}
          onAdded={() => {
            void navigate('/cart');
          }}
        />
      ) : (
        <p role={ingredients.isError ? 'alert' : 'status'} className="text-muted">
          {t(ingredients.isError ? 'errors.generic' : 'bowl.loading')}
        </p>
      )}
    </>
  );
}
