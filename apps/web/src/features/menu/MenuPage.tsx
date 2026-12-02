import { productSchema, type ProductView } from '@poke-life/contracts';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { clientFor } from '../../shared/api/browser.js';
import type { ApiClient } from '../../shared/api/client.js';
import { useI18n } from '../../shared/i18n/i18n.js';
import type { MessageKey } from '../../shared/i18n/messages.js';
import { SessionCheck } from '../auth/SessionCheck.js';
import { useSession } from '../auth/session.js';
import { DemoPanel } from '../demo/DemoPanel.js';
import { ProductCard } from './ProductCard.js';

const SECTIONS: readonly { kind: ProductView['kind']; title: MessageKey }[] = [
  { kind: 'SIGNATURE_BOWL', title: 'menu.bowls' },
  { kind: 'SIDE', title: 'menu.sides' },
];

export const menuQuery = (client: Pick<ApiClient, 'publicGet'>) =>
  queryOptions({
    queryKey: ['products'],
    queryFn: () => client.publicGet('/products', productSchema.array()),
  });

function Menu({ products }: { products: readonly ProductView[] }) {
  const { t } = useI18n();
  return SECTIONS.map(({ kind, title }) => (
    <section key={kind} className="flex flex-col gap-3">
      <h2 className="text-2xl font-semibold tracking-tight">{t(title)}</h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {products
          .filter((product) => product.kind === kind)
          .map((product) => (
            <li key={product.id}>
              <ProductCard product={product} />
            </li>
          ))}
      </ul>
    </section>
  ));
}

export function MenuPage() {
  const { t } = useI18n();
  const customer = clientFor('customer');
  const session = useSession(customer);
  const products = useQuery(menuQuery(customer));

  return (
    <>
      <section className="flex flex-col gap-4">
        <h1 className="text-4xl font-semibold tracking-tight">{t('home.title')}</h1>
        <p className="max-w-prose text-muted">{t('home.body')}</p>
        <DemoPanel session={session} />
        <SessionCheck />
      </section>
      {products.data ? (
        <Menu products={products.data} />
      ) : (
        <p role={products.isError ? 'alert' : 'status'} className="text-muted">
          {t(products.isError ? 'errors.generic' : 'menu.loading')}
        </p>
      )}
    </>
  );
}
