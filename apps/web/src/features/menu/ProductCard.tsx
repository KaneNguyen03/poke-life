import type { ProductView } from '@poke-life/contracts';
import { formatKcal, formatVnd } from '../../shared/i18n/format.js';
import { useI18n } from '../../shared/i18n/i18n.js';
import { buttonClass } from '../../shared/ui/Field.js';
import { useCart } from '../cart/cart-store.js';

export function ProductCard({ product }: { product: ProductView }) {
  const { t, locale } = useI18n();
  const addProduct = useCart((state) => state.addProduct);
  const inVietnamese = locale === 'vi';
  return (
    <article
      data-testid="product-card"
      data-slug={product.slug}
      data-available={product.isAvailable}
      className="flex h-full flex-col gap-2 rounded-xl border border-line bg-surface p-4 data-[available=false]:opacity-60"
    >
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
    </article>
  );
}
