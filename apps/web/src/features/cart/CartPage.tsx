import { MAX_LINE_QUANTITY, type IngredientView, type ProductView } from '@poke-life/contracts';
import { INGREDIENT_CATEGORIES, quoteBowl, type BowlQuote } from '@poke-life/domain';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { clientFor } from '../../shared/api/browser.js';
import { formatKcal, formatVnd } from '../../shared/i18n/format.js';
import { useI18n } from '../../shared/i18n/i18n.js';
import { kcalPillClass, panelClass, priceClass } from '../../shared/ui/classes.js';
import { buttonClass } from '../../shared/ui/Field.js';
import { iconClass } from '../../shared/ui/Icon.js';
import { IngredientDrawing } from '../../shared/ui/IngredientDrawing.js';
import { ProductPhoto } from '../../shared/ui/ProductPhoto.js';
import { Stepper } from '../../shared/ui/Stepper.js';
import { ingredientsQuery } from '../bowl-builder/BowlBuilderPage.js';
import { RemoveButton } from '../bowl-builder/controls.js';
import { localName, useViolationText } from '../bowl-builder/violations.js';
import { menuQuery } from '../menu/MenuPage.js';
import { lineKey, useCart, type CartLine } from './cart-store.js';

export interface Catalog {
  ingredients: readonly IngredientView[];
  products: readonly ProductView[];
}

type LineQuote =
  BowlQuote | { ok: false; problem: 'cart.productMissing' | 'cart.productUnavailable' };

export function quoteLine(line: CartLine, { ingredients, products }: Catalog): LineQuote {
  if (line.kind === 'CUSTOM_BOWL') return quoteBowl(ingredients, line.selection);
  const product = products.find((each) => each.id === line.productId);
  if (!product) return { ok: false, problem: 'cart.productMissing' };
  if (!product.isAvailable) return { ok: false, problem: 'cart.productUnavailable' };
  return { ok: true, kcal: product.kcal, priceVnd: product.priceVnd };
}

interface LineActions {
  onQuantity: (key: string, quantity: number) => void;
  onRemove: (key: string) => void;
}

function CartLineItem({
  line,
  quote,
  catalog,
  onQuantity,
  onRemove,
}: { line: CartLine; quote: LineQuote; catalog: Catalog } & LineActions) {
  const { t, locale } = useI18n();
  const { byId, nameOf, say } = useViolationText(catalog.ingredients);
  const key = lineKey(line);
  const rank = (id: string) => {
    const category = byId.get(id)?.category;
    return category ? INGREDIENT_CATEGORIES.indexOf(category) : INGREDIENT_CATEGORIES.length;
  };
  const product =
    line.kind === 'PRODUCT' ? catalog.products.find((each) => each.id === line.productId) : null;
  const title =
    line.kind === 'CUSTOM_BOWL'
      ? t('cart.customBowl')
      : product
        ? localName(product, locale)
        : t('cart.removedItem');
  const sorted =
    line.kind === 'CUSTOM_BOWL'
      ? line.selection.toSorted((a, b) => rank(a.ingredientId) - rank(b.ingredientId))
      : [];
  const problems = quote.ok
    ? []
    : 'problem' in quote
      ? [t(quote.problem)]
      : quote.violations.map(say);

  return (
    <li
      data-testid="cart-line"
      data-kind={line.kind}
      data-ok={quote.ok}
      className="flex flex-wrap items-start gap-x-4 gap-y-3 py-5"
    >
      {line.kind === 'CUSTOM_BOWL' ? (
        <span aria-hidden="true" className="flex basis-full flex-wrap gap-y-1 pl-2">
          {sorted.map((item, index) => (
            <span
              key={`${item.ingredientId}*${index}`}
              className="-ml-2 rounded-full ring-2 ring-surface"
            >
              <span className="block rounded-full ring-1 ring-line">
                <IngredientDrawing
                  slug={byId.get(item.ingredientId)?.slug ?? ''}
                  tinted
                  className="size-10 [&_svg]:size-7"
                />
              </span>
            </span>
          ))}
        </span>
      ) : product ? (
        <ProductPhoto product={product} place="cart-line" decorative />
      ) : null}
      <div className="flex min-w-0 grow basis-40 flex-col gap-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 data-field="name" className="text-xl wrap-anywhere">
            {title}
          </h2>
          {quote.ok ? (
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex flex-wrap items-center gap-1.5 text-sm text-muted">
                <span data-field="kcal" className={kcalPillClass}>
                  {formatKcal(quote.kcal, locale)}
                </span>{' '}
                {t('cart.each')}
              </span>
              <span data-field="price" className={priceClass('lg')}>
                {formatVnd(quote.priceVnd * line.quantity, locale)}
              </span>
            </p>
          ) : (
            <p data-field="excluded" className="text-sm text-muted">
              {t('cart.excluded')}
            </p>
          )}
        </div>
        {line.kind === 'CUSTOM_BOWL' ? (
          <ul data-field="ingredients" className="text-sm text-muted">
            {sorted.map((item, index) => (
              <li key={`${item.ingredientId}*${index}`}>
                {nameOf(item.ingredientId)} × {item.portions}
              </li>
            ))}
          </ul>
        ) : null}
        {problems.map((problem, index) => (
          <p key={index} data-field="problem" className="text-sm font-medium text-danger">
            {problem}
          </p>
        ))}
        <div className="mt-1.5 flex flex-wrap items-center gap-3">
          <Stepper
            count={line.quantity}
            max={MAX_LINE_QUANTITY}
            field="quantity"
            lessLabel={t('cart.less', { name: title })}
            moreLabel={t('cart.more', { name: title })}
            onLess={() => {
              onQuantity(key, line.quantity - 1);
            }}
            onMore={() => {
              onQuantity(key, line.quantity + 1);
            }}
          />
          <RemoveButton
            label={t('cart.remove')}
            accessibleName={t('cart.removeNamed', { name: title })}
            onRemove={() => {
              onRemove(key);
            }}
          />
        </div>
      </div>
    </li>
  );
}

