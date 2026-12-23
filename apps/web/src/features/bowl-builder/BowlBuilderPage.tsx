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
import { dietTagClass, maxPillClass } from '../../shared/ui/classes.js';
import { buttonClass } from '../../shared/ui/Field.js';
import { iconClass } from '../../shared/ui/Icon.js';
import { IngredientDrawing } from '../../shared/ui/IngredientDrawing.js';
import { ProductPhoto } from '../../shared/ui/ProductPhoto.js';
import { Stepper } from '../../shared/ui/Stepper.js';
import { SuggestPanel } from '../ai-suggest/SuggestPanel.js';
import { bowlLine, hasRoomFor, useCart } from '../cart/cart-store.js';
import { menuQuery } from '../menu/MenuPage.js';
import { RemoveButton } from './controls.js';
import { draftReducer, type Draft, type DraftAction } from './draft.js';
import { localName, useViolationText } from './violations.js';

export const ingredientsQuery = (client: Pick<ApiClient, 'publicGet'>) =>
  queryOptions({
    queryKey: ['ingredients'],
    queryFn: () => client.publicGet('/ingredients', ingredientSchema.array()),
  });

const DIETS = ['vegan', 'vegetarian', 'seafood', 'meat'] as const;

const SELECTED_BADGE =
  'before:absolute before:-top-[3px] before:-right-[5px] before:z-1 before:size-[22px] before:rounded-full before:border-2 before:border-brand-soft before:bg-brand after:absolute after:top-[2px] after:right-0 after:z-2 after:size-3 after:bg-on-brand';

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
    <p
      key={index}
      data-violation={violation.code}
      className="basis-full text-sm font-medium text-danger"
    >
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
  const selected = portions !== undefined;
  const diet = DIETS.find((tag) => ingredient.tags.includes(tag));
  return (
    <li
      data-slug={ingredient.slug}
      data-available={ingredient.isAvailable}
      className={`flex flex-wrap content-start items-center gap-x-3.5 gap-y-3 rounded-lg ${selected ? 'border-2 border-brand bg-brand-soft p-[15px]' : 'border border-line bg-surface p-4 has-enabled:hover:border-line-strong'}`}
    >
      <span
        className={`relative self-start rounded-full ring-1 ring-line ${ingredient.isAvailable ? '' : 'opacity-60'} ${selected ? `${iconClass('check', 'after')} ${SELECTED_BADGE}` : ''}`}
      >
        <IngredientDrawing slug={ingredient.slug} tinted />
      </span>
      <span className="flex min-w-0 grow basis-28 flex-col items-start gap-0.5">
        <span data-field="name" className="leading-[1.35] font-semibold wrap-anywhere">
          {name}
        </span>
        <span className="text-sm text-muted tabular-nums">
          {formatKcal(ingredient.kcalPerPortion, locale)} · {formatVnd(ingredient.priceVnd, locale)}
        </span>
        {diet ? (
          <span className={`${dietTagClass(diet)} mt-1.5`}>{t(`bowl.tag.${diet}`)}</span>
        ) : null}
        {ingredient.isAvailable ? null : (
          <span data-field="unavailable" className="text-sm font-semibold">
            {t('menu.unavailable')}
          </span>
        )}
      </span>
      {portions === undefined ? (
        <button
          type="button"
          data-action="add"
          aria-label={t('bowl.addNamed', { name })}
          disabled={!ingredient.isAvailable}
          className={`${buttonClass('quiet')} ${iconClass('plus')} ml-auto pr-4.5 pl-4`}
          onClick={() => {
            dispatch({ type: 'add', ingredient });
          }}
        >
          {t('bowl.add')}
        </button>
      ) : (
        <span className="flex basis-full flex-wrap items-center gap-x-1.5 gap-y-2">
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
          {portions >= ingredient.maxPortions ? (
            <span className={maxPillClass}>
              {t('bowl.maxPortions', { max: String(ingredient.maxPortions) })}
            </span>
          ) : null}
          <RemoveButton
            label={t('bowl.remove')}
            accessibleName={t('bowl.removeNamed', { name })}
            onRemove={() => {
              dispatch({ type: 'remove', ingredientId: ingredient.id });
            }}
          />
        </span>
      )}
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
      className="sticky bottom-0 z-5 -mx-gutter flex flex-wrap items-center gap-x-2.5 gap-y-2 rounded-t-xl bg-surface px-gutter pt-3 pb-3.5 shadow-(--shadow-bar) max-lg:[html:has(&)]:scroll-pb-26 md:-mx-gutter-lg md:px-gutter-lg lg:top-6 lg:bottom-auto lg:mx-0 lg:flex-col lg:items-stretch lg:gap-0 lg:rounded-xl lg:p-7 lg:shadow-(--shadow-lg)"
    >
      <div className="flex min-w-0 grow basis-40 flex-wrap items-baseline gap-x-2.5 lg:basis-auto lg:flex-col lg:flex-nowrap lg:items-start">
        <h2 className="font-sans text-sm tracking-normal lg:font-display lg:text-xl lg:tracking-snug">
          {t('bowl.summary')}
        </h2>
        {quote.ok ? (
          <p className="contents">
            <span
              data-field="kcal"
              className={`${iconClass('flame')} inline-flex items-center gap-1 text-sm whitespace-nowrap text-muted tabular-nums before:bg-brand lg:order-2 lg:mt-2.5 lg:text-base`}
            >
              {formatKcal(quote.kcal, locale)}
            </span>
            <span
              data-field="price"
              className="basis-full font-display text-2xl leading-[1.15] font-[650] tracking-snug whitespace-nowrap tabular-nums lg:order-1 lg:basis-auto lg:mt-1.5 lg:text-4xl lg:tracking-tight"
            >
              {formatVnd(quote.priceVnd, locale)}
            </span>
          </p>
        ) : (
          <ul
            data-field="violations"
            className="flex basis-full flex-col gap-1 text-sm text-danger lg:mt-3 lg:basis-auto"
          >
            {quote.violations.map((violation, index) => (
              <li key={index}>{say(violation)}</li>
            ))}
          </ul>
        )}
      </div>
      <button
        type="button"
        data-action="add-to-cart"
        disabled={!quote.ok || !room}
        className={`${buttonClass()} ${iconClass('bag')} min-h-13 px-5 lg:mt-6 lg:min-h-14`}
        onClick={() => {
          addBowl(selection);
          onAdded();
        }}
      >
        {t('cart.add')}
      </button>
      {!room ? (
        <p data-field="cart-full" className="basis-full text-sm text-muted lg:mt-2">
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
    <div className="mt-3 grid grid-cols-[minmax(0,1fr)] items-start gap-10 lg:mt-5 lg:grid-cols-[minmax(0,1fr)_23rem]">
      <div className="flex min-w-0 flex-col gap-10">
        {unknown.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {unknown.map(({ ingredientId }) => (
              <li
                key={ingredientId}
                data-testid="unknown-ingredient"
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger bg-danger-soft p-3 text-sm"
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
        {INGREDIENT_CATEGORIES.map((category, step) => (
          <section key={category} data-category={category} className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <span
                aria-hidden="true"
                className="grid size-9 shrink-0 place-items-center rounded-full bg-brand font-bold text-on-brand tabular-nums"
              >
                {step + 1}
              </span>
              <h2 className="text-2xl">{t(`bowl.category.${category}`)}</h2>
            </div>
            <Notes
              notes={violations.filter((violation) => categoryOf(violation) === category)}
              say={say}
            />
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 sm:gap-4">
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
    <section className="flex flex-col gap-3.5">
      <h2 className="text-xl">{t('bowl.startFrom')}</h2>
      <div className="flex flex-wrap gap-2">
        {products
          .filter((product) => product.kind === 'SIGNATURE_BOWL')
          .map((bowl) => (
            <button
              key={bowl.id}
              type="button"
              data-action="start-from"
              data-slug={bowl.slug}
              className={`${buttonClass('quiet')} pr-4 pl-1.75 [&>span]:shadow-none`}
              onClick={() => {
                dispatch({ type: 'load', selection: bowl.recipe });
              }}
            >
              <ProductPhoto product={bowl} place="start-from" decorative />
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
      <section className="flex flex-col gap-3">
        <h1>{t('bowl.title')}</h1>
        <p className="max-w-(--container-prose) text-muted lg:text-lg">{t('bowl.intro')}</p>
      </section>
      {products.data ? (
        <SignatureStarts products={products.data} dispatch={dispatch} />
      ) : products.isError ? (
        <p role="alert" className="text-muted">
          {t('errors.generic')}
        </p>
      ) : null}
      <SuggestPanel
        building={selection.length > 0}
        ingredients={ingredients.data ?? []}
        onUse={(items) => {
          dispatch({ type: 'load', selection: items });
        }}
      />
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
