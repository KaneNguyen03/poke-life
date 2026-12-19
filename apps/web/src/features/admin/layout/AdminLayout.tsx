import { Navigate, NavLink, Outlet, replace } from 'react-router';
import { clientFor } from '../../../shared/api/browser.js';
import type { SessionState } from '../../../shared/api/client.js';
import { signInPathFor } from '../../../shared/api/slot.js';
import { useI18n } from '../../../shared/i18n/i18n.js';
import { SessionCheck } from '../../auth/SessionCheck.js';
import { useSession } from '../../auth/session.js';

type SignedIn = Extract<SessionState, { status: 'signed-in' }>;

const ADMIN_SIGN_IN = signInPathFor('admin');

const ADMIN_LINK =
  'relative inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold can-hover:text-brand-strong aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-3 aria-[current=page]:after:bottom-1.5 aria-[current=page]:after:h-0.5 aria-[current=page]:after:rounded-full aria-[current=page]:after:bg-brand';

function isAdmin(session: SessionState): session is SignedIn {
  return session.status === 'signed-in' && session.user.role === 'ADMIN';
}

export async function adminGuard(): Promise<Response | null> {
  const admin = clientFor('admin');
  await admin.restore();
  return isAdmin(admin.getState()) ? null : replace(ADMIN_SIGN_IN);
}

export function AdminLayout() {
  const { t } = useI18n();
  const session = useSession(clientFor('admin'));
  if (!isAdmin(session)) return <Navigate to={ADMIN_SIGN_IN} replace />;
  return (
    <div data-testid="admin-layout" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-4">
        <h1 className="text-3xl font-semibold tracking-tight">{t('admin.title')}</h1>
        <p data-testid="admin-user" className="min-w-0 text-sm wrap-break-word text-muted">
          <span className="font-semibold text-ink">{session.user.name}</span> {session.user.email}
        </p>
        <nav aria-label={t('admin.title')} className="flex basis-full flex-wrap gap-1">
          <NavLink end to="/admin" className={ADMIN_LINK}>
            {t('nav.home')}
          </NavLink>
          <NavLink to="/admin/orders" className={ADMIN_LINK}>
            {t('admin.orders.title')}
          </NavLink>
          <NavLink to="/admin/catalog" className={ADMIN_LINK}>
            {t('admin.catalog.title')}
          </NavLink>
          <NavLink to="/admin/stats" className={ADMIN_LINK}>
            {t('admin.stats.title')}
          </NavLink>
          <NavLink to="/admin/chat" className={ADMIN_LINK}>
            {t('admin.chat.title')}
          </NavLink>
        </nav>
      </div>
      <Outlet />
    </div>
  );
}

export function AdminHomePage() {
  const { t } = useI18n();
  return (
    <section className="flex flex-col gap-4">
      <p className="max-w-prose text-muted">{t('admin.body')}</p>
      <SessionCheck />
    </section>
  );
}
