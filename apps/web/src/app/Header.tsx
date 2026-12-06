import { LOCALES } from '@poke-life/contracts';
import { Link } from 'react-router';
import { useSession, useSlotClient } from '../features/auth/session.js';
import { cartCount, useCart } from '../features/cart/cart-store.js';
import { homePathFor, signInPathFor } from '../shared/api/slot.js';
import { useI18n } from '../shared/i18n/i18n.js';
import { buttonClass } from '../shared/ui/Field.js';

function LanguageSwitch() {
  const { t, locale, setLocale } = useI18n();
  return (
    <div role="group" aria-label={t('nav.language')} className="flex rounded-lg border border-line">
      {LOCALES.map((option) => (
        <button
          key={option}
          type="button"
          lang={option}
          aria-pressed={option === locale}
          onClick={() => {
            setLocale(option);
          }}
          className="px-2 py-1 text-xs font-semibold uppercase text-muted first:rounded-l-lg last:rounded-r-lg aria-pressed:bg-brand aria-pressed:text-on-brand"
        >
          {option}
        </button>
      ))}
    </div>
  );
}

function SessionBadge() {
  const { t } = useI18n();
  const client = useSlotClient();
  const session = useSession(client);

  if (session.status === 'unknown')
    return <span className="text-sm text-muted">{t('session.loading')}</span>;
  if (session.status === 'signed-out')
    return (
      <Link className={buttonClass()} to={signInPathFor(client.slot)}>
        {t('nav.signIn')}
      </Link>
    );
  return (
    <div className="flex items-center gap-3">
      <span className="text-right text-sm leading-tight" data-testid="current-user">
        <span className="block font-semibold">
          {t('session.signedInAs', { name: session.user.name })}
        </span>
        <span className="block text-muted">{session.user.email}</span>
      </span>
      <button
        type="button"
        className={buttonClass('quiet')}
        onClick={() => {
          void client.logout().catch(() => undefined);
        }}
      >
        {t('nav.signOut')}
      </button>
    </div>
  );
}

function CustomerLinks() {
  const { t } = useI18n();
  const count = useCart((state) => cartCount(state.lines));
  const session = useSession(useSlotClient());
  return (
    <nav className="flex items-center gap-3 text-sm font-semibold whitespace-nowrap">
      <Link to="/build" className="hover:text-brand-strong">
        {t('nav.build')}
      </Link>
      {session.status === 'signed-in' ? (
        <Link to="/orders" className="hover:text-brand-strong">
          {t('nav.orders')}
        </Link>
      ) : null}
      <Link to="/cart" aria-live="polite" aria-atomic="true" className="hover:text-brand-strong">
        {t('nav.cart')} (<span data-testid="cart-count">{count}</span>)
      </Link>
    </nav>
  );
}

export function Header() {
  const { t } = useI18n();
  const client = useSlotClient();
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <Link
            to={homePathFor(client.slot)}
            className="text-lg font-bold tracking-tight text-brand-strong"
          >
            {t('app.name')}
          </Link>
          <span className="rounded-full bg-surface-muted px-2 py-0.5 text-xs font-medium text-muted">
            {t(client.slot === 'admin' ? 'slot.admin' : 'slot.customer')}
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3">
          {client.slot === 'customer' ? <CustomerLinks /> : null}
          <LanguageSwitch />
          <SessionBadge />
        </div>
      </div>
    </header>
  );
}