export function CartView({
  lines,
  catalog,
  onQuantity,
  onRemove,
  children,
}: { lines: readonly CartLine[]; catalog: Catalog; children?: ReactNode } & LineActions) {
  const { t, locale } = useI18n();
  const quoted = lines.map((line) => ({ line, quote: quoteLine(line, catalog) }));
  const subtotal = quoted.reduce(
    (sum, { line, quote }) => (quote.ok ? sum + quote.priceVnd * line.quantity : sum),
    0,
  );
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-10">
      <ul className="divide-y divide-line rounded-xl bg-surface px-5 shadow-(--shadow-md) lg:px-7">
        {quoted.map(({ line, quote }) => (
          <CartLineItem
            key={lineKey(line)}
            line={line}
            quote={quote}
            catalog={catalog}
            onQuantity={onQuantity}
            onRemove={onRemove}
          />
        ))}
      </ul>
      <div className="flex flex-col gap-5 rounded-xl bg-surface p-5 shadow-(--shadow-lg) lg:sticky lg:top-6 lg:p-7">
        <p
          aria-live="polite"
          className="flex flex-wrap items-baseline justify-between gap-3 border-b border-line pb-4 font-semibold"
        >
          <span>{t('cart.subtotal')}</span>
          <span className={priceClass()} data-testid="cart-subtotal">
            {formatVnd(subtotal, locale)}
          </span>
        </p>
        {children}
      </div>
    </div>
  );
}

export function CartContents({ lines }: { lines: readonly CartLine[] }) {
  const { t } = useI18n();
  const customer = clientFor('customer');
  const ingredients = useQuery(ingredientsQuery(customer));
  const products = useQuery(menuQuery(customer));
  const setQuantity = useCart((state) => state.setQuantity);
  const removeLine = useCart((state) => state.removeLine);
  const failed = (ingredients.isError && !ingredients.data) || (products.isError && !products.data);

  return (
    <section className="flex flex-col gap-6">
      <h1>{t('cart.title')}</h1>
      {lines.length === 0 ? (
        <div
          className={`${panelClass} flex max-w-(--container-prose) flex-col items-start gap-4 p-5 lg:p-7`}
        >
          <p>{t('cart.empty')}</p>
          <Link className={`${buttonClass()} ${iconClass('arrow', 'after')}`} to="/build">
            {t('nav.build')}
          </Link>
        </div>
      ) : ingredients.data && products.data ? (
        <CartView
          lines={lines}
          catalog={{ ingredients: ingredients.data, products: products.data }}
          onQuantity={setQuantity}
          onRemove={removeLine}
        >
          <Link className={`${buttonClass()} ${iconClass('arrow', 'after')}`} to="/checkout">
            {t('cart.checkout')}
          </Link>
        </CartView>
      ) : (
        <p role={failed ? 'alert' : 'status'} className="text-muted">
          {t(failed ? 'errors.generic' : 'cart.loading')}
        </p>
      )}
    </section>
  );
}

export function CartPage() {
  return <CartContents lines={useCart((state) => state.lines)} />;
}
