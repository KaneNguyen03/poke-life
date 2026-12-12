import { LOCALES } from '@poke-life/contracts';
import { Link, NavLink } from 'react-router';
import { useSession, useSlotClient } from '../features/auth/session.js';
import { cartCount, useCart } from '../features/cart/cart-store.js';
import { homePathFor, signInPathFor } from '../shared/api/slot.js';
import { useI18n } from '../shared/i18n/i18n.js';
import { slotBadgeClass } from '../shared/ui/classes.js';
import { buttonClass } from '../shared/ui/Field.js';
import { BowlMark, iconClass } from '../shared/ui/Icon.js';

const navLinkClass =
  'relative inline-flex min-h-11 items-center rounded-full px-2 text-sm font-semibold whitespace-nowrap hover:text-brand-strong aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-2 aria-[current=page]:after:bottom-1.5 aria-[current=page]:after:h-0.5 aria-[current=page]:after:rounded-full aria-[current=page]:after:bg-brand lg:px-3 lg:text-base lg:aria-[current=page]:after:inset-x-3';

function LanguageSwitch() {
  const { t, locale, setLocale } = useI18n();
  return (
    <div
      role="group"
      aria-label={t('nav.language')}
      className="ml-auto inline-flex rounded-full bg-surface-muted"
    >
      {[...LOCALES].sort().map((option) => (
        <button
          key={option}
          type="button"
          lang={option}
          aria-pressed={option === locale}
          onClick={() => {
            setLocale(option);
          }}
          className="motion-press min-h-11 min-w-11 cursor-pointer rounded-full px-2.5 text-sm text-ink uppercase aria-pressed:bg-brand aria-pressed:font-bold aria-pressed:text-on-brand"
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
    return (
      <>
        <span className="sr-only">{t('session.loading')}</span>
        <span aria-hidden="true" className={`${buttonClass('quiet')} invisible`}>
          {t('nav.signIn')}
        </span>
      </>
    );
  if (session.status === 'signed-out')
    return (
      <Link className={buttonClass('quiet')} to={signInPathFor(client.slot)}>
        {t('nav.signIn')}
      </Link>
    );
  return (
    <div className="flex basis-full flex-wrap items-center justify-between gap-3 border-t border-line pt-2 xl:ml-auto xl:basis-auto xl:flex-nowrap xl:border-t-0 xl:border-l xl:pt-0 xl:pl-4">
      <span
        className="min-w-0 grow truncate text-sm font-semibold xl:max-w-[5.75rem] xl:text-right min-[77.5rem]:max-w-[8.25rem]"
        data-testid="current-user"
      >
        <span className="sr-only">{t('session.signedInAs', { name: session.user.name })}</span>
        <span aria-hidden="true">{session.user.name}</span>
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
    <nav className="flex flex-auto flex-wrap items-center gap-0.5 lg:justify-end lg:gap-1.5">
      <NavLink to="/build" className={navLinkClass}>
        {t('nav.build')}
      </NavLink>
      {session.status === 'signed-in' ? (
        <NavLink to="/orders" className={navLinkClass}>
          {t('nav.orders')}
        </NavLink>
      ) : null}
      <Link
        to="/cart"
        aria-live="polite"
        aria-atomic="true"
        className={`${iconClass('bag')} motion-press absolute top-5.75 right-gutter ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-full border-[1.5px] border-line-strong bg-surface pr-2 pl-3 text-sm font-semibold whitespace-nowrap hover:bg-surface-muted md:right-gutter-lg lg:static lg:pl-3.5 lg:text-base @max-[17.75rem]:static [:root:lang(vi)_&]:@max-[22.25rem]:static`}
      >
        {t('nav.cart')}
        <span
          className={`inline-block h-6.5 min-w-6.5 rounded-full px-1.75 text-center text-xs leading-6.5 font-bold tabular-nums before:text-[0px] before:content-['_('] after:text-[0px] after:content-[')'] ${count > 0 ? 'bg-brand text-on-brand' : 'bg-surface-muted text-ink'}`}
          data-testid="cart-count"
        >
          {count}
        </span>
      </Link>
    </nav>
  );
}

export function Header() {
  const { t } = useI18n();
  const client = useSlotClient();
  return (
    <header className="border-b border-line bg-surface">
      <div className="@container relative mx-auto flex max-w-page flex-wrap items-center gap-x-2.5 gap-y-2 px-gutter pt-2.5 pb-3 md:px-gutter-lg lg:gap-3 lg:py-3.5">
        <div className="flex min-h-17.5 basis-full flex-col items-start justify-center lg:min-h-0 lg:basis-auto lg:flex-row lg:items-center lg:gap-3.5">
          <div className="relative inline-flex items-center gap-2">
            <BowlMark className="size-8 lg:size-9" />
            <Link
              to={homePathFor(client.slot)}
              className="inline-flex min-h-11 items-center rounded-sm font-display text-[1.5rem] font-[650] tracking-snug after:absolute after:inset-0 lg:text-[1.625rem]"
            >
              {t('app.name')}
            </Link>
          </div>
          <span
            className={`${slotBadgeClass} pointer-events-none -mt-1 ml-10 lg:m-0 lg:px-2.75 lg:py-0.75`}
          >
            {t(client.slot === 'admin' ? 'slot.admin' : 'slot.customer')}
          </span>
        </div>
        {client.slot === 'customer' ? <CustomerLinks /> : null}
        <LanguageSwitch />
        <SessionBadge />
      </div>
    </header>
  );
}
