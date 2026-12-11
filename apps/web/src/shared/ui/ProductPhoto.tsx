import type { ProductView } from '@poke-life/contracts';
import type { CSSProperties } from 'react';
import { useI18n } from '../i18n/i18n.js';
import { BowlMark } from './Icon.js';

const BOWL_RATIOS: Readonly<Partial<Record<string, number>>> = {
  'classic-salmon': 0.73,
  'spicy-tuna': 0.66,
  'tropical-shrimp': 0.68,
  'garden-tofu': 0.68,
  'teriyaki-chicken': 0.59,
  'salmon-tuna-duo': 0.58,
  'miso-soup': 0.5,
  'salted-edamame': 0.7,
  gyoza: 0.64,
  'matcha-mochi': 0.55,
};

const WIDTHS = ['192', '384', '768', '1024'];

const PLACES = {
  hero: { phone: 264, wide: 500, eager: true },
  'bowl-card': { phone: 232, wide: 240, eager: false },
  'side-card': { phone: 104, wide: 132, eager: false },
  'cart-line': { phone: 48, wide: 48, eager: false },
  'start-from': { phone: 28, wide: 28, eager: true },
} as const;

export type PhotoPlace = keyof typeof PLACES;

const SEEDED_PHOTO = /^\/images\/products\/([a-z0-9-]+)-1024\.webp$/;

function sourcesOf(imageUrl: string): { ratio: number; srcSet?: string } {
  const photo = SEEDED_PHOTO.exec(imageUrl)?.[1] ?? '';
  const ratio = Object.hasOwn(BOWL_RATIOS, photo) ? BOWL_RATIOS[photo] : undefined;
  if (ratio === undefined) return { ratio: 1 };
  const srcSet = WIDTHS.map((width) => `/images/products/${photo}-${width}.webp ${width}w`);
  return { ratio, srcSet: srcSet.join(', ') };
}

function px(value: number): string {
  return `${String(Math.ceil(value))}px`;
}

export function ProductPhoto({
  product,
  place,
  decorative = false,
}: {
  product: Pick<ProductView, 'kind' | 'nameEn' | 'nameVi' | 'imageUrl'>;
  place: PhotoPlace;
  decorative?: boolean;
}) {
  const { t, locale } = useI18n();
  const { phone, wide, eager } = PLACES[place];
  const source =
    product.imageUrl === null ? null : { src: product.imageUrl, ...sourcesOf(product.imageUrl) };
  const shown = (diameter: number) => px((diameter * 103) / Math.round((source?.ratio ?? 1) * 100));
  const sizes =
    phone === wide ? shown(phone) : `(min-width: 64rem) ${shown(wide)}, ${shown(phone)}`;
  const name = locale === 'vi' ? product.nameVi : product.nameEn;
  const style = { '--size': px(phone), '--size-wide': px(wide), '--bowl': source?.ratio };
  return (
    <span
      className="grid size-(--size) shrink-0 place-items-center overflow-hidden rounded-full bg-surface-muted shadow-(--shadow-photo) lg:size-(--size-wide)"
      style={style as CSSProperties}
    >
      {source === null ? (
        <BowlMark className="size-1/2" />
      ) : (
        <img
          src={source.src}
          srcSet={source.srcSet}
          sizes={source.srcSet === undefined ? undefined : sizes}
          width={1024}
          height={1024}
          decoding="async"
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={place === 'hero' ? 'high' : undefined}
          alt={
            decorative
              ? ''
              : t(product.kind === 'SIGNATURE_BOWL' ? 'photo.bowl' : 'photo.side', { name })
          }
          className="size-full object-cover [transform:scale(calc(1.03/var(--bowl)))]"
        />
      )}
    </span>
  );
}
