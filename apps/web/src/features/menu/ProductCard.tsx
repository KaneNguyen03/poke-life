import { MAX_ORDER_LINES, type ProductView } from '@poke-life/contracts';
import { formatKcal, formatVnd } from '../../shared/i18n/format.js';
import { useI18n } from '../../shared/i18n/i18n.js';
import { cardClass, kcalPillClass, priceClass } from '../../shared/ui/classes.js';
import { buttonClass } from '../../shared/ui/Field.js';
import { iconClass } from '../../shared/ui/Icon.js';
import { ProductPhoto } from '../../shared/ui/ProductPhoto.js';
import { hasRoomFor, productLine, useCart } from '../cart/cart-store.js';

const LOOKS = {
  SIGNATURE_BOWL: {
    card: `${cardClass('bowl')} mt-[130px] flex-col items-center px-[22px] pb-5.5 text-center lg:mt-[135px] lg:px-[28px] lg:pb-7`,
    photo: '-mt-[130px] lg:-mt-[135px]',
    body: 'flex-1 items-center self-stretch',
    name: 'mt-4.5 text-xl',
    desc: 'mt-1.5 flex-1',
    meta: 'mt-4.5 justify-between self-stretch border-t border-line pt-4',
    price: priceClass(),
    action: 'mt-4 w-full',
  },
  SIDE: {
    card: `${cardClass('side')} flex-wrap gap-x-4 gap-y-3 p-4 lg:mt-[66px] lg:flex-col lg:flex-nowrap lg:items-center lg:gap-0 lg:px-5.5 lg:pt-0 lg:pb-5.5 lg:text-center`,
    photo: 'lg:-mt-[66px]',
    body: 'basis-40 grow lg:mt-3 lg:flex-1 lg:basis-auto lg:items-center lg:self-stretch',
    name: 'text-lg',
    desc: 'mt-0.5 lg:flex-1',
    meta: 'mt-2.5 lg:mt-4 lg:justify-between lg:self-stretch lg:border-t lg:border-line lg:pt-3.5',
    price: priceClass('lg'),
    action: 'w-full lg:mt-4',
  },
} as const;

export function ProductCard({ product }: { product: ProductView }) {
  const { t, locale } = useI18n();
  const addProduct = useCart((state) => state.addProduct);
  const room = useCart((state) => hasRoomFor(state.lines, productLine(product.id)));
  const inVietnamese = locale === 'vi';
  const look = LOOKS[product.kind];
  return (
    <article
      data-testid="product-card"
      data-slug={product.slug}
      data-available={product.isAvailable}
      className={`flex w-full min-w-0 ${look.card}`}
    >
      <div className={`${look.photo} ${product.isAvailable ? '' : 'opacity-60'}`}>
        <ProductPhoto
          product={product}
          place={product.kind === 'SIGNATURE_BOWL' ? 'bowl-card' : 'side-card'}
        />
      </div>
      <div className={`flex min-w-0 flex-col ${look.body}`}>
        <h3
          data-field="name"
          className={`font-display font-semibold tracking-snug wrap-anywhere ${look.name}`}
        >
          {inVietnamese ? product.nameVi : product.nameEn}
        </h3>
        <p className={`max-w-[32ch] text-sm text-muted ${look.desc}`}>
          {inVietnamese ? product.descVi : product.descEn}
        </p>
        <p className={`flex flex-wrap items-center gap-3 ${look.meta}`}>
          <span data-field="kcal" className={kcalPillClass}>
            {formatKcal(product.kcal, locale)}
          </span>
          <span data-field="price" className={look.price}>
            {formatVnd(product.priceVnd, locale)}
          </span>
        </p>
      </div>
      {product.isAvailable ? (
        <button
          type="button"
          data-action="add-to-cart"
          disabled={!room}
          aria-label={t('cart.addNamed', { name: inVietnamese ? product.nameVi : product.nameEn })}
          className={`${buttonClass('quiet')} ${iconClass('bag-plus')} ${look.action}`}
          onClick={() => {
            addProduct(product.id);
          }}
        >
          {t('cart.add')}
        </button>
      ) : (
        <p data-field="unavailable" className={`text-sm font-semibold ${look.action}`}>
          {t('menu.unavailable')}
        </p>
      )}
      {product.isAvailable && !room ? (
        <p data-field="cart-full" className="mt-2 w-full text-sm text-muted">
          {t('cart.full', { max: String(MAX_ORDER_LINES) })}
        </p>
      ) : null}
    </article>
  );
}
