import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../shared/i18n/i18n.js';
import { BowlBuilder } from '../bowl-builder/BowlBuilderPage.js';
import { INGREDIENTS, MISO_SOUP, PLAN_BOWL, RICE } from '../bowl-builder/test-catalog.js';
import { ProductCard } from '../menu/ProductCard.js';
import type * as CartStore from './cart-store.js';
import { useCart, type CartLine } from './cart-store.js';

vi.mock('./cart-store.js', async (importOriginal) => {
  const real = await importOriginal<typeof CartStore>();
  const readNow = <T,>(select: (state: ReturnType<typeof real.useCart.getState>) => T) =>
    select(real.useCart.getState());
  return { ...real, useCart: Object.assign(readNow, real.useCart) };
});

type Props = Record<string, unknown> & { children?: ReactNode };

const isNodeList = (node: ReactNode): node is readonly ReactNode[] => Array.isArray(node);

function elementsOf(node: ReactNode): ReactElement<Props>[] {
  const found: ReactElement<Props>[] = [];
  const visit = (each: ReactNode): void => {
    if (isNodeList(each)) {
      each.forEach(visit);
      return;
    }
    if (!isValidElement<Props>(each)) return;
    if (typeof each.type === 'function') {
      visit((each.type as (props: Props) => ReactNode)(each.props));
      return;
    }
    found.push(each);
    visit(each.props.children);
  };
  function Inline() {
    visit(node);
    return null;
  }
  renderToStaticMarkup(
    <I18nProvider initialLocale="en">
      <Inline />
    </I18nProvider>,
  );
  return found;
}

function addToCart(node: ReactNode) {
  const elements = elementsOf(node);
  const button = elements.find((element) => element.props['data-action'] === 'add-to-cart');
  const notice = elements.find((element) => element.props['data-field'] === 'cart-full');
  return {
    disabled: button?.props.disabled === true,
    notice: notice?.props.children,
    click: () => {
      (button?.props.onClick as () => void)();
    },
  };
}

const FULL = 'Your cart is full: 20 different items at most. Remove one to add another.';
const riceLines = (count: number): CartLine[] =>
  Array.from({ length: count }, (_, i) => ({
    kind: 'CUSTOM_BOWL',
    selection: [{ ingredientId: RICE.id, portions: i + 1 }],
    quantity: 1,
  }));
const planLine: CartLine = { kind: 'CUSTOM_BOWL', selection: PLAN_BOWL, quantity: 1 };
const misoLine: CartLine = { kind: 'PRODUCT', productId: MISO_SOUP.id, quantity: 1 };

const builder = (onAdded = () => undefined) => (
  <BowlBuilder
    ingredients={INGREDIENTS}
    selection={PLAN_BOWL}
    dispatch={() => undefined}
    onAdded={onAdded}
  />
);

describe('Add to cart', () => {
  beforeEach(() => {
    useCart.setState({ lines: [] });
  });

  it('on the builder adds the bowl as exactly one line, then calls onAdded', () => {
    const onAdded = vi.fn();
    addToCart(builder(onAdded)).click();

    expect(useCart.getState().lines).toEqual([planLine]);
    expect(onAdded).toHaveBeenCalledTimes(1);
  });

  it('on a menu card adds the product as exactly one line', () => {
    addToCart(<ProductCard product={MISO_SOUP} />).click();
    expect(useCart.getState().lines).toEqual([misoLine]);
  });

  it('is disabled with a message on the builder and on a menu card when 20 other lines fill the cart', () => {
    useCart.setState({ lines: riceLines(20) });
    const bowl = addToCart(builder());
    const card = addToCart(<ProductCard product={MISO_SOUP} />);

    expect([bowl.disabled, bowl.notice, card.disabled, card.notice]).toEqual([
      true,
      FULL,
      true,
      FULL,
    ]);
  });

  it('still raises a line that a full cart already holds', () => {
    useCart.setState({ lines: [...riceLines(18), planLine, misoLine] });
    const bowl = addToCart(builder());
    const card = addToCart(<ProductCard product={MISO_SOUP} />);

    expect([bowl.disabled, bowl.notice, card.disabled, card.notice]).toEqual([
      false,
      undefined,
      false,
      undefined,
    ]);
    bowl.click();
    card.click();
    expect(useCart.getState().lines.slice(18)).toEqual([
      { ...planLine, quantity: 2 },
      { ...misoLine, quantity: 2 },
    ]);
  });
});
