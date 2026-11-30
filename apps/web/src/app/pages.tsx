import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { SessionCheck } from '../features/auth/SessionCheck.js';
import { useI18n } from '../shared/i18n/i18n.js';
import type { MessageKey } from '../shared/i18n/messages.js';
import { buttonClass } from '../shared/ui/Field.js';

function Placeholder({ title, body }: { title: MessageKey; body: MessageKey }) {
  const { t } = useI18n();
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-4xl font-semibold tracking-tight">{t(title)}</h1>
      <p className="max-w-prose text-muted">{t(body)}</p>
      <SessionCheck />
    </section>
  );
}

export function HomePage() {
  return <Placeholder title="home.title" body="home.body" />;
}

export function AdminHomePage() {
  return <Placeholder title="admin.title" body="admin.body" />;
}

export function NotFoundPage() {
  const { t } = useI18n();
  return (
    <section className="flex flex-col items-start gap-4">
      <h1 className="text-3xl font-semibold">{t('notFound.title')}</h1>
      <Link className={buttonClass('quiet')} to="/">
        {t('notFound.back')}
      </Link>
    </section>
  );
}

export function RouteErrorPage() {
  const { t } = useI18n();
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;
  return (
    <section role="alert" className="mx-auto flex max-w-5xl flex-col items-start gap-4 px-4 py-10">
      <h1 className="text-3xl font-semibold">{t('errors.generic')}</h1>
      <Link className={buttonClass('quiet')} to="/" reloadDocument>
        {t('notFound.back')}
      </Link>
    </section>
  );
}
