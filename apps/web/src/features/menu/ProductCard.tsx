import { MAX_ORDER_LINES, type ProductView } from '@poke-life/contracts';
import { formatKcal, formatVnd } from '../../shared/i18n/format.js';
import { useI18n } from '../../shared/i18n/i18n.js';
import { buttonClass } from '../../shared/ui/Field.js';
import { ProductPhoto } from '../../shared/ui/ProductPhoto.js';
import { hasRoomFor, productLine, useCart } from '../cart/cart-store.js';

export function ProductCard({ product }: { product: ProductView }) {
  const { t, locale } = useI18n();
  const addProduct = useCart((state) => state.addProduct);
  const room = useCart((state) => hasRoomFor(state.lines, productLine(product.id)));
  const inVietnamese = locale === 'vi';
  return (
    <article
      data-testid="product-card"
      data-slug={product.slug}
      data-available={product.isAvailable}
      className="flex h-full flex-col gap-2 rounded-xl border border-line bg-surface p-4 data-[available=false]:opacity-60"
    >
      <div className="flex justify-center">
        <ProductPhoto
          product={product}
          place={product.kind === 'SIGNATURE_BOWL' ? 'bowl-card' : 'side-card'}
        />
      </div>
      <h3 data-field="name" className="text-lg font-semibold">
        {inVietnamese ? product.nameVi : product.nameEn}
      </h3>
      <p className="flex-1 text-sm text-muted">{inVietnamese ? product.descVi : product.descEn}</p>
      <p className="flex items-baseline justify-between gap-3 text-sm">
        <span data-field="kcal" className="text-muted">
          {formatKcal(product.kcal, locale)}
        </span>
        <span data-field="price" className="font-semibold">
          {formatVnd(product.priceVnd, locale)}
        </span>
      </p>
      {product.isAvailable ? (
        <button
          type="button"
          data-action="add-to-cart"
          disabled={!room}
          aria-label={t('cart.addNamed', { name: inVietnamese ? product.nameVi : product.nameEn })}
          className={buttonClass('quiet')}
          onClick={() => {
            addProduct(product.id);
          }}
        >
          {t('cart.add')}
        </button>
      ) : (
        <p data-field="unavailable" className="text-sm font-semibold text-muted">
          {t('menu.unavailable')}
        </p>
      )}
      {product.isAvailable && !room ? (
        <p data-field="cart-full" className="text-sm text-muted">
          {t('cart.full', { max: String(MAX_ORDER_LINES) })}
        </p>
      ) : null}
    </article>
  );
}
