import { productSchema, type ProductView } from '@poke-life/contracts';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { clientFor } from '../../shared/api/browser.js';
import type { ApiClient } from '../../shared/api/client.js';
import { useI18n } from '../../shared/i18n/i18n.js';
import type { MessageKey } from '../../shared/i18n/messages.js';
import { panelClass } from '../../shared/ui/classes.js';
import { buttonClass } from '../../shared/ui/Field.js';
import { iconClass } from '../../shared/ui/Icon.js';
import { IngredientDrawing } from '../../shared/ui/IngredientDrawing.js';
import { ProductPhoto } from '../../shared/ui/ProductPhoto.js';
import { SessionCheck } from '../auth/SessionCheck.js';
import { useSession } from '../auth/session.js';
import { DemoPanel } from '../demo/DemoPanel.js';
import { ProductCard } from './ProductCard.js';

const SECTIONS: readonly { kind: ProductView['kind']; title: MessageKey; list: string }[] = [
  {
    kind: 'SIGNATURE_BOWL',
    title: 'menu.bowls',
    list: 'mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 sm:grid-cols-2 lg:mt-8 lg:grid-cols-3 lg:gap-8',
  },
  {
    kind: 'SIDE',
    title: 'menu.sides',
    list: 'mt-5 grid grid-cols-[minmax(0,1fr)] gap-4 lg:mt-7 lg:grid-cols-4 lg:gap-6',
  },
];

const HERO_BOWL = {
  kind: 'SIGNATURE_BOWL',
  nameEn: 'Classic Salmon',
  nameVi: 'Cá hồi truyền thống',
  imageUrl: '/images/products/classic-salmon-1024.webp',
} as const;

const BANNER_DRAWINGS = ['rice', 'salmon', 'avocado', 'shoyu', 'sesame'];

const SESAME_SEED = 'M0-3.6c1.9 1 2.4 4.2 0 6.4-2.4-2.2-1.9-5.4 0-6.4z';

const HERO_SEEDS = [
  { at: 'translate(8 30) rotate(-30) scale(0.42)', dark: false },
  { at: 'translate(15 20) rotate(40) scale(0.42)', dark: true },
  { at: 'translate(22 9) rotate(10) scale(0.42)', dark: false },
  { at: 'translate(93 74) rotate(-20) scale(0.42)', dark: false },
  { at: 'translate(86 88) rotate(60) scale(0.42)', dark: true },
  { at: 'translate(96 60) rotate(20) scale(0.42)', dark: true },
  { at: 'translate(70 96) rotate(-50) scale(0.42)', dark: false },
];

export const menuQuery = (client: Pick<ApiClient, 'publicGet'>) =>
  queryOptions({
    queryKey: ['products'],
    queryFn: () => client.publicGet('/products', productSchema.array()),
  });

function Menu({ products }: { products: readonly ProductView[] }) {
  const { t } = useI18n();
  return SECTIONS.map(({ kind, title, list }) => (
    <section key={kind} className="mt-10 lg:mt-16">
      <h2 className="text-2xl lg:text-3xl">{t(title)}</h2>
      <ul className={list}>
        {products
          .filter((product) => product.kind === kind)
          .map((product) => (
            <li key={product.id} className="flex">
              <ProductCard product={product} />
            </li>
          ))}
      </ul>
    </section>
  ));
}

function HeroPhoto() {
  return (
    <div className="relative -order-1 h-[275px] w-[306px] max-w-full justify-self-center lg:order-none lg:h-[550px] lg:w-[580px] lg:justify-self-end">
      <svg
        viewBox="0 0 200 200"
        aria-hidden="true"
        focusable="false"
        className="absolute top-0 right-0 size-[195px] fill-accent lg:size-[370px]"
      >
        <path d="M150 22c30 16 44 52 38 86-6 36-32 68-70 76-40 8-82-10-100-44C0 106 8 66 34 42 62 16 118 4 150 22z" />
      </svg>
      <div className="absolute bottom-0 left-0">
        <ProductPhoto product={HERO_BOWL} place="hero" />
      </div>
      <svg
        viewBox="0 0 100 100"
        aria-hidden="true"
        focusable="false"
        stroke="currentColor"
        strokeWidth="0.5"
        strokeLinejoin="round"
        className="absolute inset-0 size-full text-food-outline"
      >
        {HERO_SEEDS.map(({ at, dark }) => (
          <path
            key={at}
            transform={at}
            d={SESAME_SEED}
            className={dark ? 'fill-food-sesame-dark' : 'fill-food-sesame'}
          />
        ))}
      </svg>
    </div>
  );
}

function BuildYourOwn() {
  const { t } = useI18n();
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-6 rounded-xl bg-brand-soft px-5 py-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-12 lg:px-14 lg:py-12">
      <div className="flex flex-col items-start">
        <h2 className="text-2xl lg:text-3xl">{t('bowl.title')}</h2>
        <p className="mt-2.5 max-w-lg lg:text-lg">{t('bowl.intro')}</p>
        <Link
          to="/build"
          className={`${buttonClass('brand-quiet')} ${iconClass('arrow', 'after')} mt-5 lg:mt-6.5`}
        >
          {t('nav.build')}
        </Link>
      </div>
      <div aria-hidden="true" className="flex flex-wrap justify-center gap-y-3 pb-2 lg:pb-3.5">
        {BANNER_DRAWINGS.map((slug) => (
          <span
            key={slug}
            className="-ml-1.5 rounded-full border-3 border-brand-soft shadow-(--shadow-sm) first:ml-0 even:translate-y-2 lg:-ml-3.5 lg:border-5 lg:even:translate-y-3.5 lg:[&_svg]:size-16"
          >
            <IngredientDrawing slug={slug} className="size-[56px] lg:size-[94px]" />
          </span>
        ))}
      </div>
    </section>
  );
}

function Hero() {
  const { t } = useI18n();
  const session = useSession(clientFor('customer'));
  const [lead, accent] = t('home.title').split(/(?<=,) /);
  return (
    <section className="-mt-8 grid grid-cols-[minmax(0,1fr)] gap-4 lg:mt-0 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-12 lg:pt-6 lg:pb-14">
      <div className="flex flex-col items-start">
        <h1 className="lg:text-5xl">
          {lead}
          {accent === undefined ? null : (
            <>
              {' '}
              <span className="inline-block text-brand-strong">{accent}</span>
            </>
          )}
        </h1>
        <p className="mt-3 max-w-(--container-prose) text-muted lg:mt-5.5 lg:text-lg">
          {t('home.body')}
        </p>
        <div
          className={`${panelClass} mt-5 flex w-full max-w-(--container-prose) flex-col items-start gap-3 p-5 empty:hidden *:last:text-sm lg:mt-9 lg:px-7 lg:py-6.5`}
        >
          <DemoPanel session={session} />
          <SessionCheck />
        </div>
      </div>
      <HeroPhoto />
    </section>
  );
}

export function MenuPage() {
  const { t } = useI18n();
  const products = useQuery(menuQuery(clientFor('customer')));

  return (
    <>
      <Hero />
      <BuildYourOwn />
      {products.data ? (
        <Menu products={products.data} />
      ) : (
        <p role={products.isError ? 'alert' : 'status'} className="min-h-svh text-muted">
          {t(products.isError ? 'errors.generic' : 'menu.loading')}
        </p>
      )}
    </>
  );
}
